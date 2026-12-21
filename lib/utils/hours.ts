import { addDays, toISODate } from '@/lib/utils/date'
import type { HourLink } from '@/lib/types'

/** The Hours as Universalis names its pages (US calendar). Midday Prayer is `sext.htm`. */
const HOURS: { name: string; page: string }[] = [
  { name: 'Office of Readings', page: 'readings' },
  { name: 'Morning Prayer (Lauds)', page: 'lauds' },
  { name: 'Midday Prayer', page: 'sext' },
  { name: 'Evening Prayer (Vespers)', page: 'vespers' },
  { name: 'Night Prayer (Compline)', page: 'compline' },
]

/**
 * The free Universalis site serves only "yesterday, today and the week ahead";
 * other dates are a 404. We link per date from today to six days ahead, which
 * stays inside that window whichever side of midnight Universalis is on.
 */
export const UNIVERSALIS_DAYS_AHEAD = 6

function compact(d: Date): string {
  return toISODate(d).replace(/-/g, '')
}

export function inUniversalisWindow(date: Date, today: Date): boolean {
  const iso = toISODate(date)
  return iso >= toISODate(today) && iso <= toISODate(addDays(today, UNIVERSALIS_DAYS_AHEAD))
}

export function universalisHourLinks(base: string, date: Date): HourLink[] {
  const root = base.replace(/\/+$/, '')
  return HOURS.map((h) => ({ name: h.name, link: `${root}/usa/${compact(date)}/${h.page}.htm` }))
}

/** The Universalis page for whatever day it is now (US calendar). */
export function universalisTodayUrl(base: string): string {
  return `${base.replace(/\/+$/, '')}/usa/today.htm`
}
