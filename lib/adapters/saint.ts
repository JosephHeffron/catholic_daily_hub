import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { toISODate } from '@/lib/utils/date'
import { calendarEntry, liturgicalDayFromCalendar, splitCelebrations } from '@/lib/utils/calendar'
import {
  excerpt,
  isSaintCelebration,
  parseVaticanSaints,
  shortCelebrationName,
  vaticanNewsSaintsUrl,
  wikipediaCandidates,
} from '@/lib/utils/saints'
import type { SaintDay } from '@/lib/types'
import { features } from '@/lib/config/features'
import { fetchWithTimeout } from '@/lib/utils/http'
import { saintBioFor } from '@/lib/saints/bios'

const TTL = 86400 // the calendar can't change during the day
const TTL_PARTIAL = 3600 // retry sooner when a summary could not be fetched

const WIKIPEDIA_SUMMARY = 'https://en.wikipedia.org/api/rest_v1/page/summary/'

// A summary must read like it is about a saint or a feast, not a namesake.
const RELEVANT =
  /\b(saints?|church|catholic|christian|christianity|martyr(?:ed)?|bishop|priest|pope|nun|monk|friar|virgin|apostles?|religious|feast|jesus|christ|mary|canoni[sz]ed|beatified|liturg\w*|god)\b/i

type Summary = { text: string; title: string; url: string }

/** Days on which no saint or feast is kept: the day itself is the celebration. */
const NO_SAINT_TYPES = new Set(['FERIA', 'SUNDAY', 'HOLY_WEEK', 'TRIDUUM'])

/** 'unavailable': Wikipedia did not answer (rate limit, error, timeout), so trying another title is pointless. */
async function fetchSummary(title: string): Promise<Summary | null | 'unavailable'> {
  try {
    const res = await fetchWithTimeout(
      WIKIPEDIA_SUMMARY + encodeURIComponent(title.replace(/ /g, '_')),
      {
        accept: 'application/json',
        revalidate: TTL,
      },
    )
    if (res.status === 404) return null
    if (!res.ok) return 'unavailable'
    const json = (await res.json()) as {
      type?: string
      title?: string
      extract?: string
      content_urls?: { desktop?: { page?: string } }
    }
    const url = json.content_urls?.desktop?.page
    if (json.type !== 'standard' || !json.extract || !url || !RELEVANT.test(json.extract))
      return null
    return { text: excerpt(json.extract), title: json.title || title, url }
  } catch {
    return 'unavailable'
  }
}

/** The first Wikipedia summary that fits, trying the most specific title first. */
export async function wikipediaSummary(name: string): Promise<Summary | null> {
  for (const title of wikipediaCandidates(name)) {
    const summary = await fetchSummary(title)
    if (summary === 'unavailable') return null
    if (summary) return summary
  }
  return null
}

function ownLine(name: string, kind: 'saint' | 'feast', rank: string): string {
  return kind === 'saint'
    ? `The Church honors ${shortCelebrationName(name)} today (${rank}).`
    : `The Church celebrates ${shortCelebrationName(name)} today (${rank}).`
}

async function celebrationEntry(
  name: string,
  date: Date,
  rank: string,
  color: SaintDay['color'],
): Promise<{ day: SaintDay; complete: boolean }> {
  const kind = isSaintCelebration(name) ? 'saint' : 'feast'
  // Our own write-up first; it needs no credit, so Wikipedia is not asked.
  const ours = saintBioFor(name)
  const summary = !ours && features.sources.saints ? await wikipediaSummary(name) : null
  const day: SaintDay = {
    date: toISODate(date),
    name,
    kind,
    bio: ours?.bio ?? summary?.text ?? ownLine(name, kind, rank),
    ...(ours?.patronage?.length ? { patronage: ours.patronage } : {}),
    prayer: kind === 'saint' ? `${shortCelebrationName(name)}, pray for us.` : undefined,
    link: vaticanNewsSaintsUrl(date),
    color,
    restricted: false,
  }
  if (summary) {
    day.attribution = {
      source: 'Wikipedia',
      title: summary.title,
      url: summary.url,
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    }
  }
  return { day, complete: ours !== null || !features.sources.saints || summary !== null }
}

