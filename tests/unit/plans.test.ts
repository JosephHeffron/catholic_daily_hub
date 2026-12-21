import { describe, expect, it } from 'vitest'
import data from '@/data/plans.json'
import { bibleHref } from '@/lib/bible/cite'
import { dayNumber, toISODate } from '@/lib/utils/date'
import { parseProgress, progressKey, toggleDay } from '@/lib/utils/planProgress'
import { PLAN_IDS, planById, planDayFor, planDays, planYearFor } from '@/lib/utils/plans'
import { prayerById } from '@/lib/utils/prayers'
import { fastingFor } from '@/lib/utils/fasting'
import { existsSync } from 'node:fs'

describe('the plan data', () => {
  for (const id of PLAN_IDS) {
    const plan = planById(id)!
    it(`${id}: every passage opens in our Bible, every prayer exists, every line is ours`, () => {
      for (const [i, day] of plan.days.entries()) {
        expect(bibleHref(day.read), `day ${i + 1}: ${day.read}`).not.toBeNull()
        expect(prayerById(day.prayer), `day ${i + 1}: ${day.prayer}`).not.toBeNull()
        expect(day.line.length).toBeGreaterThan(30)
        expect(day.line.length).toBeLessThan(260)
        expect(day.line).not.toMatch(/[“”"]/)
        expect(day.line).not.toMatch(
          /and with your spirit|consubstantial|through my most grievous fault/i,
        )
      }
      expect(new Set(plan.days.map((d) => d.read)).size).toBe(plan.days.length)
    })
    it(`${id}: every extra link is one of our pages`, () => {
      for (const day of plan.days) {
        if (!day.more) continue
        const route =
          day.more.href === '/confession'
            ? 'app/confession/page.tsx'
            : day.more.href.startsWith('/rosary/')
              ? 'app/rosary/[set]/page.tsx'
              : null
        expect(route, day.more.href).not.toBeNull()
        expect(existsSync(route!)).toBe(true)
        expect([
          '/confession',
          '/rosary/joyful',
          '/rosary/sorrowful',
          '/rosary/glorious',
          '/rosary/luminous',
        ]).toContain(day.more.href)
      }
    })
  }

  it('has 28 Advent days, the last 8 for December 17–24', () => {
    const advent = data.plans.advent.days
    expect(advent).toHaveLength(28)
    expect(advent[20].line).toMatch(/^December 17: O Sapientia/)
    expect(advent[27].line).toMatch(/^December 24/)
  })
})

describe('planDays (Advent)', () => {
  it('runs from the first Sunday of Advent to Christmas Eve', () => {
    const lengths: Record<number, number> = { 2022: 28, 2023: 22, 2026: 26, 2027: 27, 2028: 22 }
    for (const [year, length] of Object.entries(lengths)) {
      const days = planDays('advent', Number(year))
      expect(days, year).toHaveLength(length)
      expect(days[0].date.getDay()).toBe(0)
      expect(toISODate(days.at(-1)!.date)).toBe(`${year}-12-24`)
      expect(days.map((d) => d.day)).toEqual(Array.from({ length }, (_, i) => i + 1))
    }
    expect(toISODate(planDays('advent', 2026)[0].date)).toBe('2026-11-29')
  })

  it('always gives December 17–24 the O Antiphon days, and never repeats a day', () => {
    const advent = data.plans.advent.days
    for (let year = 2022; year <= 2040; year++) {
      const days = planDays('advent', year)
      const entries = days.map((d) => d.entry)
      expect(new Set(entries).size, String(year)).toBe(days.length)
      expect(entries.slice(-8)).toEqual(advent.slice(-8))
      expect(entries[0]).toBe(advent[0])
    }
  })
})

describe('planDayFor and planYearFor', () => {
  it('finds the day of Advent', () => {
    const p = planDayFor(new Date(2026, 11, 18))!
    expect(p.plan.id).toBe('advent')
    expect(p.day.day).toBe(20)
    expect(p.total).toBe(26)
    expect(p.day.entry.line).toMatch(/^December 18/)
    expect(planDayFor(new Date(2026, 11, 25))).toBeNull()
    expect(planDayFor(new Date(2026, 6, 1))).toBeNull()
  })

  it('shows this year’s plan until it ends, then next year’s', () => {
    expect(planYearFor('advent', new Date(2026, 0, 5))).toBe(2026)
    expect(planYearFor('advent', new Date(2026, 11, 24))).toBe(2026)
    expect(planYearFor('advent', new Date(2026, 11, 25))).toBe(2027)
  })

  it('counts days by the calendar', () => {
    const days = planDays('advent', 2027)
    for (let i = 1; i < days.length; i++)
      expect(dayNumber(days[i].date) - dayNumber(days[i - 1].date)).toBe(1)
  })
})

describe('plan progress', () => {
  it('keeps one key per plan and year', () => {
    expect(progressKey('advent', 2026)).toBe('plan:advent:2026')
  })
  it('reads only valid day numbers, sorted, once each', () => {
    expect(parseProgress('[3,1,3,0,27,"2",2.5,26]', 26)).toEqual([1, 3, 26])
    expect(parseProgress('{"a":1}', 26)).toEqual([])
    expect(parseProgress('not json', 26)).toEqual([])
    expect(parseProgress(null, 26)).toEqual([])
  })
  it('ticks and unticks a day', () => {
    expect(toggleDay([1, 4], 2)).toEqual([1, 2, 4])
    expect(toggleDay([1, 2, 4], 2)).toEqual([1, 4])
  })
})

describe('planDays (Lent)', () => {
  it('runs 46 days from Ash Wednesday to Holy Saturday', () => {
    const cases: Record<number, [string, string]> = {
      2026: ['2026-02-18', '2026-04-04'],
      2027: ['2027-02-10', '2027-03-27'],
      2028: ['2028-03-01', '2028-04-15'],
    }
    for (const [year, [first, last]] of Object.entries(cases)) {
      const days = planDays('lent', Number(year))
      expect(days).toHaveLength(46)
      expect(toISODate(days[0].date)).toBe(first)
      expect(toISODate(days.at(-1)!.date)).toBe(last)
    }
  })

  it('puts the Sundays, Fridays and Holy Week where the lines say', () => {
    for (let year = 2026; year <= 2040; year++) {
      const days = planDays('lent', year)
      expect(days[0].entry.line).toMatch(/^Ash Wednesday/)
      expect(days[39].entry.line).toMatch(/^Palm Sunday/)
      expect(days[39].date.getDay()).toBe(0)
      expect(days[43].entry.line).toMatch(/^Holy Thursday/)
      expect(days[44].entry.line).toMatch(/^Good Friday/)
      for (const [i, n] of ['First', 'Second', 'Third', 'Fourth', 'Fifth'].entries()) {
        expect(days[4 + 7 * i].entry.line).toMatch(new RegExp(`^${n} Sunday of Lent`))
        expect(days[4 + 7 * i].date.getDay()).toBe(0)
      }
      // Every Friday is a day at the foot of the Cross.
      for (const d of days.filter((d) => d.date.getDay() === 5))
        expect(d.entry.prayer).toBe('we-adore-thee')
    }
  })

  it('falls on the US days of fasting and abstinence', () => {
    const days = planDays('lent', 2027)
    const fasts = days.filter((d) => fastingFor(d.date)?.fast).map((d) => d.day)
    expect(fasts).toEqual([1, 45])
    expect(days.filter((d) => fastingFor(d.date)).length).toBeGreaterThanOrEqual(7)
  })

  it('is found by planDayFor, and next year’s shows after Holy Saturday', () => {
    const p = planDayFor(new Date(2027, 1, 10))!
    expect(p.plan.id).toBe('lent')
    expect(p.day.day).toBe(1)
    expect(p.total).toBe(46)
    expect(planDayFor(new Date(2027, 2, 28))).toBeNull()
    expect(planYearFor('lent', new Date(2027, 2, 27))).toBe(2027)
    expect(planYearFor('lent', new Date(2027, 2, 28))).toBe(2028)
  })
})
