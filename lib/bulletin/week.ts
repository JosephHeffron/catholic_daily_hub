import { addDays, toISODate } from '@/lib/utils/date'
import { isMarked, monthCalendar, type MonthDay } from '@/lib/utils/month'
import type { ReadingRef } from '@/lib/types'

// Unit 102: the bulletin insert (/bulletin/[yyyy]/[mm]/[dd]). Everything here is computed
// offline from the calendar, so a parish can print next Sunday's insert days ahead.

/** The Sunday on or after `date` (the date itself if it is a Sunday). */
export function sundayOnOrAfter(date: Date): Date {
  return addDays(date, (7 - date.getDay()) % 7)
}

/** "/bulletin/2026/12/20" */
export function bulletinPath(sunday: Date): string {
  return `/bulletin/${toISODate(sunday).replaceAll('-', '/')}`
}

export type BulletinWeek = {
  sunday: MonthDay
  /** The marked days from Monday to the next Saturday (feasts, memorials, holy days, fasts). */
  week: MonthDay[]
}

/** The Sunday and the week that follows it, from the month calendar. */
export function bulletinWeek(sunday: Date): BulletinWeek {
  const days = new Map<string, MonthDay>()
  for (const d of [sunday, addDays(sunday, 6)]) {
    for (const m of monthCalendar(d.getFullYear(), d.getMonth() + 1)) days.set(m.date, m)
  }
  const at = (n: number) => days.get(toISODate(addDays(sunday, n)))!
  const week = [1, 2, 3, 4, 5, 6].map(at).filter(isMarked)
  return { sunday: at(0), week }
}

/** The Mass Gospel: the last one listed (Palm Sunday lists the procession first), skipping an "or". */
export function massGospel(refs: ReadingRef[]): ReadingRef | undefined {
  return refs.filter((r) => r.kind === 'gospel' && !r.alternative).at(-1)
}
