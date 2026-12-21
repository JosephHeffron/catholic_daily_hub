import { addDays, dayNumber, toISODate } from './date'
import { easterSunday } from './easter'

// Holy days of obligation in the United States (USCCB complementary norms, 1991/1992):
// Christmas, Mary Mother of God (Jan 1), the Ascension, the Assumption (Aug 15),
// All Saints (Nov 1) and the Immaculate Conception (Dec 8). Sundays are days of obligation too.
// - Jan 1, Aug 15 and Nov 1 are not of obligation when they fall on a Saturday or a Monday.
// - When Dec 8 is a Sunday of Advent, the solemnity moves to Monday, Dec 9, without the obligation.
// - The Ascension moves to the Seventh Sunday of Easter except in a few provinces.

export type HolyDay = {
  /** YYYY-MM-DD */
  date: string
  name: string
  /** Whether Catholics must attend Mass that day (beyond the Sunday obligation). */
  obligation: boolean
  note?: string
}

const ASCENSION_THURSDAY_PROVINCES = 'Boston, Hartford, New York, Newark, Omaha and Philadelphia'

const fmt = (d: Date) =>
  d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

export function holyDaysInYear(year: number): HolyDay[] {
  const out: HolyDay[] = []
  const fixed = (month: number, day: number, name: string, abrogable: boolean) => {
    const d = new Date(year, month - 1, day)
    const dow = d.getDay()
    if (abrogable && (dow === 6 || dow === 1)) {
      out.push({
        date: toISODate(d),
        name,
        obligation: false,
        note: `Not a day of obligation this year (it falls on a ${dow === 6 ? 'Saturday' : 'Monday'}).`,
      })
    } else {
      out.push({ date: toISODate(d), name, obligation: true })
    }
  }

  fixed(1, 1, 'Mary, the Holy Mother of God', true)

  const easter = easterSunday(year)
  const thursday = addDays(easter, 39)
  out.push({
    date: toISODate(addDays(easter, 42)),
    name: 'The Ascension of the Lord',
    obligation: true,
    note: `Celebrated on this Sunday in most of the US; on ${fmt(thursday)} in the provinces of ${ASCENSION_THURSDAY_PROVINCES}, where that Thursday is the day of obligation.`,
  })

  fixed(8, 15, 'The Assumption of the Blessed Virgin Mary', true)
  fixed(11, 1, 'All Saints', true)

  const dec8 = new Date(year, 11, 8)
  if (dec8.getDay() === 0) {
    out.push({
      date: toISODate(new Date(year, 11, 9)),
      name: 'The Immaculate Conception of the Blessed Virgin Mary',
      obligation: false,
      note: 'Moved to Monday because December 8 is a Sunday of Advent; not a day of obligation this year.',
    })
  } else {
    fixed(12, 8, 'The Immaculate Conception of the Blessed Virgin Mary', false)
  }

  fixed(12, 25, 'The Nativity of the Lord (Christmas)', false)
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** Holy days from `from` (inclusive) through the next `days` days. */
export function upcomingHolyDays(from: Date, days = 365): HolyDay[] {
  const start = dayNumber(from)
  const end = start + days
  const year = from.getFullYear()
  return [...holyDaysInYear(year), ...holyDaysInYear(year + 1)].filter((h) => {
    const [y, m, d] = h.date.split('-').map(Number)
    const n = dayNumber(new Date(y, m - 1, d))
    return n >= start && n < end
  })
}
