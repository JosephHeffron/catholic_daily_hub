import { easterSunday } from './easter'
import { toISODate, addDays } from './date'
import type { LiturgicalDay } from '../types'

// Season-only calculation, used when the full calendar (lib/utils/calendar.ts) is unavailable.
// It knows the seasons and Sundays but no feasts.

function stripTime(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** First Sunday of Advent: the fourth Sunday before Christmas (Nov 27 – Dec 3). */
export function firstSundayOfAdvent(year: number): Date {
  const christmas = new Date(year, 11, 25)
  // The last Sunday strictly before Christmas is the 4th Sunday of Advent.
  const fourth = addDays(christmas, -(christmas.getDay() || 7))
  return addDays(fourth, -21)
}

/**
 * Baptism of the Lord, which ends the Christmas season (US rules): the Sunday after
 * Epiphany, or the Monday when Epiphany (the Sunday from Jan 2 to 8) falls on Jan 7 or 8.
 */
export function baptismOfTheLord(year: number): Date {
  const jan2 = new Date(year, 0, 2)
  const epiphany = addDays(jan2, (7 - jan2.getDay()) % 7)
  return epiphany.getDate() >= 7 ? addDays(epiphany, 1) : addDays(epiphany, 7)
}

export function liturgicalSeasonForDate(date: Date) {
  const d = stripTime(date)
  const y = d.getFullYear()
  const easter = easterSunday(y)

  if (d >= new Date(y, 11, 25) || d <= baptismOfTheLord(y))
    return { season: 'Christmas', color: 'white' as const }
  if (d >= firstSundayOfAdvent(y)) return { season: 'Advent', color: 'violet' as const }
  // Lent runs from Ash Wednesday (46 days before Easter) to the Triduum.
  const ashWednesday = addDays(easter, -46)
  const triduumStart = addDays(easter, -3)
  if (d >= ashWednesday && d < triduumStart) return { season: 'Lent', color: 'violet' as const }
  if (d >= triduumStart && d < easter) return { season: 'Triduum', color: 'red' as const }
  // Easter season: Easter Sunday through Pentecost (49 days after Easter).
  if (d >= easter && d <= addDays(easter, 49)) return { season: 'Easter', color: 'white' as const }
  return { season: 'Ordinary Time', color: 'green' as const }
}

export function simpleLiturgicalDay(d: Date): LiturgicalDay {
  const { season, color } = liturgicalSeasonForDate(d)
  return {
    date: toISODate(d),
    season,
    rank: d.getDay() === 0 ? 'sunday' : 'feria',
    color,
    celebrations: [],
  }
}
