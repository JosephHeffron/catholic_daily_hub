import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { applyConfirmed, CONFIRMED_IDS, confirmedNear, confirmedParish } from './confirmed'
import { fetchWithTimeout } from '@/lib/utils/http'
import { MILES_TO_METERS, RADIUS_OPTIONS, haversineMiles, roundCoord } from './distance'
import { takeBackup } from './limit'
import { nominatim } from './nominatim'
import type { Parish } from './types'

// Catholic churches from OpenStreetMap (data © OpenStreetMap contributors, ODbL). The page
// credits OpenStreetMap wherever these results are shown.
//
// Public Overpass servers are often down, overloaded or refusing cloud addresses (and
// report some errors as HTML with status 200), so a search tries several in turn, then
// falls back to a shorter Nominatim search. Single churches come from Nominatim's lookup,
// which is fast and dependable, with Overpass as the backup.

export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]
/** Overall time for one Overpass query across all endpoints (the route allows 30 s). */
export const OVERPASS_BUDGET_MS = 14_000
/** After a server fails, skip it for this long, so searches don't keep waiting on a server that is down. */
export const OVERPASS_DOWN_TTL = 600
const SEARCH_TTL = 24 * 3600
const PARTIAL_TTL = 3600
const PARISH_TTL = 7 * 24 * 3600

const DENOMINATION = '["denomination"~"^(catholic|roman_catholic)$"]'
/**
 * The three ways a Catholic church is mapped, matching `isCatholicPlace`. Cathedrals and
 * basilicas are often mapped without `religion=christian`, as a `building=cathedral` with no
 * `amenity`, or (basilicas) with no denomination at all.
 */
const CATHOLIC_FILTERS = [
  `["amenity"="place_of_worship"]${DENOMINATION}`,
  `["building"~"^(cathedral|basilica)$"]${DENOMINATION}`,
  '["amenity"="place_of_worship"][!"denomination"]["name"~"basilica",i]',
]

export function radiusQuery(lat: number, lon: number, radiusMiles: number): string {
  const meters = Math.round(radiusMiles * MILES_TO_METERS)
  const around = `(around:${meters},${lat},${lon})`
  const confirmed = CONFIRMED_IDS.map((id) => {
    const [type, n] = id.split('-')
    return `${type}(id:${n})${around};`
  }).join('')
  return `[out:json][timeout:20];(${CATHOLIC_FILTERS.map((f) => `nwr${f}${around};`).join('')}${confirmed});out center tags;`
}

const CATHOLIC_DENOMINATION = /^(catholic|roman_catholic)$/
const CATHEDRAL_RE = /\bcathedral\b/i
const BASILICA_RE = /\bbasilica\b/i

/**
 * A Catholic church, however it is mapped: a place of worship or a cathedral/basilica
 * building tagged Catholic, or a place of worship with no denomination whose name says
 * Basilica (the title is given by the Pope). An untagged "Cathedral" is not enough: it may be
 * Episcopal or Orthodox. A church on our hand-checked list (`confirmed.ts`) counts however OSM
 * tags it.
 */
export function isCatholicPlace(tags: Record<string, string>, id?: string): boolean {
  if (id && confirmedParish(id)) return true
  const worship = tags.amenity === 'place_of_worship'
  if (CATHOLIC_DENOMINATION.test(tags.denomination ?? '')) {
    return worship || /^(cathedral|basilica)$/.test(tags.building ?? '')
  }
  return worship && !tags.denomination && BASILICA_RE.test(tags.name ?? '')
}

/** "Cathedral", "Basilica" or "Cathedral Basilica", from the building tag or the name. */
export function churchTitle(tags: Record<string, string>): Parish['title'] {
  const name = tags.name ?? ''
  const cathedral = tags.building === 'cathedral' || CATHEDRAL_RE.test(name)
  const basilica = tags.building === 'basilica' || BASILICA_RE.test(name)
  if (cathedral && basilica) return 'Cathedral Basilica'
  if (cathedral) return 'Cathedral'
  if (basilica) return 'Basilica'
  return undefined
}

