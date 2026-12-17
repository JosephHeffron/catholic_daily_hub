import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { fetchWithTimeout } from '@/lib/utils/http'
import { MILES_TO_METERS, haversineMiles, roundCoord } from './distance'
import type { Parish } from './types'

// Catholic churches from OpenStreetMap (data © OpenStreetMap contributors, ODbL), via the
// public Overpass API. The page credits OpenStreetMap wherever these results are shown.

export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'
export const MAX_RESULTS = 50
const SEARCH_TTL = 24 * 3600
const PARISH_TTL = 7 * 24 * 3600

const CATHOLIC =
  '["amenity"="place_of_worship"]["religion"="christian"]["denomination"~"^(catholic|roman_catholic)$"]'

export function radiusQuery(lat: number, lon: number, radiusMiles: number): string {
  const meters = Math.round(radiusMiles * MILES_TO_METERS)
  return `[out:json][timeout:20];nwr${CATHOLIC}(around:${meters},${lat},${lon});out center tags 300;`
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
  return {
    id: `${el.type}-${el.id}`,
    name,
    lat,
    lon,
    address: address(tags),
    website: normalizeWebsite(tags.website ?? tags['contact:website'] ?? tags.url),
    phone: tags.phone ?? tags['contact:phone'],
    serviceTimes: tags.service_times,
  }
}

/** Overpass JSON → parishes sorted by distance from `center`, nearest first. */
export function parseOverpass(
  json: unknown,
  center: { lat: number; lon: number },
  limit = MAX_RESULTS,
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
  return out.sort((a, b) => (a.distanceMiles ?? 0) - (b.distanceMiles ?? 0)).slice(0, limit)
}

async function overpass(query: string): Promise<unknown> {
  const res = await fetchWithTimeout(`${OVERPASS_URL}?${new URLSearchParams({ data: query })}`, {
    timeoutMs: 25_000,
    accept: 'application/json',
  })
  if (!res.ok) throw new Error(`overpass ${res.status}`)
  return res.json()
}

/** Catholic churches within `radiusMiles`. Throws when Overpass is unreachable. */
export async function findParishes(
  lat: number,
  lon: number,
  radiusMiles: number,
): Promise<Parish[]> {
  const center = { lat: roundCoord(lat), lon: roundCoord(lon) }
  const key = `parishes:${center.lat}:${center.lon}:${radiusMiles}`
  const cached = await cacheGet<Parish[]>(key)
  if (cached) return cached
  const parishes = parseOverpass(
    await overpass(radiusQuery(center.lat, center.lon, radiusMiles)),
    center,
  )
  await cacheSet(key, parishes, SEARCH_TTL)
  return parishes
}

/** One church by OSM id, or null if OSM has no such Catholic church. Throws when Overpass is unreachable. */
export async function getParish(id: string): Promise<Parish | null> {
  const query = idQuery(id)
  if (!query) return null
  const key = `osm:${id}`
  const cached = await cacheGet<Parish | { none: true }>(key)
  if (cached) return 'none' in cached ? null : cached
  const json = (await overpass(query)) as { elements?: OsmElement[] }
  const el = json?.elements?.[0]
  const tags = el?.tags ?? {}
  const catholic =
    tags.amenity === 'place_of_worship' &&
    /^(catholic|roman_catholic)$/.test(tags.denomination ?? '')
  const parish = el && catholic ? toParish(el) : null
  await cacheSet(key, parish ?? { none: true }, parish ? PARISH_TTL : 24 * 3600)
  return parish
}
