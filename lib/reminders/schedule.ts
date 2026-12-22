import { DAYS } from '@/lib/parishes/schema'
import { nextOccurrence } from '@/lib/parishes/next'
import type { HolyDay } from '@/lib/utils/holyDays'

// When reminders are due. Pure, so it runs in the browser on the visitor's clock and in tests.

export type Reminder = { at: Date; title: string; body: string; tag: string }

/** The weekend Mass the visitor asked to be reminded of, at the parish saved on /parishes. */
export type MassChoice = {
  parishId: string
  day: 'Saturday' | 'Sunday'
  time: string
  vigil: boolean
}

/** Hour of the evening-before reminder for holy days, local time. */
export const HOLY_DAY_EVE_HOUR = 19
const MASS_LEAD_MS = 60 * 60_000

/** 7:00 PM the evening before the next holy day of obligation whose reminder is still ahead. */
export function holyDayEveReminder(now: Date, holyDays: HolyDay[]): Reminder | null {
  for (const h of holyDays) {
    if (!h.obligation) continue
    const [y, m, d] = h.date.split('-').map(Number)
    const at = new Date(y, m - 1, d - 1, HOLY_DAY_EVE_HOUR, 0, 0, 0)
    if (at > now) {
      return {
        at,
        title: 'Tomorrow is a holy day of obligation',
        body: h.name,
        tag: `holyday-${h.date}`,
      }
    }
  }
  return null
}

/** An hour before the next time the chosen weekend Mass comes round. */
export function massReminder(
  now: Date,
  choice: MassChoice | null | undefined,
  parishName: string,
): Reminder | null {
  if (!choice || !DAYS.includes(choice.day)) return null
  let mass = nextOccurrence(choice.day, choice.time, now)
  if (mass.getTime() - MASS_LEAD_MS <= now.getTime()) {
    mass = nextOccurrence(choice.day, choice.time, new Date(mass.getTime() + 60_000))
  }
  const at = new Date(mass.getTime() - MASS_LEAD_MS)
  const [h, m] = choice.time.split(':').map(Number)
  const clock = `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
  return {
    at,
    title: `Mass in an hour${choice.vigil ? ' (vigil)' : ''}`,
    body: `${parishName}, ${clock}`,
    tag: `mass-${mass.toISOString()}`,
  }
}