const ID_RE = /^(node|way|relation)-(\d{1,15})$/

export function isParishId(id: string): boolean {
  return ID_RE.test(id)
}

export function idQuery(id: string): string | null {
  const m = ID_RE.exec(id)
  return m ? `[out:json][timeout:10];${m[1]}(${m[2]});out center tags;` : null
}

type OsmElement = {
  type: string
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

/** "example.org/x" → "https://example.org/x"; anything that is not an http(s) URL → undefined. */
export function normalizeWebsite(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const first = raw.split(';')[0].trim()
  if (!first) return undefined
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(first) ? first : `https://${first}`)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined
    if (url.username || url.password) return undefined
    return url.toString()
  } catch {
    return undefined
  }
}

function address(tags: Record<string, string>): string | undefined {
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ')
  const cityLine = [
    tags['addr:city'],
    [tags['addr:state'], tags['addr:postcode']].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(', ')
  return [street, cityLine].filter(Boolean).join(', ') || undefined
}

export function toParish(el: OsmElement): Parish | null {
  const tags = el.tags ?? {}
  const lat = el.lat ?? el.center?.lat
  const lon = el.lon ?? el.center?.lon
  const name = tags.name?.trim()
  if (!name || typeof lat !== 'number' || typeof lon !== 'number') return null
  const title = churchTitle(tags)
  return applyConfirmed({
    id: `${el.type}-${el.id}`,
    name,
    ...(title ? { title } : {}),
    lat,
    lon,
    address: address(tags),
    website: normalizeWebsite(tags.website ?? tags['contact:website'] ?? tags.url),
    phone: tags.phone ?? tags['contact:phone'],
    serviceTimes: tags.service_times,
  })
}

/** Overpass JSON → parishes sorted by distance from `center`, nearest first. */
export function parseOverpass(
  json: unknown,
  center: { lat: number; lon: number },
  limit = Infinity,
): Parish[] {
  const elements = (json as { elements?: OsmElement[] })?.elements
  if (!Array.isArray(elements)) throw new Error('overpass: unexpected response')
  const seen = new Set<string>()
  const out: Parish[] = []
  for (const el of elements) {
    const p = toParish(el)
    if (!p || seen.has(p.id)) continue
    seen.add(p.id)
    out.push({ ...p, distanceMiles: Math.round(haversineMiles(center, p) * 10) / 10 })
  }
  return mergeDuplicates(out)
    .sort((a, b) => (a.distanceMiles ?? 0) - (b.distanceMiles ?? 0))
    .slice(0, limit)
}

/** Two OSM elements this close with the same name are one church mapped twice. */
export const DUPLICATE_MILES = 0.1

const NAME_FILLER = new Set(['saint', 'roman', 'catholic', 'church', 'parish', 'the', 'of'])

/**
 * A church's name for spotting duplicates: no accents, case or punctuation, "St"/"St." as
 * "Saint", and without words such as "Roman Catholic Church", so "St Teresa of Avila Catholic
 * Church" and "Saint Teresa of Avila Catholic Church" match.
 */
export function duplicateKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w && w !== 'st' && w !== 'sts' && !NAME_FILLER.has(w))
    .join(' ')
}

/** How much a listing tells the visitor: the one with more is kept. */
function detail(p: Parish): number {
  return (
    (p.website ? 4 : 0) +
    (p.address ? 2 : 0) +
    (p.phone ? 1 : 0) +
    (p.serviceTimes ? 1 : 0) +
    (p.aka ? 8 : 0)
  )
}

/**
 * OSM often maps one church twice: the building and its grounds, or the building and a point
 * beside it. Keeps one of each such pair (the one with more detail, then the nearer), filling
 * in its address, phone, times and badge from the other.
 */