function dayEntry(date: Date): SaintDay {
  const entry = calendarEntry(date)
  const liturgical = liturgicalDayFromCalendar(date)
  const name = entry.type === 'FERIA' ? `Weekday in ${liturgical.season}` : entry.name
  const bio =
    entry.type === 'SUNDAY'
      ? 'On Sundays the Lord’s Day itself is celebrated, in place of saints’ memorials.'
      : entry.type === 'FERIA'
        ? 'No saint is celebrated in the calendar for the United States today. Many saints are remembered on this date in the Roman Martyrology.'
        : 'These days of Holy Week take the place of saints’ memorials.'
  return {
    date: toISODate(date),
    name,
    kind: 'day',
    bio,
    link: vaticanNewsSaintsUrl(date),
    color: liturgical.color,
    restricted: false,
  }
}

const VATICAN_TTL = 30 * 86400 // the page for a date is the same every year

/**
 * The saints Vatican News names for the date (names only), for days with no saint in our
 * calendar. Null when the page could not be read.
 */
export async function vaticanSaints(date: Date): Promise<string[] | null> {
  const key = `vatican-saints:${toISODate(date).slice(5)}`
  const cached = await cacheGet<string[]>(key)
  if (cached) return cached
  try {
    const res = await fetchWithTimeout(vaticanNewsSaintsUrl(date), {
      accept: 'text/html',
      revalidate: TTL,
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const names = parseVaticanSaints(await res.text())
    if (names.length === 0) throw new Error('no names on the page')
    await cacheSet(key, names, VATICAN_TTL)
    return names
  } catch (err) {
    console.warn(
      `[saint] Vatican News saints for ${toISODate(date)}: ${err instanceof Error ? err.message : String(err)}`,
    )
    return null
  }
}

/** "St. Malachy, Prophet" → "Saint Malachy". */
function invocationName(name: string): string {
  return name
    .split(',')[0]
    .replace(/^Sts?\.?\s+/, (m) => (/^Sts/.test(m) ? 'Saints ' : 'Saint '))
    .replace(/^(?:Bd|Bl)\.?\s+/, 'Blessed ')
    .trim()
}

/** Entries for the saints Vatican News names; we link to its page and copy only the names. */
function vaticanEntries(date: Date, names: string[], color: SaintDay['color']): SaintDay[] {
  return names.map((name) => ({
    date: toISODate(date),
    name,
    kind: 'saint' as const,
    bio: 'Remembered today in the Church’s calendar of saints (the Roman Martyrology), as listed by Vatican News.',
    prayer: `${invocationName(name)}, pray for us.`,
    link: vaticanNewsSaintsUrl(date),
    color,
    restricted: false,
  }))
}

export async function getByDate(date: Date): Promise<SaintDay[]> {
  // v2: days cached before our own write-ups are read again.
  const key = `saint:v2:${toISODate(date)}`
  const cached = await cacheGet<SaintDay[]>(key)
  if (cached) return cached

  let saints: SaintDay[]
  let ttl = TTL
  try {
    const entry = calendarEntry(date)
    if (NO_SAINT_TYPES.has(entry.type)) {
      const day = dayEntry(date)
      const names = features.sources.saints ? await vaticanSaints(date) : []
      if (names === null) ttl = TTL_PARTIAL
      saints = [day, ...vaticanEntries(date, names ?? [], day.color)]
    } else {
      const { rank, color } = liturgicalDayFromCalendar(date)
      const results = await Promise.all(
        splitCelebrations(entry.name).map((name) => celebrationEntry(name, date, rank, color)),
      )
      saints = results.map((r) => r.day)
      if (results.some((r) => !r.complete)) ttl = TTL_PARTIAL
    }
  } catch {
    ttl = TTL_PARTIAL
    const names = features.sources.saints ? await vaticanSaints(date) : null
    saints = names?.length
      ? vaticanEntries(date, names, undefined)
      : [
          {
            date: toISODate(date),
            name: 'Saint information unavailable',
            bio: 'We could not load today’s calendar. The link below lists the saints of the day.',
            link: vaticanNewsSaintsUrl(date),
            restricted: true,
          },
        ]
  }

  await cacheSet(key, saints, ttl)
  return saints
}
