import { describe, expect, it } from 'vitest'
import { artForDate, FEAST_ART, SEASON_ART, type Artwork } from '@/lib/utils/art'
import { addDays } from '@/lib/utils/date'
import { calendarEntry } from '@/lib/utils/calendar'

const LICENCE = /^(Public domain|CC0|CC BY(-SA)? \d\.\d)$/
const all: [string, Artwork][] = [...Object.entries(FEAST_ART), ...Object.entries(SEASON_ART)]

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
})

describe('artForDate', () => {
  it('uses the feast’s painting on major feasts', () => {
    expect(artForDate(new Date(2026, 11, 25))).toBe(FEAST_ART.christmas)
    expect(artForDate(new Date(2027, 2, 28))).toBe(FEAST_ART.easter)
    expect(artForDate(new Date(2026, 4, 24))).toBe(FEAST_ART.pentecostSunday)
  })

  it('falls back to the season', () => {
    expect(artForDate(new Date(2026, 6, 14))).toBe(SEASON_ART['Ordinary Time'])
    expect(artForDate(new Date(2026, 11, 2))).toBe(SEASON_ART.Advent)
    expect(artForDate(new Date(2027, 1, 23))).toBe(SEASON_ART.Lent)
  })

  it('every feast key is a day romcal names in 2026 or 2027, so none is dead', () => {
    const seen = new Set<string>()
    for (let d = new Date(2026, 0, 1); d.getFullYear() < 2028; d = addDays(d, 1))
      seen.add(calendarEntry(d).key)
    expect(Object.keys(FEAST_ART).filter((k) => !seen.has(k))).toEqual([])
  })

  it('shows the Triduum’s painting on Holy Saturday', () => {
    expect(artForDate(new Date(2027, 2, 27))).toBe(SEASON_ART.Triduum)
  })

  it('has a painting for every day of 2026 and 2027', () => {
    for (let d = new Date(2026, 0, 1); d.getFullYear() < 2028; d = addDays(d, 1)) {
      expect(artForDate(d)).not.toBeNull()
    }
  })
})