export function mergeDuplicates(parishes: Parish[]): Parish[] {
  const kept: Parish[] = []
  for (const p of parishes) {
    const key = duplicateKey(p.name)
    const i = kept.findIndex(
      (k) => key !== '' && duplicateKey(k.name) === key && haversineMiles(k, p) <= DUPLICATE_MILES,
    )
    if (i < 0) {
      kept.push(p)
      continue
    }
    const other = kept[i]
    const better =
      detail(p) > detail(other) ||
      (detail(p) === detail(other) && (p.distanceMiles ?? 0) < (other.distanceMiles ?? 0))
    const [main, spare] = better ? [p, other] : [other, p]
    // Not the website: the details route reads only the site listed for the kept id, which is
    // why a listing with a website always wins.
    kept[i] = {
      ...main,
      address: main.address ?? spare.address,
      phone: main.phone ?? spare.phone,
      serviceTimes: main.serviceTimes ?? spare.serviceTimes,
    }
    const title = main.title ?? (main.aka ? undefined : spare.title)
    if (title) kept[i].title = title
  }
  return kept
}

/** Start the next Overpass server when the one before hasn't answered in this long. */
export const OVERPASS_STAGGER_MS = 2000

/**
 * Runs a query on Overpass and returns the first real JSON answer. Servers are started one at
 * a time: the next when the one before fails, or hasn't answered within `OVERPASS_STAGGER_MS`,
 * so a slow server doesn't hold up the others; once one answers, the rest are aborted. A server
 * that fails is marked down for `OVERPASS_DOWN_TTL` and skipped.
 */
export async function overpass(
  query: string,
  budgetMs = OVERPASS_BUDGET_MS,
): Promise<{ elements: OsmElement[] }> {
  const deadline = Date.now() + budgetMs
  const errors: string[] = []
  const live: string[] = []
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const host = new URL(endpoint).hostname
    if (await cacheGet<boolean>(`overpass:down:${host}`))
      errors.push(`${host} skipped (failed recently)`)
    else live.push(endpoint)
  }
  const unavailable = () =>
    new Error(`overpass unavailable (${errors.join('; ') || 'no time left'})`)
  if (!live.length) throw unavailable()

  const winner = new AbortController()
  return new Promise((resolve, reject) => {
    let next = 0
    let running = 0
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn()
    }
    const startNext = () => {
      clearTimeout(timer)
      if (settled) return
      if (next >= live.length || deadline - Date.now() < 1000) {
        if (running === 0) finish(() => reject(unavailable()))
        return
      }
      const endpoint = live[next++]
      running++
      timer = setTimeout(startNext, OVERPASS_STAGGER_MS)
      void ask(endpoint).finally(() => {
        running--
        if (!settled) startNext()
      })
    }
    const ask = async (endpoint: string) => {
      const host = new URL(endpoint).hostname
      const failed = async (why: string) => {
        if (winner.signal.aborted) return // stopped because another server answered
        errors.push(`${host} ${why}`)
        await cacheSet(`overpass:down:${host}`, true, OVERPASS_DOWN_TTL)
      }
      try {
        const res = await fetchWithTimeout(endpoint, {
          form: { data: query },
          timeoutMs: Math.max(deadline - Date.now(), 1000),
          accept: 'application/json',
          signal: winner.signal,
        })
        if (!res.ok) return await failed(String(res.status))
        const json = (await res.json()) as { elements?: OsmElement[] }
        if (!Array.isArray(json?.elements)) return await failed('no elements')
        finish(() => {
          winner.abort()
          resolve(json as { elements: OsmElement[] })
        })
      } catch (err) {
        // Includes Overpass's "200 + HTML error page", which fails to parse as JSON.
        await failed(err instanceof Error ? err.name : 'error')
      }
    }
    startNext()
  })
}

type NominatimHit = {
  osm_type?: string
  osm_id?: number
  lat?: string
  lon?: string
  name?: string
  category?: string
  type?: string
  address?: Record<string, string>
  extratags?: Record<string, string> | null
}

