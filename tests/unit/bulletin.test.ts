import { describe, expect, it } from 'vitest'
import { savedReadingsFor } from '@/lib/adapters/readings'
import { qrSvg } from '@/lib/bulletin/qr'
import { bulletinPath, bulletinWeek, massGospel, sundayOnOrAfter } from '@/lib/bulletin/week'
import { toISODate } from '@/lib/utils/date'

describe('sundayOnOrAfter', () => {
  it('keeps a Sunday and moves any other day to the next one', () => {
    expect(toISODate(sundayOnOrAfter(new Date(2026, 11, 20)))).toBe('2026-12-20')
    expect(toISODate(sundayOnOrAfter(new Date(2026, 11, 18)))).toBe('2026-12-20')
    expect(toISODate(sundayOnOrAfter(new Date(2026, 11, 21)))).toBe('2026-12-27')
    expect(toISODate(sundayOnOrAfter(new Date(2026, 11, 31)))).toBe('2027-01-03')
  })
  it('builds the path', () => {
    expect(bulletinPath(new Date(2027, 0, 3))).toBe('/bulletin/2027/01/03')
  })
})

describe('bulletinWeek', () => {
  it('lists Christmas week, with the holy day of obligation', () => {
    const { sunday, week } = bulletinWeek(new Date(2026, 11, 20))
    expect(sunday.liturgical.celebrations[0].title).toMatch(/4th Sunday of Advent/)
    expect(week.map((d) => d.date)).toEqual([
      '2026-12-21',
      '2026-12-23',
      '2026-12-25',
      '2026-12-26',
    ])
    expect(week.find((d) => d.date === '2026-12-25')?.holyDay).toBeTruthy()
  })
  it('lists Holy Week, with Good Friday’s fast', () => {
    const { sunday, week } = bulletinWeek(new Date(2027, 2, 21))
    expect(sunday.liturgical.celebrations[0].title).toMatch(/Palm Sunday/)
    expect(week.map((d) => d.date)).toEqual(['2027-03-25', '2027-03-26', '2027-03-27'])
    expect(week.find((d) => d.date === '2027-03-26')?.fasting?.fast).toBe(true)
  })
  it('crosses a month', () => {
    const { week } = bulletinWeek(new Date(2026, 10, 29))
    expect(week[0].date).toBe('2026-11-30')
    expect(week.at(-1)!.date.startsWith('2026-12')).toBe(true)
  })
})

describe('massGospel', () => {
  it('takes the Mass Gospel on Palm Sunday, not the procession’s', () => {
    const refs = savedReadingsFor('2027-03-21')!.refs
    const gospels = refs.filter((r) => r.kind === 'gospel')
    expect(gospels.length).toBeGreaterThan(1)
    expect(massGospel(refs)).toBe(gospels.filter((r) => !r.alternative).at(-1))
  })
})

describe('qrSvg', () => {
  it('is an SVG, black on white', async () => {
    const svg = await qrSvg('https://catholicdailyhub.vercel.app/calendar/2026/12/20')
    expect(svg).toMatch(/^<svg[\s\S]*<\/svg>\s*$/)
    expect(svg).toContain('#000000')
    expect(svg).not.toMatch(/<script/i)
  })
})
