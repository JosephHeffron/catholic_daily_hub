import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/today/route'
import * as today from '@/lib/today'

const get = (date: string) => GET(new Request(`http://x/api/today?date=${date}`))

describe('GET /api/today', () => {
  it('refuses dates outside the years the calendar supports', async () => {
    for (const date of ['9999-01-01', '1899-12-31', '2200-01-01']) {
      const res = await get(date)
      expect(res.status, date).toBe(400)
      expect((await res.json()).error).toMatch(/between 1900 and 2199/)
    }
  })

  it('still refuses a date that is not real', async () => {
    expect((await get('2026-02-30')).status).toBe(400)
  })

  describe('caching', () => {
    afterEach(() => vi.restoreAllMocks())
    const answer = (failed: string[]) =>
      vi
        .spyOn(today, 'getTodayBundle')
        .mockResolvedValue({ bundle: {}, failed } as unknown as Awaited<
          ReturnType<typeof today.getTodayBundle>
        >)

    it('lets the CDN keep a full answer for 15 minutes', async () => {
      answer([])
      const res = await get('2026-12-25')
      expect(res.status).toBe(200)
      expect(res.headers.get('cache-control')).toBe(
        'public, s-maxage=900, stale-while-revalidate=3600',
      )
    })

    it('never caches a degraded answer or an error', async () => {
      answer(['readings'])
      const degraded = await get('2026-12-25')
      expect(degraded.status).toBe(206)
      expect(degraded.headers.get('cache-control')).toBe('no-store')
      expect((await get('nope')).headers.get('cache-control')).toBe('no-store')
    })
  })
})
