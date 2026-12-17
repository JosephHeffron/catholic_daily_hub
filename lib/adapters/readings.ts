import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { toISODate } from '@/lib/utils/date'
import { fetchWithTimeout } from '@/lib/utils/http'
import { liturgicalSeasonForDate } from '@/lib/utils/seasons'
import { parseReadingsPage, usccbReadingsUrl, type ParsedReadings } from '@/lib/utils/usccb'
import type { MassReadings } from '@/lib/types'
import { features } from '@/lib/config/features'
import { sources } from '@/lib/config/sources'
import reflections from '@/data/reflections.json'

const TTL = 86400 // the day's readings don't change
const TTL_FALLBACK = 3600 // retry sooner when the citations could not be read

// Licensing: the USCCB's readings are copyrighted. We keep only the citations and link
// to the page; the text is never read, stored or shown (canDisplayFullText: false).

/** Our own reflection for the day, chosen by season and day of the year. */
export function reflectionFor(date: Date): string {
  const { season } = liturgicalSeasonForDate(date)
  const list = (reflections as unknown as Record<string, string[]>)[season] ?? reflections['Ordinary Time']
  const dayOfYear = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 1)) / 86400000)
  return list[dayOfYear % list.length]
}

async function fetchReadings(url: string): Promise<ParsedReadings | null> {
  // Next caches 200 responses only; an hour bounds the damage if a bot check ever comes back as a 200.
  const res = await fetchWithTimeout(url, { timeoutMs: 6000, accept: 'text/html', revalidate: TTL_FALLBACK })
  const page = res.ok ? parseReadingsPage(await res.text(), sources.readingsBase) : null
  if (!page) console.warn(`[readings] no citations from ${url} (HTTP ${res.status}); showing the link only`)
  return page
}

export async function getByDate(date: Date): Promise<MassReadings> {
  const key = `readings:${toISODate(date)}`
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
          const main = page.alternatives.find(a => /during the day/i.test(a.title)) ?? page.alternatives[0]
          const mass = await fetchReadings(main.link)
          if (mass) data = { ...data, refs: mass.refs, lectionary: mass.lectionary ?? data.lectionary }
        }
        if (data.refs.length > 0) ttl = TTL
      }
    } catch (err) {
      console.warn(`[readings] could not fetch ${link}: ${err instanceof Error ? err.message : String(err)}`)
      data = base
    }
  }

  await cacheSet(key, data, ttl)
  return data
}
