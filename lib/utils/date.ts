export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseYMD(yyyy: string | number, mm: string | number, dd: string | number): Date {
  return new Date(Number(yyyy), Number(mm) - 1, Number(dd))
}

/**
 * Strictly parse a calendar date. Returns a Date at local midnight whose
 * year/month/day match the input, or null for anything that is not a real date
 * (e.g. "2026-02-30", "26-1-1", "2026-13-01").
 */
export function parseCalendarDate(yyyy: string, mm: string, dd: string): Date | null {
  if (!/^\d{4}$/.test(yyyy) || !/^\d{1,2}$/.test(mm) || !/^\d{1,2}$/.test(dd)) return null
  const d = parseYMD(yyyy, mm, dd)
  if (
    d.getFullYear() !== Number(yyyy) ||
    d.getMonth() !== Number(mm) - 1 ||
    d.getDate() !== Number(dd)
  )
    return null
  return d
}

/** Parse "YYYY-MM-DD" as a calendar date (not as UTC midnight, which `new Date(str)` does). */
export function parseISODate(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  return m ? parseCalendarDate(m[1], m[2], m[3]) : null
}

/** The years the site serves (romcal and the Easter computation are Gregorian). */
export const MIN_YEAR = 1900
export const MAX_YEAR = 2199

/** True when the calendar day's year is within MIN_YEAR..MAX_YEAR. */
export function inSiteRange(d: Date): boolean {
  const y = d.getFullYear()
  return y >= MIN_YEAR && y <= MAX_YEAR
}

/** `parseISODate`, limited to the years the site serves; null otherwise. */
export function parseSiteDate(s: string): Date | null {
  const d = parseISODate(s)
  return d && inSiteRange(d) ? d : null
}

export const DEFAULT_TIMEZONE = 'America/New_York'

/** The IANA time zone that decides what "today" is on the site. */
export function siteTimeZone(): string {
  const tz = process.env.SITE_TIMEZONE || DEFAULT_TIMEZONE
  return isValidTimeZone(tz) ? tz : DEFAULT_TIMEZONE
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/**
 * Today's calendar date in `tz`, returned as a Date at local midnight with that
 * year/month/day. Adapters read dates with getFullYear/getMonth/getDate, so this
 * gives the same day whatever time zone the server runs in (UTC on Vercel).
 */
export function todayInZone(tz: string = siteTimeZone(), now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return parseYMD(get('year'), get('month'), get('day'))
}

export function addDays(d: Date, days: number): Date {
  const nd = new Date(d)
  nd.setDate(d.getDate() + days)
  return nd
}

const DAY_MS = 86_400_000

/** Whole days since the epoch for the local calendar date of `d` (DST-safe). */
export function dayNumber(d: Date): number {
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS)
}
