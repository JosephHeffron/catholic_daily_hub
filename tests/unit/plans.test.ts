import { describe, expect, it } from 'vitest'
import data from '@/data/plans.json'
import { bibleHref } from '@/lib/bible/cite'
import { dayNumber, toISODate } from '@/lib/utils/date'
import { parseProgress, progressKey, toggleDay } from '@/lib/utils/planProgress'
import { PLAN_IDS, planById, planDayFor, planDays, planYearFor } from '@/lib/utils/plans'
import { prayerById } from '@/lib/utils/prayers'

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
        expect(day.line).not.toMatch(/and with your spirit|consubstantial|through my most grievous fault/i)
      }
      expect(new Set(plan.days.map(d => d.read)).size).toBe(plan.days.length)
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
      expect(days.map(d => d.day)).toEqual(Array.from({ length }, (_, i) => i + 1))
    }
    expect(toISODate(planDays('advent', 2026)[0].date)).toBe('2026-11-29')
  })

  it('always gives December 17–24 the O Antiphon days, and never repeats a day', () => {
    const advent = data.plans.advent.days
    for (let year = 2022; year <= 2040; year++) {
      const days = planDays('advent', year)
      const entries = days.map(d => d.entry)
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
    for (let i = 1; i < days.length; i++) expect(dayNumber(days[i].date) - dayNumber(days[i - 1].date)).toBe(1)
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
