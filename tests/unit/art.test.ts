import { describe, expect, it } from 'vitest'
import { artForDate, FEAST_ART, SEASON_ART, type Artwork } from '@/lib/utils/art'
import { addDays } from '@/lib/utils/date'
import { calendarEntry } from '@/lib/utils/calendar'

const LICENCE = /^(Public domain|CC0|CC BY(-SA)? \d\.\d)$/
const seasonal: [string, Artwork][] = Object.entries(SEASON_ART).flatMap(([season, list]) =>
  list.map((a): [string, Artwork] => [`${season}: ${a.title}`, a]),
)
const all: [string, Artwork][] = [...Object.entries(FEAST_ART), ...seasonal]

/** Ordinary Time is most of the year: a month without a repeat. The Triduum's is Holy Saturday's. */
const MIN_ART: Record<string, number> = {
  'Ordinary Time': 31,
  Lent: 10,
  Easter: 10,
  Advent: 7,
  Christmas: 5,
  Triduum: 1,
}

describe('sacred art data', () => {
  it.each(all)('%s is a credited, openly licensed Commons image', (_key, a) => {
    expect(a.src).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//)
    expect(a.page).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
    expect(a.licence).toMatch(LICENCE)
    expect(a.title.length).toBeGreaterThan(2)
    expect(a.artist.length).toBeGreaterThan(2)
    expect(a.alt.length).toBeGreaterThan(10)
    expect(a.width).toBeGreaterThan(0)
    expect(a.height).toBeGreaterThan(0)
  })

  it('has art for every season', () => {
    expect(Object.keys(SEASON_ART).sort()).toEqual([
      'Advent',
      'Christmas',
      'Easter',
      'Lent',
      'Ordinary Time',
      'Triduum',
    ])
  })

  it('has enough for each season to change every day, with no picture listed twice', () => {
    for (const [season, list] of Object.entries(SEASON_ART))
      expect(list.length, season).toBeGreaterThanOrEqual(MIN_ART[season])
    // By the picture's own file, so the same one can't come back under another title.
    expect(all.map(([, a]) => a.page).filter((p, i, pages) => pages.indexOf(p) !== i)).toEqual([])
    expect(all.map(([, a]) => a.alt).filter((t, i, alts) => alts.indexOf(t) !== i)).toEqual([])
  })

  it('loads each picture from its own Commons page, at 960 pixels wide or less', () => {
    for (const [key, a] of all) {
      const file = decodeURIComponent(a.page.split('/wiki/File:')[1])
      expect(decodeURIComponent(a.src), key).toContain(file)
      expect(a.src, key).not.toContain('?')
      expect(a.width, key).toBeLessThanOrEqual(960)
    }
  })
})

describe('artForDate', () => {
  it('uses the feast’s painting on major feasts', () => {
    expect(artForDate(new Date(2026, 11, 25))).toBe(FEAST_ART.christmas)
    expect(artForDate(new Date(2027, 2, 28))).toBe(FEAST_ART.easter)
    expect(artForDate(new Date(2026, 4, 24))).toBe(FEAST_ART.pentecostSunday)
  })

  it('falls back to one of the season’s', () => {
    expect(SEASON_ART['Ordinary Time']).toContain(artForDate(new Date(2026, 6, 14)))
    expect(SEASON_ART.Advent).toContain(artForDate(new Date(2026, 11, 2)))
    expect(SEASON_ART.Lent).toContain(artForDate(new Date(2027, 1, 23)))
  })

  it('every feast key is a day romcal names in 2026 or 2027, so none is dead', () => {
    const seen = new Set<string>()
    for (let d = new Date(2026, 0, 1); d.getFullYear() < 2028; d = addDays(d, 1))
      seen.add(calendarEntry(d).key)
    expect(Object.keys(FEAST_ART).filter((k) => !seen.has(k))).toEqual([])
  })

  it('shows the Triduum’s painting on Holy Saturday', () => {
    expect(artForDate(new Date(2027, 2, 27))).toBe(SEASON_ART.Triduum[0])
  })

  it('has a picture for every day of 2026 to 2028, never the same two days running', () => {
    let yesterday: Artwork | null = null
    for (let d = new Date(2026, 0, 1); d.getFullYear() < 2029; d = addDays(d, 1)) {
      const today = artForDate(d)
      expect(today).not.toBeNull()
      expect(today, d.toDateString()).not.toBe(yesterday)
      yesterday = today
    }
  })

  it('shows every season’s picture in the course of three years', () => {
    const shown = new Set<Artwork | null>()
    for (let d = new Date(2026, 0, 1); d.getFullYear() < 2029; d = addDays(d, 1))
      shown.add(artForDate(d))
    expect(seasonal.filter(([, a]) => !shown.has(a)).map(([key]) => key)).toEqual([])
  })
})