/** A Nominatim result (with addressdetails and extratags) in Overpass's shape, so toParish reads both. */
export function fromNominatim(hit: NominatimHit): OsmElement | null {
  const lat = Number(hit.lat)
  const lon = Number(hit.lon)
  if (!hit.osm_type || !hit.osm_id || !Number.isFinite(lat) || !Number.isFinite(lon)) return null
  const a = hit.address ?? {}
  const state = /^US-([A-Z]{2})$/.exec(a['ISO3166-2-lvl4'] ?? '')?.[1] ?? a.state
  const tags: Record<string, string> = { ...(hit.extratags ?? {}) }
  const put = (k: string, v: string | undefined) => {
    if (v && !tags[k]) tags[k] = v
  }
  put('name', hit.name)
  if (hit.category === 'amenity') put('amenity', hit.type)
  put('addr:housenumber', a.house_number)
  put('addr:street', a.road)
  put('addr:city', a.city ?? a.town ?? a.village ?? a.hamlet)
  put('addr:state', state)
  put('addr:postcode', a.postcode)
  return { type: hit.osm_type, id: hit.osm_id, lat, lon, tags }
}

/**
 * The backup searches, in order. Nominatim matches names, so one search for "catholic church"
 * misses a "Cathedral Basilica of Saint Peter in Chains" or a "Saint Boniface Church": the
 * broader ones find places of every kind, and only those tagged Catholic are kept.
 */
export const BACKUP_QUERIES = [
  'catholic church',
  'cathedral',
  'basilica',
  'church',
  'catholic',
] as const
/**
 * Searches that may hit the 40-result cap in a city, and so are run again on each quarter of
 * the area (and "catholic church" on each quarter of a quarter), so the list isn't cut short.
 */
const TILE_DEPTH: Record<string, number> = { 'catholic church': 2, church: 1 }
/**
 * Only a safety stop, so the route ends within its 60 s: every search normally runs. The
 * visitor sees the churches as they arrive, so a long search no longer keeps them waiting.
 */
export const BACKUP_BUDGET_MS = 45_000
const NOMINATIM_LIMIT = 40

type Box = { west: number; north: number; east: number; south: number }

function quarters(b: Box): Box[] {
  const midLon = (b.west + b.east) / 2
  const midLat = (b.north + b.south) / 2
  return [
    { west: b.west, north: b.north, east: midLon, south: midLat },
    { west: midLon, north: b.north, east: b.east, south: midLat },
    { west: b.west, north: midLat, east: midLon, south: b.south },
    { west: midLon, north: midLat, east: b.east, south: b.south },
  ]
}

/**
 * A tagged Catholic church, or an untagged place of worship that calls itself Catholic. The
 * backup search and `getParish` share this rule, so every church a search lists can be opened.
 */
function isListedChurch(el: OsmElement | null): el is OsmElement {
  if (!el?.tags) return false
  if (isCatholicPlace(el.tags, `${el.type}-${el.id}`)) return true
  return (
    !el.tags.denomination &&
    el.tags.amenity === 'place_of_worship' &&
    /catholic/i.test(el.tags.name ?? '')
  )
}

/**
 * The backup when Overpass is down: several Nominatim searches in the area (`BACKUP_QUERIES`,
 * then a full search again on each quarter), spaced by `nominatim()`, until `budgetMs` is
 * spent. The first search always runs. Throws only when every search failed.
 */
export type BackupOptions = {
  /** Called after each search with the churches found so far, nearest first. */
  onProgress?: (parishes: Parish[]) => void
  /** Checked before each search: true stops the backup (e.g. Overpass has answered). */
  shouldStop?: () => boolean
  /** Aborted when the visitor has gone: no further search is started. */
  signal?: AbortSignal
}

