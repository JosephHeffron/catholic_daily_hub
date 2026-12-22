import { dayNumber } from '@/lib/utils/date'
import type { HistoryEvent } from '@/lib/types'

/** How far from the date to look for the nearest entries when none fall on it. */
export const HISTORY_WINDOW_DAYS = 7

/** "MM-DD" for the calendar date of `d`. */
export function monthDay(d: Date): string {
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const MONTH_DAY = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

/** How to date an entry on the card for `date`: "1962", or "Oct 11, 1962" for one from a nearby date. */
export function historyLabel(h: HistoryEvent, date: Date): string {
  if (h.date === monthDay(date)) return String(h.year)
  return `${MONTH_DAY.format(new Date(`2000-${h.date}T00:00:00Z`))}, ${h.year}`
}

/** Days from `date` to the nearest occurrence of "MM-DD" (negative if it was earlier), or null for Feb 29 in a common year. */
function offset(md: string, date: Date): number | null {
  const [m, d] = md.split('-').map(Number)
  let best: number | null = null
  for (const y of [date.getFullYear() - 1, date.getFullYear(), date.getFullYear() + 1]) {
    const when = new Date(y, m - 1, d)
    if (when.getMonth() !== m - 1) continue // Feb 29 outside a leap year
    const diff = dayNumber(when) - dayNumber(date)
    if (best === null || Math.abs(diff) < Math.abs(best)) best = diff
  }
  return best
}

/**
 * Church history for `date`: every entry on its month and day, oldest first. When
 * none falls on it, the entries on the nearest date within a week (a later date
 * wins a tie); the card shows their own date. Empty if nothing is that close.
 */
export function historyForDate(date: Date, entries: readonly HistoryEvent[]): HistoryEvent[] {
  const md = monthDay(date)
  const exact = entries.filter((e) => e.date === md)
  if (exact.length > 0) return [...exact].sort((a, b) => a.year - b.year)

  let nearest: { md: string; diff: number } | null = null
  for (const e of entries) {
    const diff = offset(e.date, date)
    if (diff === null || Math.abs(diff) > HISTORY_WINDOW_DAYS) continue
    if (
      !nearest ||
      Math.abs(diff) < Math.abs(nearest.diff) ||
      (Math.abs(diff) === Math.abs(nearest.diff) && diff > nearest.diff)
    ) {
      nearest = { md: e.date, diff }
    }
  }
  if (!nearest) return []
  const near = nearest.md
  return entries.filter((e) => e.date === near).sort((a, b) => a.year - b.year)
}
