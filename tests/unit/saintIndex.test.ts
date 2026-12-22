import { describe, expect, it } from 'vitest'
import { saintIndex } from '@/lib/utils/saintIndex'
import { searchKey } from '@/lib/utils/searchKey'

describe('saintIndex', () => {
  const index = saintIndex(2026)

  it('lists the year’s solemnities, feasts and memorials with links to their days', () => {
    const find = (date: string) => index.filter((e) => e.date === date)
    expect(find('2026-03-19')[0]).toMatchObject({ rank: 'solemnity', href: '/calendar/2026/03/19' })
    expect(find('2026-03-19')[0].name).toMatch(/Joseph/)
    expect(find('2026-11-01')[0].name).toBe('All Saints')
    expect(find('2026-12-08')[0]).toMatchObject({
      name: 'Immaculate Conception',
      href: '/calendar/2026/12/08',
    })
    expect(find('2026-01-05')[0]).toMatchObject({ short: 'Saint John Neumann', rank: 'memorial' })
  })

  it('leaves out Sundays and weekdays', () => {
    expect(
      index.every((e) =>
        ['solemnity', 'feast', 'memorial', 'optional memorial', 'commemoration'].includes(e.rank),
      ),
    ).toBe(true)
    expect(
      index.find((e) => e.date === '2026-07-14' && /Weekday|Tuesday/.test(e.name)),
    ).toBeUndefined()
  })

  it('lists each choice of a day with several optional memorials', () => {
    const counts = new Map<string, number>()
    for (const e of index) counts.set(e.date, (counts.get(e.date) ?? 0) + 1)
    expect([...counts.values()].some((n) => n > 1)).toBe(true)
  })

  it('is in date order and has a plausible number of days', () => {
    expect(index.map((e) => e.date)).toEqual([...index.map((e) => e.date)].sort())
    expect(index.length).toBeGreaterThan(150)
    expect(index.length).toBeLessThan(300)
  })
})

describe('searchKey', () => {
  it('ignores case and accents', () => {
    expect(searchKey('Saint André Bessette')).toBe('saint andre bessette')
    expect(searchKey('JOSÉ')).toBe('jose')
  })
})