export async function nominatimSearch(
  center: { lat: number; lon: number },
  radiusMiles: number,
  budgetMs = BACKUP_BUDGET_MS,
  { onProgress, shouldStop, signal }: BackupOptions = {},
): Promise<Parish[]> {
  const deadline = Date.now() + budgetMs
  const dLat = radiusMiles / 69
  const dLon = radiusMiles / (69 * Math.cos((center.lat * Math.PI) / 180))
  const area: Box = {
    west: center.lon - dLon,
    north: center.lat + dLat,
    east: center.lon + dLon,
    south: center.lat - dLat,
  }
  const queue: { q: string; box: Box; depth: number }[] = BACKUP_QUERIES.map((q) => ({
    q,
    box: area,
    depth: TILE_DEPTH[q] ?? 0,
  }))
  const elements = new Map<string, OsmElement>()
  let answered = 0
  let lastError: unknown
  const listSoFar = () => {
    const found = parseOverpass({ elements: [...elements.values()] }, center, Infinity).filter(
      (p) => (p.distanceMiles ?? 0) <= radiusMiles,
    )
    // Listed churches that the searches can't find by name.
    const extra = confirmedNear(center, radiusMiles).filter(
      (c) => !found.some((p) => p.id === c.id),
    )
    return [...found, ...extra].sort((a, b) => (a.distanceMiles ?? 0) - (b.distanceMiles ?? 0))
  }
  let reported = -1
  for (let i = 0; i < queue.length; i++) {
    if (shouldStop?.() || signal?.aborted) return listSoFar()
    if (i > 0 && Date.now() >= deadline) break
    const { q, box, depth } = queue[i]
    try {
      const hits = await nominatim('search', {
        q,
        viewbox: [box.west, box.north, box.east, box.south].map((n) => n.toFixed(4)).join(','),
        bounded: '1',
        limit: String(NOMINATIM_LIMIT),
        countrycodes: 'us',
        extratags: '1',
        addressdetails: '1',
      })
      if (!Array.isArray(hits)) throw new Error('nominatim: unexpected response')
      answered++
      for (const el of (hits as NominatimHit[]).map(fromNominatim)) {
        if (isListedChurch(el)) elements.set(`${el.type}-${el.id}`, el)
      }
      if (depth > 0 && hits.length >= NOMINATIM_LIMIT)
        queue.push(...quarters(box).map((b) => ({ q, box: b, depth: depth - 1 })))
      if (onProgress && !shouldStop?.()) {
        // Only when the list grew: a big city's list is long, and resending it unchanged is waste.
        const list = listSoFar()
        if (list.length !== reported) onProgress(list)
        reported = list.length
      }
    } catch (err) {
      lastError = err
      console.warn(
        `[parishes] backup search "${q}" failed: ${err instanceof Error ? err.message : String(err)}`,
      )
    }
  }
  if (!answered) throw lastError instanceof Error ? lastError : new Error('nominatim: no answer')
  return listSoFar()
}

export type DirectoryResult = {
  parishes: Parish[]
  /** True when only the shorter backup search worked: some parishes may be missing. */
  partial?: boolean
}

/** If Overpass hasn't answered in this long, the backup starts alongside it. */
export const HEDGE_MS = 2500

// "v2": lists cached before the 50-church limit was dropped are not reused.
const searchKey = (center: { lat: number; lon: number }, radiusMiles: number) =>
  `parishes:v2:${center.lat}:${center.lon}:${radiusMiles}`

/** A cached search of the same place at a wider radius, cut to this one (lists are never cut short). */
async function fromWiderSearch(
  center: { lat: number; lon: number },
  radiusMiles: number,
): Promise<DirectoryResult | null> {
  for (const wider of RADIUS_OPTIONS) {
    if (wider <= radiusMiles) continue
    const cached = await cacheGet<DirectoryResult>(searchKey(center, wider))
    if (cached)
      return {
        ...cached,
        parishes: cached.parishes.filter((p) => (p.distanceMiles ?? 0) <= radiusMiles),
      }
  }
  return null
}

