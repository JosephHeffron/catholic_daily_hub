import { describe, expect, it } from 'vitest'
import { holyDaysInYear, upcomingHolyDays } from '@/lib/utils/holyDays'

const summary = (year: number) =>
  holyDaysInYear(year).map((h) => `${h.date}${h.obligation ? '' : ' (no obligation)'}`)

describe('US holy days of obligation', () => {
  it('2025: All Saints on a Saturday is not of obligation', () => {
    expect(summary(2025)).toEqual([
      '2025-01-01',
      '2025-06-01', // Ascension, moved to Sunday
      '2025-08-15',
      '2025-11-01 (no obligation)',
      '2025-12-08', // a Monday, but the Immaculate Conception keeps its obligation
      '2025-12-25',
    ])
  })

  it('2026: the Assumption on a Saturday is not of obligation', () => {
    expect(summary(2026)).toEqual([
      '2026-01-01',
      '2026-05-17',
      '2026-08-15 (no obligation)',
      '2026-11-01',
      '2026-12-08',
      '2026-12-25',
    ])
  })

  it('2027: All Saints on a Monday is not of obligation', () => {
    expect(summary(2027)).toEqual([
      '2027-01-01',
      '2027-05-09',
      '2027-08-15',
      '2027-11-01 (no obligation)',
      '2027-12-08',
      '2027-12-25',
    ])
  })

  it('2024: the Immaculate Conception moves to Monday without the obligation', () => {
    const dec = holyDaysInYear(2024).find((h) => h.name.includes('Immaculate'))
    expect(dec).toMatchObject({ date: '2024-12-09', obligation: false })
  })

  it('2022: Mary, Mother of God on a Saturday is not of obligation', () => {
    expect(holyDaysInYear(2022)[0]).toMatchObject({ date: '2022-01-01', obligation: false })
  })

  it('notes the provinces that keep Ascension Thursday', () => {
    const asc = holyDaysInYear(2026).find((h) => h.name.includes('Ascension'))
    expect(asc?.note).toContain('Thursday, May 14')
    expect(asc?.note).toContain('Philadelphia')
  })

  it('lists the next year of holy days from a date, across the new year', () => {
    const list = upcomingHolyDays(new Date(2026, 11, 17))
    expect(list[0].date).toBe('2026-12-25')
    expect(list.map((h) => h.date)).toContain('2027-11-01')
    expect(list.map((h) => h.date)).not.toContain('2027-12-25')
    expect(upcomingHolyDays(new Date(2026, 11, 25))[0].date).toBe('2026-12-25')
  })
})
