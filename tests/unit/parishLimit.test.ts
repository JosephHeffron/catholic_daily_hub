import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  allowDetails,
  allowSearch,
  BACKUPS_PER_HOUR,
  clientIp,
  DETAILS_PER_HOUR,
  hourKey,
  SEARCHES_PER_HOUR,
  takeBackup,
} from '@/lib/parishes/limit'

const headers = (h: Record<string, string>) => new Headers(h)

describe('parish request limits', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('has the agreed limits', () => {
    expect(SEARCHES_PER_HOUR).toBe(20)
    expect(DETAILS_PER_HOUR).toBe(60)
    expect(BACKUPS_PER_HOUR).toBe(300)
  })

  it('takes the visitor address from x-real-ip, then the first x-forwarded-for entry', () => {
    expect(
      clientIp(headers({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.1' })),
    ).toBe('203.0.113.7')
    expect(clientIp(headers({ 'x-forwarded-for': ' 198.51.100.1 , 10.0.0.1' }))).toBe(
      '198.51.100.1',
    )
    expect(clientIp(headers({}))).toBe('unknown')
  })

  it('counts by the UTC hour', () => {
    expect(hourKey(new Date('2026-12-22T23:59:59Z'))).toBe('2026-12-22T23')
    expect(hourKey(new Date('2026-12-23T00:00:00Z'))).toBe('2026-12-23T00')
  })

  it('refuses the 21st search from one address in an hour, and not another address', async () => {
    for (let i = 0; i < SEARCHES_PER_HOUR; i++) expect(await allowSearch('192.0.2.1')).toBe(true)
    expect(await allowSearch('192.0.2.1')).toBe(false)
    expect(await allowSearch('192.0.2.2')).toBe(true)
  })

  it('refuses the 61st details lookup in an hour, and starts again the next hour', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-22T10:15:00Z'))
    for (let i = 0; i < DETAILS_PER_HOUR; i++) expect(await allowDetails('192.0.2.3')).toBe(true)
    expect(await allowDetails('192.0.2.3')).toBe(false)
    // Searches are counted apart from details.
    expect(await allowSearch('192.0.2.3')).toBe(true)
    vi.setSystemTime(new Date('2026-12-22T11:00:00Z'))
    expect(await allowDetails('192.0.2.3')).toBe(true)
  })

  it('holds the site-wide cap on backup searches', async () => {
    for (let i = 0; i < BACKUPS_PER_HOUR; i++) expect(await takeBackup()).toBe(true)
    expect(await takeBackup()).toBe(false)
  })
})