/**
 * Catholic churches within `radiusMiles`. Throws only when every source is unreachable.
 *
 * Overpass gives the full list. If it hasn't answered within `HEDGE_MS`, the Nominatim backup
 * starts alongside it, reporting what it finds through `onProgress`, so the visitor sees
 * churches while Overpass is slow or down. If Overpass then answers, the backup stops and
 * Overpass's list is returned. Backup runs are capped site-wide per hour (`takeBackup`); past
 * the cap, a failed Overpass search gives an empty list marked partial.
 */
export async function findParishes(
  lat: number,
  lon: number,
  radiusMiles: number,
  onProgress?: (parishes: Parish[]) => void,
  signal?: AbortSignal,
): Promise<DirectoryResult> {
  const center = { lat: roundCoord(lat), lon: roundCoord(lon) }
  const key = searchKey(center, radiusMiles)
  const cached =
    (await cacheGet<DirectoryResult>(key)) ?? (await fromWiderSearch(center, radiusMiles))
  if (cached) return { ...cached, parishes: cached.parishes.map(applyConfirmed) }

  let overpassDone = false
  let backup: Promise<Parish[]> | null = null
  const startBackup = () => {
    backup ??= takeBackup().then((allowed) => {
      // Past the site-wide hourly cap the backup doesn't run: Overpass's answer, or nothing.
      if (!allowed) {
        console.warn('[parishes] backup skipped: hourly limit reached')
        return []
      }
      return nominatimSearch(center, radiusMiles, BACKUP_BUDGET_MS, {
        onProgress: (list) => {
          if (!overpassDone) onProgress?.(list)
        },
        shouldStop: () => overpassDone,
        signal,
      })
    })
    return backup
  }
  const hedge = setTimeout(() => void startBackup().catch(() => {}), HEDGE_MS)

  let result: DirectoryResult
  try {
    const json = await overpass(radiusQuery(center.lat, center.lon, radiusMiles))
    overpassDone = true
    result = { parishes: parseOverpass(json, center) }
  } catch (err) {
    console.warn(
      `[parishes] ${err instanceof Error ? err.message : String(err)}; using the Nominatim backup`,
    )
    result = { parishes: await startBackup(), partial: true }
  } finally {
    clearTimeout(hedge)
  }
  // A backup answer is kept only briefly, so the full directory is tried again soon; one cut
  // short because the visitor left is not kept at all.
  if (!(result.partial && signal?.aborted))
    await cacheSet(key, result, result.partial ? PARTIAL_TTL : SEARCH_TTL)
  return result
}

const OSM_LETTER = { node: 'N', way: 'W', relation: 'R' } as const

async function lookupElement(id: string): Promise<OsmElement | null> {
  const m = /^(node|way|relation)-(\d+)$/.exec(id)!
  try {
    const hits = await nominatim('lookup', {
      osm_ids: `${OSM_LETTER[m[1] as keyof typeof OSM_LETTER]}${m[2]}`,
      extratags: '1',
      addressdetails: '1',
    })
    if (Array.isArray(hits)) return hits.length ? fromNominatim(hits[0] as NominatimHit) : null
  } catch (err) {
    console.warn(
      `[parishes] nominatim lookup failed: ${err instanceof Error ? err.message : String(err)}; trying Overpass`,
    )
  }
  return (await overpass(idQuery(id)!)).elements[0] ?? null
}

/** One church by OSM id, or null if OSM has no such Catholic church. Throws when no source answers. */
export async function getParish(id: string): Promise<Parish | null> {
  if (!isParishId(id)) return null
  const key = `osm:${id}`
  const cached = await cacheGet<Parish | { none: true }>(key)
  if (cached) return 'none' in cached ? null : applyConfirmed(cached)
  const el = await lookupElement(id)
  const parish = isListedChurch(el) ? toParish(el) : null
  await cacheSet(key, parish ?? { none: true }, parish ? PARISH_TTL : 24 * 3600)
  return parish
}
