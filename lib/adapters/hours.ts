import { todayInZone, toISODate } from '@/lib/utils/date'
import { inUniversalisWindow, universalisHourLinks, universalisTodayUrl } from '@/lib/utils/hours'
import type { HoursSummary } from '@/lib/types'
import { features } from '@/lib/config/features'
import { sources } from '@/lib/config/sources'

/**
 * Links to the Liturgy of the Hours for `date` on Universalis. The texts are
 * copyrighted, so we only link to them. Universalis's free site shows a date only
 * from yesterday to a week ahead, so other dates get a general link and a note.
 * Pure computation (no fetch), so nothing is cached.
 */
export async function getByDate(date: Date, today: Date = todayInZone()): Promise<HoursSummary> {
  const iso = toISODate(date)
  const base = sources.hoursBase
  const general = universalisTodayUrl(base)

  if (!features.sources.hours) return { date: iso, hours: [], link: general, restricted: true }

  if (inUniversalisWindow(date, today)) {
    const hours = universalisHourLinks(base, date)
    return { date: iso, hours, link: hours[1].link, restricted: true }
  }

  return {
    date: iso,
    hours: [],
    link: general,
    note: 'Universalis shows the Hours from today to a week ahead. Come back closer to this date, or pray today’s Office.',
    restricted: true,
  }
}
