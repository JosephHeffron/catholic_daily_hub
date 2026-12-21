import { describe, expect, it } from 'vitest'
import data from '@/data/sundayChildren.json'
import { addDays } from '@/lib/utils/date'
import { childQuestionFor, familyActivityFor, sundayPath } from '@/lib/utils/sundayPrep'

const SEASONS = ['Advent', 'Christmas', 'Lent', 'Easter', 'Ordinary Time']
const lists = {
  children: data.children as Record<string, string[]>,
  activities: data.activities as Record<string, string[]>,
}

describe('the Sunday prep data', () => {
  for (const [name, bySeason] of Object.entries(lists)) {
    it(`${name}: at least 8 per season, and a count that reaches every item week by week`, () => {
      for (const season of SEASONS) {
        const items = bySeason[season]
        expect(items.length, season).toBeGreaterThanOrEqual(8)
        expect(items.length % 7, season).not.toBe(0)
        expect(new Set(items).size).toBe(items.length)
      }
    })
    it(`${name}: our own short lines, with no quoted Scripture or ICEL text`, () => {
      for (const item of Object.values(bySeason).flat()) {
        expect(item.length).toBeLessThan(220)
        expect(item).not.toMatch(/[“”"]/)
        expect(item).not.toMatch(
          /and with your spirit|consubstantial|through my most grievous fault/i,
        )
      }
    })
  }

  it('steps through every item over consecutive Sundays', () => {
    const first = new Date(2027, 5, 6) // a Sunday in Ordinary Time
    const seen = new Set(
      Array.from({ length: 8 }, (_, i) => childQuestionFor(addDays(first, 7 * i), 'Ordinary Time')),
    )
    expect(seen.size).toBe(8)
  })

  it('falls back to Ordinary Time for any other season', () => {
    const d = new Date(2027, 2, 28)
    expect(lists.children['Ordinary Time']).toContain(childQuestionFor(d, 'Triduum'))
    expect(lists.activities['Ordinary Time']).toContain(familyActivityFor(d, 'Triduum'))
    expect(lists.activities.Lent).toContain(familyActivityFor(d, 'Lent'))
  })

  it('builds the path', () => {
    expect(sundayPath('2026-12-20')).toBe('/sunday/2026/12/20')
  })
})
