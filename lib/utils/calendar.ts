import { calendarFor, type RomcalEntry, type RomcalType } from 'romcal'
import { toISODate, addDays } from './date'
import type { LiturgicalDay } from '../types'

/**
 * The General Roman Calendar for the United States, computed offline with romcal.
 * Ascension is moved to the following Sunday, as in most US dioceses.
 */
const OPTIONS = { country: 'unitedStates', locale: 'en', ascensionOnSunday: true } as const

const years = new Map<number, Map<string, RomcalEntry>>()

function yearIndex(year: number): Map<string, RomcalEntry> {
  let index = years.get(year)
  if (!index) {
    index = new Map()
    for (const entry of calendarFor({ year, ...OPTIONS })) {
      // romcal's moment is UTC midnight of the calendar day; its first 10 chars are the date.
      index.set(String(entry.moment).slice(0, 10), entry)
    }
    years.set(year, index)
  }
  return index
}

/** The day's entry in the calendar. Throws if romcal has none (it should always have one). */
export function calendarEntry(date: Date): RomcalEntry {
  const entry = yearIndex(date.getFullYear()).get(toISODate(date))
  if (!entry) throw new Error(`no calendar entry for ${toISODate(date)}`)
  return entry
}

/** romcal's day types as LiturgicalDay ranks. */
export const RANKS: Record<RomcalType, LiturgicalDay['rank']> = {
  SOLEMNITY: 'solemnity',
  TRIDUUM: 'triduum',
  SUNDAY: 'sunday',
  FEAST: 'feast',
  MEMORIAL: 'memorial',
  OPT_MEMORIAL: 'optional memorial',
  COMMEMORATION: 'commemoration',
  HOLY_WEEK: 'feria',
  FERIA: 'feria',
}

const COLORS: Record<string, LiturgicalDay['color']> = {
  WHITE: 'white',
  GOLD: 'white',
  RED: 'red',
  GREEN: 'green',
  PURPLE: 'violet',
  ROSE: 'rose',
  BLACK: 'black',
}

function seasonOf(entry: RomcalEntry): string {
  if (entry.type === 'TRIDUUM') return 'Triduum'
  switch (entry.data.season.value) {
    case 'Christmastide':
    case 'Christmas':
      return 'Christmas'
    case 'Eastertide':
      return 'Easter'
    case 'Holy Week':
      return 'Lent'
    default:
      return entry.data.season.value
  }
}

const WEEK = /\b(\d+)(?:st|nd|rd|th) (?:Sunday|week) of (Advent|Lent|Easter|Ordinary Time)/i

/**
 * The week of the season, read from the names of nearby days ("Monday of the 2nd week
 * of Lent"). Memorials don't carry it, so look back up to a week for a day of the same
 * season that does. Christmas, Holy Week and the Triduum have no numbered weeks.
 */
function weekOf(date: Date, entry: RomcalEntry): number | undefined {
  const season = seasonOf(entry)
  if (
    entry.type === 'HOLY_WEEK' ||
    entry.data.season.value === 'Holy Week' ||
    !/^(Advent|Lent|Easter|Ordinary Time)$/.test(season)
  ) {
    return undefined
  }
  for (let i = 0; i < 7; i++) {
    const m = WEEK.exec(calendarEntry(addDays(date, -i)).name)
    if (m) return m[2].toLowerCase() === season.toLowerCase() ? Number(m[1]) : undefined
  }
  return undefined
}

/**
 * A day can offer a choice of optional memorials: romcal joins them with "/", " Or "
 * or " and Saint ".
 */
export function splitCelebrations(name: string): string[] {
  return name
    .split(/\s*\/\s*|\s+Or\s+|\s+and\s+(?=Saints?\s)/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function liturgicalDayFromCalendar(date: Date): LiturgicalDay {
  const entry = calendarEntry(date)
  const rank = RANKS[entry.type]
  const color = COLORS[entry.data.meta.liturgicalColor?.key ?? ''] ?? 'green'
  const celebrations =
    entry.type === 'FERIA' || entry.type === 'HOLY_WEEK'
      ? [{ title: entry.name }]
      : splitCelebrations(entry.name).map((title) => ({ title, type: rank }))

  return {
    date: toISODate(date),
    season: seasonOf(entry),
    week: weekOf(date, entry),
    rank,
    color,
    celebrations,
    cycle: entry.data.meta.cycle?.value,
  }
}
