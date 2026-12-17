import { dayNumber } from '@/lib/utils/date'

/**
 * The item for `date`, rotating through `items` one per day, so a list of n items
 * shows each once every n days and never the same item two days running.
 */
export function pickForDate<T>(items: readonly T[], date: Date): T {
  if (items.length === 0) throw new Error('pickForDate: no items')
  const n = items.length
  return items[((dayNumber(date) % n) + n) % n]
}
