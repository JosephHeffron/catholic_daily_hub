import { afterEach, describe, expect, it, vi } from 'vitest'

const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock('next/cache', () => ({ revalidatePath }))
vi.mock('@/lib/today', () => ({ getTodayBundle: async () => ({ bundle: {}, failed: [] }) }))

import { GET } from '@/app/api/cron/prewarm/route'

describe('the daily prewarm', () => {
  afterEach(() => {
    vi.useRealTimers()
    revalidatePath.mockClear()
  })
  const isMonth = (p: string) => /^\/calendar\/\d{4}\/\d{2}$/.test(p)
  const run = async (now: string) => {
    vi.useFakeTimers({ now: new Date(now) })
    expect((await GET(new Request('http://x/api/cron/prewarm'))).status).toBe(200)
    return revalidatePath.mock.calls.map(([p]) => p)
  }

  it('refreshes the pages that show today, the month page included', async () => {
    const paths = await run('2026-12-23T05:10:00Z')
    expect(paths.slice(0, 2)).toEqual(['/', '/quiz'])
    expect(paths.filter(isMonth)).toEqual(['/calendar/2026/12'])
  })

  it('refreshes the day pages whose Hours links change overnight', async () => {
    const days = (await run('2026-12-28T05:10:00Z')).filter((p) =>
      /^\/calendar\/.+\/.+\/.+/.test(p),
    )
    // Yesterday has just left the week Universalis serves; the last day has just joined it.
    expect(days).toEqual([
      '/calendar/2026/12/27',
      '/calendar/2026/12/28',
      '/calendar/2026/12/29',
      '/calendar/2026/12/30',
      '/calendar/2026/12/31',
      '/calendar/2027/01/01',
      '/calendar/2027/01/02',
      '/calendar/2027/01/03',
    ])
  })

  it('on the 1st, also refreshes last month, which still marked its last day as today', async () => {
    expect((await run('2027-01-01T05:10:00Z')).filter(isMonth)).toEqual([
      '/calendar/2027/01',
      '/calendar/2026/12',
    ])
  })
})
