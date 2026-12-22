import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { toISODate } from '@/lib/utils/date'
import { fetchWithTimeout } from '@/lib/utils/http'
import { liturgicalSeasonForDate } from '@/lib/utils/seasons'
import {
  isChallengePage,
  parseReadingsPage,
  usccbReadingsUrl,
  type ParsedReadings,
} from '@/lib/utils/usccb'
import type { MassReadings, ReadingRef } from '@/lib/types'
import { blurbFor } from '@/lib/readings/blurb'
import { gospelReflectionFor } from '@/lib/readings/reflection'
import { gospelRef } from '@/lib/utils/gospel'
import { features } from '@/lib/config/features'
import { sources } from '@/lib/config/sources'
import reflections from '@/data/reflections.json'
import savedReadings from '@/data/readings.json'

const TTL = 86400 // the day's readings don't change
const TTL_FALLBACK = 3600 // retry sooner when the citations could not be read
const ATTEMPTS = 3 // USCCB shows its bot check to some requests at random, so a retry often gets through
const RETRY_PAUSE_MS = 1000

/** Citations saved by scripts/harvest-readings.mjs, used when USCCB can't be read live. */
const saved = savedReadings as unknown as Record<string, ParsedReadings>

export function savedReadingsFor(iso: string): ParsedReadings | null {
  const entry = saved[iso]
  return entry?.refs?.length ? entry : null
}

/** Test hook: no pauses between retries. */
let retryPauseMs = RETRY_PAUSE_MS
export function setRetryPause(ms: number) {
  retryPauseMs = ms
}

// Licensing: the USCCB's readings are copyrighted. We keep only the citations and link
// to the page; the text is never read, stored or shown (canDisplayFullText: false).

/** Our own reflection for the day, chosen by season and day of the year. */
export function reflectionFor(date: Date): string {
  const { season } = liturgicalSeasonForDate(date)
  const list =
    (reflections as unknown as Record<string, string[]>)[season] ?? reflections['Ordinary Time']
  const dayOfYear = Math.round(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
      Date.UTC(date.getFullYear(), 0, 1)) /
      86400000,
  )
  return list[dayOfYear % list.length]
}

async function fetchReadings(url: string): Promise<ParsedReadings | null> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    // Next caches 200 responses only; an hour bounds the damage if a bot check ever comes back as a 200.
    const res = await fetchWithTimeout(url, {
      timeoutMs: 6000,
      accept: 'text/html',
      revalidate: TTL_FALLBACK,
    })
    const html = await res.text()
    if (res.ok) {
      const page = parseReadingsPage(html, sources.readingsBase)
      if (page) return page
    }
    const botCheck = isChallengePage(html)
    if (!botCheck || attempt === ATTEMPTS) {
      console.warn(
        `[readings] no citations from ${url} (HTTP ${res.status}${botCheck ? ', bot check' : ''})`,
      )
      return null
    }
    await new Promise((r) => setTimeout(r, retryPauseMs * attempt))
  }
  return null
}

const BLURBED = new Set<ReadingRef['kind']>(['first', 'second', 'reading', 'psalm', 'gospel'])

/** Adds our blurbs to the readings, the psalm and the Gospel (not the alleluia). Never throws. */
export async function withBlurbs(refs: ReadingRef[]): Promise<ReadingRef[]> {
  return Promise.all(
    refs.map(async (r) => {
      if (r.alternative || !BLURBED.has(r.kind)) return r
      try {
        const blurb = await blurbFor(r.ref)
        return blurb ? { ...r, blurb } : r
      } catch {
        return r
      }
    }),
  )
}

export async function getByDate(date: Date): Promise<MassReadings> {
  // v3: days cached before the Gospel had our reflection are read again.
  const key = `readings:v3:${toISODate(date)}`
  const cached = await cacheGet<MassReadings>(key)
  if (cached) return cached

  const link = usccbReadingsUrl(sources.readingsBase, date)
  const base: MassReadings = {
    date: toISODate(date),
    refs: [],
    reflection: reflectionFor(date),
    link,
    canDisplayFullText: false,
    restricted: true,
  }

  let data: MassReadings = base
  let ttl = TTL_FALLBACK
  if (features.sources.readings) {
    try {
      const page = await fetchReadings(link)
      if (page) {
        data = { ...base, ...page }
        // Days with several Masses (Christmas) list them instead of readings: show the Mass during the Day.
        if (page.refs.length === 0 && page.alternatives?.length) {
          const main =
            page.alternatives.find((a) => /during the day/i.test(a.title)) ?? page.alternatives[0]
          const mass = await fetchReadings(main.link)
          if (mass)
            data = { ...data, refs: mass.refs, lectionary: mass.lectionary ?? data.lectionary }
        }
      }
    } catch (err) {
      console.warn(
        `[readings] could not fetch ${link}: ${err instanceof Error ? err.message : String(err)}`,
      )
      data = base
    }
    if (data.refs.length > 0) {
      ttl = TTL
    } else {
      // USCCB couldn't be read: use the citations saved from its page, still linking to it.
      const entry = savedReadingsFor(data.date)
      if (entry) {
        console.warn(`[readings] using saved citations for ${data.date}`)
        data = { ...base, ...entry }
        ttl = TTL
      }
    }
  }

  if (data.refs.length > 0) data = { ...data, refs: await withBlurbs(data.refs) }
  const gospel = gospelRef(data)
  const ours = gospel ? gospelReflectionFor(gospel.ref) : null
  if (ours) data = { ...data, reflection: ours }

  await cacheSet(key, data, ttl)
  return data
}
