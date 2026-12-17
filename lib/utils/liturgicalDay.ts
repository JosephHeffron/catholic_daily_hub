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

/** Hex colours for each liturgical colour, for images and feeds outside Tailwind. */
export const COLOR_HEX: Record<LiturgicalDay['color'], string> = {
  green: '#16a34a',
  white: '#f5f5f4',
  red: '#dc2626',
  violet: '#7c3aed',
  rose: '#f472b6',
  black: '#171717',
}
