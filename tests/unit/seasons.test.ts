import { describe, it, expect } from 'vitest'
import { calendarFor } from 'romcal'
import { parseYMD, toISODate } from '@/lib/utils/date'
import { baptismOfTheLord, firstSundayOfAdvent, liturgicalSeasonForDate } from '@/lib/utils/seasons'

const season = (y: number, m: number, d: number) =>
  liturgicalSeasonForDate(parseYMD(y, m, d)).season

describe('fallback season calculation', () => {
  it('Advent starts on the fourth Sunday before Christmas', () => {
    expect(toISODate(firstSundayOfAdvent(2026))).toBe('2026-11-29')
    expect(toISODate(firstSundayOfAdvent(2027))).toBe('2027-11-28')
    expect(toISODate(firstSundayOfAdvent(2022))).toBe('2022-11-27') // Christmas on a Sunday
    expect(toISODate(firstSundayOfAdvent(2023))).toBe('2023-12-03') // Christmas on a Monday
  })

  it('Christmas runs to the Baptism of the Lord', () => {
    expect(toISODate(baptismOfTheLord(2026))).toBe('2026-01-11')
    expect(toISODate(baptismOfTheLord(2024))).toBe('2024-01-08') // Epiphany on Jan 7 → Monday
    expect(season(2026, 1, 5)).toBe('Christmas')
    expect(season(2026, 1, 11)).toBe('Christmas')
    expect(season(2026, 1, 12)).toBe('Ordinary Time')
  })

  it('agrees with the full calendar on the season of every day of 2025–2027', () => {
    const map: Record<string, string> = {
      Christmastide: 'Christmas',
      Eastertide: 'Easter',
      'Holy Week': 'Lent',
    }
    for (const year of [2025, 2026, 2027]) {
      for (const e of calendarFor({
        year,
        country: 'unitedStates',
        locale: 'en',
        ascensionOnSunday: true,
      })) {
        const date = parseYMD(year, Number(e.moment.slice(5, 7)), Number(e.moment.slice(8, 10)))
        const expected =
          e.type === 'TRIDUUM' ? 'Triduum' : (map[e.data.season.value] ?? e.data.season.value)
        expect(`${toISODate(date)} ${liturgicalSeasonForDate(date).season}`).toBe(
          `${toISODate(date)} ${expected}`,
        )
      }
    }
  })
})
