import { liturgicalDayFromCalendar } from '@/lib/utils/calendar'
import { simpleLiturgicalDay } from '@/lib/utils/seasons'
import type { LiturgicalDay } from '@/lib/types'

/** The liturgical day, computed offline (romcal), or the season-only fallback. Never throws. */
export function liturgicalDayOffline(date: Date): LiturgicalDay {
  try {
    return liturgicalDayFromCalendar(date)
  } catch {
    return { ...simpleLiturgicalDay(date), restricted: true }
  }
}
