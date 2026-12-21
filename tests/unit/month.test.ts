import { describe, expect, it } from 'vitest'
import { fastingFor } from '@/lib/utils/fasting'
import { monthCalendar, monthPath, parseMonth, shiftMonth, isMarked } from '@/lib/utils/month'
import sitemap from '@/app/sitemap'

const label = (y: number, m: number, d: number) => fastingFor(new Date(y, m - 1, d))?.label ?? null

describe('US days of fasting and abstinence', () => {
  it('Ash Wednesday and Good Friday are days of fast and abstinence', () => {
    expect(label(2027, 2, 10)).toBe('Fast and abstinence')
    expect(label(2027, 3, 26)).toBe('Fast and abstinence')
    expect(label(2026, 2, 18)).toBe('Fast and abstinence')
    expect(label(2026, 4, 3)).toBe('Fast and abstinence')
    expect(fastingFor(new Date(2026, 1, 18))).toMatchObject({ fast: true, abstinence: true })
  })

  it('the Fridays of Lent are days of abstinence', () => {
    const fridays = [12, 19, 26]
      .map((d) => label(2027, 2, d))
      .concat([5, 12].map((d) => label(2027, 3, d)))
    expect(fridays).toEqual(Array(5).fill('Abstinence'))
    expect(fastingFor(new Date(2027, 1, 12))).toMatchObject({ fast: false, abstinence: true })
  })

  it('a solemnity on a Friday of Lent lifts the abstinence (St Joseph, March 19, 2027)', () => {
    expect(label(2027, 3, 19)).toBeNull()
  })

  it('other days are not marked', () => {
    expect(label(2027, 2, 5)).toBeNull() // Friday before Lent
    expect(label(2027, 4, 2)).toBeNull() // Friday after Easter
    expect(label(2027, 3, 27)).toBeNull() // Holy Saturday
    expect(label(2027, 2, 11)).toBeNull() // Thursday after Ash Wednesday
  })
})

describe('month calendar', () => {
  it('lists every day with its colour, and marks seasons, holy days and fasting', () => {
    const feb = monthCalendar(2027, 2)
    expect(feb).toHaveLength(28)
    expect(feb[0]).toMatchObject({ date: '2027-02-01', day: 1, weekday: 1 })
    const ash = feb.find((d) => d.date === '2027-02-10')!
    expect(ash).toMatchObject({ seasonStart: 'Lent', fasting: { label: 'Fast and abstinence' } })
    expect(ash.liturgical.color).toBe('violet')
    expect(feb.filter((d) => d.seasonStart)).toHaveLength(1)
    expect(feb.filter((d) => d.fasting).map((d) => d.day)).toEqual([10, 12, 19, 26])

    const dec = monthCalendar(2026, 12)
    expect(dec.filter((d) => d.holyDay).map((d) => d.date)).toEqual(['2026-12-08', '2026-12-25'])
    expect(dec.filter((d) => d.seasonStart).map((d) => `${d.day} ${d.seasonStart}`)).toEqual([
      '25 Christmas',
    ])
    expect(dec[24].liturgical.season).toBe('Christmas')
  })

  it('marks a season that begins on the first of the month', () => {
    // Advent 2026 begins on Sunday, November 29; Christmas on December 25.
    const nov = monthCalendar(2026, 11)
    expect(nov.filter((d) => d.seasonStart).map((d) => `${d.day} ${d.seasonStart}`)).toEqual([
      '29 Advent',
    ])
  })

  it('leaves out holy days without the obligation', () => {
    // All Saints 2027 is a Monday, so not of obligation.
    expect(monthCalendar(2027, 11).filter((d) => d.holyDay)).toEqual([])
  })
})

describe('month paths', () => {
  it('parses strictly and within the supported years', () => {
    expect(parseMonth('2026', '12')).toEqual({ year: 2026, month: 12 })
    expect(parseMonth('2026', '1')).toEqual({ year: 2026, month: 1 })
    for (const [y, m] of [
      ['2026', '13'],
      ['2026', '0'],
      ['26', '1'],
      ['2026', 'ab'],
      ['1899', '12'],
      ['2200', '1'],
    ]) {
      expect(parseMonth(y, m)).toBeNull()
    }
  })

  it('moves across years and stops at the ends', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
    expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 })
    expect(shiftMonth(2026, 6, -18)).toEqual({ year: 2024, month: 12 })
    expect(shiftMonth(1900, 1, -1)).toBeNull()
    expect(shiftMonth(2199, 12, 1)).toBeNull()
    expect(monthPath(2027, 3)).toBe('/calendar/2027/03')
  })

  it('the sitemap lists 25 months around today', () => {
    const months = sitemap().filter((e) => /\/calendar\/\d{4}\/\d{2}$/.test(e.url))
    expect(months).toHaveLength(25)
    expect(sitemap().filter((e) => e.url.includes('/rosary/'))).toHaveLength(4)
  })
})

describe('isMarked', () => {
  it('leaves out plain weekdays and keeps celebrations, fasts and season starts', () => {
    const days = monthCalendar(2027, 2)
    const marked = days.filter(isMarked).map((d) => d.day)
    expect(marked).toContain(10) // Ash Wednesday
    expect(marked).toContain(12) // a Friday of Lent (abstinence)
    expect(marked).toContain(7) // a Sunday
    expect(marked).not.toContain(1) // Monday of the 5th week in Ordinary Time
    for (const d of days.filter((d) => !isMarked(d))) expect(d.liturgical.rank).toBe('feria')
  })
})
