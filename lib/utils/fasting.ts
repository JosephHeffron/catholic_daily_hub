import { addDays, dayNumber } from './date'
import { easterSunday } from './easter'
import { calendarEntry } from './calendar'

// Days of fasting and abstinence in the United States (canons 1250–1253; USCCB, 1966/1983):
// - Ash Wednesday and Good Friday: fast and abstinence.
// - Fridays of Lent: abstinence from meat. A solemnity on a Friday lifts it (canon 1251),
//   e.g. St Joseph on March 19 or the Annunciation when it falls on a Friday of Lent.
// Other Fridays of the year are days of penance, but in the US another penance may replace
// abstinence, so they are not marked.

export type Fasting = {
  fast: boolean
  abstinence: boolean
  /** Short label for the calendar grid and the notice on Today. */
  label: string
  /** Who the rule binds, for the notice. */
  note: string
}

const FAST_NOTE =
  'Catholics aged 18 to 59 fast (one full meal, and two smaller ones that together are less than a full meal); those 14 and older abstain from meat.'
const ABSTINENCE_NOTE = 'Catholics aged 14 and older abstain from meat.'

/** The fast or abstinence that applies on `date`, or null if none does. */
export function fastingFor(date: Date): Fasting | null {
  const easter = easterSunday(date.getFullYear())
  const n = dayNumber(date)
  const ashWednesday = dayNumber(addDays(easter, -46))
  const goodFriday = dayNumber(addDays(easter, -2))

  if (n === ashWednesday || n === goodFriday) {
    return { fast: true, abstinence: true, label: 'Fast and abstinence', note: FAST_NOTE }
  }
  if (date.getDay() === 5 && n > ashWednesday && n < goodFriday) {
    if (calendarEntry(date).type === 'SOLEMNITY') return null
    return { fast: false, abstinence: true, label: 'Abstinence', note: ABSTINENCE_NOTE }
  }
  return null
}
