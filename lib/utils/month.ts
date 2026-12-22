import { MAX_YEAR, MIN_YEAR, addDays, toISODate } from './date'
import { liturgicalDayFromCalendar } from './calendar'
import { fastingFor, type Fasting } from './fasting'
import { holyDaysInYear, type HolyDay } from './holyDays'
import type { LiturgicalDay } from '../types'

// The month view (/calendar/[yyyy]/[mm]), computed offline from romcal, the US holy days
// and the US days of fasting and abstinence.

/** Years the month pages accept (defined in date.ts, shared with the day pages and /api/today). */
export { MIN_YEAR, MAX_YEAR }

export type MonthDay = {
  /** YYYY-MM-DD */
  date: string
  day: number
  /** 0 = Sunday … 6 = Saturday */
  weekday: number
  liturgical: LiturgicalDay
  /** Set only for a holy day of obligation. */
  holyDay?: HolyDay
  fasting: Fasting | null
  /** The season that begins on this day, if one does. */
  seasonStart?: string
}

/** Strictly parse a month in the URL ("2026", "12" or "1"); null if invalid or out of range. */
export function parseMonth(yyyy: string, mm: string): { year: number; month: number } | null {
  if (!/^\d{4}$/.test(yyyy) || !/^\d{1,2}$/.test(mm)) return null
  const year = Number(yyyy)
  const month = Number(mm)
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12) return null
  return { year, month }
}

/** The month `delta` months away, or null if that leaves the supported years. */
export function shiftMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } | null {
  const index = year * 12 + (month - 1) + delta
  const y = Math.floor(index / 12)
  if (y < MIN_YEAR || y > MAX_YEAR) return null
  return { year: y, month: (index % 12) + 1 }
}

/** "/calendar/2026/12" */
export function monthPath(year: number, month: number): string {
  return `/calendar/${year}/${String(month).padStart(2, '0')}`
}

/** Every day of the month (month is 1–12). */
export function monthCalendar(year: number, month: number): MonthDay[] {
  const obligations = new Map(
    holyDaysInYear(year)
      .filter((h) => h.obligation)
      .map((h) => [h.date, h]),
  )
  let previous = liturgicalDayFromCalendar(new Date(year, month - 1, 0)).season
  const days: MonthDay[] = []
  for (let d = new Date(year, month - 1, 1); d.getMonth() === month - 1; d = addDays(d, 1)) {
    const liturgical = liturgicalDayFromCalendar(d)
    const date = toISODate(d)
    days.push({
      date,
      day: d.getDate(),
      weekday: d.getDay(),
      liturgical,
      holyDay: obligations.get(date),
      fasting: fastingFor(d),
      seasonStart: liturgical.season !== previous ? liturgical.season : undefined,
    })
    previous = liturgical.season
  }
  return days
}

/** A day is listed when something is on it: any celebration above a plain weekday, a holy day, a fast or the start of a season. */
export function isMarked(day: MonthDay): boolean {
  return day.liturgical.rank !== 'feria' || Boolean(day.holyDay || day.fasting || day.seasonStart)
}
