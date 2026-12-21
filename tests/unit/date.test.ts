import { describe, it, expect } from 'vitest'
import {
  MAX_YEAR,
  MIN_YEAR,
  inSiteRange,
  parseCalendarDate,
  parseISODate,
  parseSiteDate,
  todayInZone,
  toISODate,
  isValidTimeZone,
} from '@/lib/utils/date'

describe('todayInZone', () => {
  it('11 pm in New York is still the same New York day (UTC is already tomorrow)', () => {
    const now = new Date('2026-12-18T04:00:00Z') // 23:00 on Dec 17 in New York (EST)
    expect(toISODate(todayInZone('America/New_York', now))).toBe('2026-12-17')
    expect(toISODate(todayInZone('UTC', now))).toBe('2026-12-18')
  })

  it('rolls over at local midnight, including during daylight saving time', () => {
    expect(toISODate(todayInZone('America/New_York', new Date('2026-07-04T03:59:00Z')))).toBe(
      '2026-07-03',
    )
    expect(toISODate(todayInZone('America/New_York', new Date('2026-07-04T04:00:00Z')))).toBe(
      '2026-07-04',
    )
  })

  it('works for zones ahead of UTC', () => {
    expect(toISODate(todayInZone('Asia/Manila', new Date('2026-12-17T20:00:00Z')))).toBe(
      '2026-12-18',
    )
  })
})

describe('parseCalendarDate / parseISODate', () => {
  it('parses a real date as a local calendar day', () => {
    const d = parseISODate('2026-12-25')!
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 25])
    expect(toISODate(parseCalendarDate('2026', '3', '1')!)).toBe('2026-03-01')
  })

  it('rejects impossible or malformed dates', () => {
    expect(parseISODate('2026-02-30')).toBeNull()
    expect(parseISODate('2026-13-01')).toBeNull()
    expect(parseISODate('12/25/2026')).toBeNull()
    expect(parseISODate('2026-12-25T00:00:00Z')).toBeNull()
    expect(parseCalendarDate('26', '01', '01')).toBeNull()
    expect(parseCalendarDate('2026', 'x', '01')).toBeNull()
  })
})

describe('isValidTimeZone', () => {
  it('accepts IANA zones and rejects junk', () => {
    expect(isValidTimeZone('America/Chicago')).toBe(true)
    expect(isValidTimeZone('Not/AZone')).toBe(false)
  })
})

describe('parseSiteDate / inSiteRange', () => {
  it('accepts only the years the calendar supports, 1900 to 2199', () => {
    expect([MIN_YEAR, MAX_YEAR]).toEqual([1900, 2199])
    for (const ok of ['1900-01-01', '2199-12-31', '2026-12-21']) {
      expect(toISODate(parseSiteDate(ok)!), ok).toBe(ok)
      expect(inSiteRange(parseISODate(ok)!), ok).toBe(true)
    }
    for (const out of ['1899-12-31', '2200-01-01', '9999-01-01']) {
      expect(parseSiteDate(out), out).toBeNull()
      expect(inSiteRange(parseISODate(out)!), out).toBe(false)
    }
    expect(parseSiteDate('2026-02-30')).toBeNull()
  })
})
