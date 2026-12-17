import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { toISODate } from '@/lib/utils/date'
import { calendarEntry, liturgicalDayFromCalendar, splitCelebrations } from '@/lib/utils/calendar'
import { excerpt, isSaintCelebration, shortCelebrationName, vaticanNewsSaintsUrl, wikipediaCandidates } from '@/lib/utils/saints'
import type { SaintDay } from '@/lib/types'
import { features } from '@/lib/config/features'

const TTL = 86400 // the calendar can't change during the day
const TTL_PARTIAL = 3600 // retry sooner when a summary could not be fetched

const WIKIPEDIA_SUMMARY = 'https://en.wikipedia.org/api/rest_v1/page/summary/'
const USER_AGENT = 'CatholicDailyHub/1.0 (daily Catholic calendar site)'

// A summary must read like it is about a saint or a feast, not a namesake.
const RELEVANT = /\b(saints?|church|catholic|christian|christianity|martyr(?:ed)?|bishop|priest|pope|nun|monk|friar|virgin|apostles?|religious|feast|jesus|christ|mary|canoni[sz]ed|beatified|liturg\w*|god)\b/i

type Summary = { text: string; title: string; url: string }

/** Days on which no saint or feast is kept: the day itself is the celebration. */
const NO_SAINT_TYPES = new Set(['FERIA', 'SUNDAY', 'HOLY_WEEK', 'TRIDUUM'])

/** 'unavailable': Wikipedia did not answer (rate limit, error, timeout), so trying another title is pointless. */
async function fetchSummary(title: string): Promise<Summary | null | 'unavailable'> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 4000)
  try {
    const res = await fetch(WIKIPEDIA_SUMMARY + encodeURIComponent(title.replace(/ /g, '_')), {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      signal: controller.signal,
      next: { revalidate: TTL },
    })
    if (res.status === 404) return null
    if (!res.ok) return 'unavailable'
    const json = (await res.json()) as {
      type?: string
      title?: string
      extract?: string
      content_urls?: { desktop?: { page?: string } }
    }
    const url = json.content_urls?.desktop?.page
    if (json.type !== 'standard' || !json.extract || !url || !RELEVANT.test(json.extract)) return null
    return { text: excerpt(json.extract), title: json.title || title, url }
  } catch {
    return 'unavailable'
  } finally {
    clearTimeout(timeout)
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

async function celebrationEntry(name: string, date: Date, rank: string, color: SaintDay['color']): Promise<{ day: SaintDay; complete: boolean }> {
  const kind = isSaintCelebration(name) ? 'saint' : 'feast'
  const summary = features.sources.saints ? await wikipediaSummary(name) : null
  const day: SaintDay = {
    date: toISODate(date),
    name,
    kind,
    bio: summary?.text ?? ownLine(name, kind, rank),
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
  return { day, complete: !features.sources.saints || summary !== null }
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

export async function getByDate(date: Date): Promise<SaintDay[]> {
  const key = `saint:${toISODate(date)}`
  const cached = await cacheGet<SaintDay[]>(key)
  if (cached) return cached

  let saints: SaintDay[]
  let ttl = TTL
  try {
    const entry = calendarEntry(date)
    if (NO_SAINT_TYPES.has(entry.type)) {
      saints = [dayEntry(date)]
    } else {
      const { rank, color } = liturgicalDayFromCalendar(date)
      const results = await Promise.all(splitCelebrations(entry.name).map(name => celebrationEntry(name, date, rank, color)))
      saints = results.map(r => r.day)
      if (results.some(r => !r.complete)) ttl = TTL_PARTIAL
    }
  } catch {
    ttl = TTL_PARTIAL
    saints = [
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
