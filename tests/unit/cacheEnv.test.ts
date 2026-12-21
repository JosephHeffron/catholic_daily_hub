import { afterEach, describe, expect, it, vi } from 'vitest'

const set = vi.fn(async () => 'OK')
let counter = 0
const incr = vi.fn(async () => ++counter)
const expire = vi.fn(async () => 1)
vi.mock('@upstash/redis', () => ({
  Redis: class {
    constructor(public opts: { url: string; token: string }) {
      made.push(opts)
    }
    set = set
    get = vi.fn(async () => null)
    del = vi.fn(async () => 1)
    incr = incr
    expire = expire
  },
}))
const made: { url: string; token: string }[] = []

describe('the shared cache', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
    made.length = 0
    set.mockClear()
    incr.mockClear()
    expire.mockClear()
    counter = 0
  })

  it('counts with INCR in Redis and sets the expiry on the first hit only', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://r.example.test')
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'secret')
    const { cacheIncr } = await import('@/lib/utils/cache')
    expect(await cacheIncr('n', 3600)).toBe(1)
    expect(await cacheIncr('n', 3600)).toBe(2)
    expect(incr).toHaveBeenCalledTimes(2)
    expect(expire).toHaveBeenCalledTimes(1)
    expect(expire).toHaveBeenCalledWith('n', 3600)
  })

  it('counts in memory without Redis', async () => {
    for (const name of [
      'UPSTASH_REDIS_REST_URL',
      'UPSTASH_REDIS_REST_TOKEN',
      'KV_REST_API_URL',
      'KV_REST_API_TOKEN',
    ])
      vi.stubEnv(name, '')
    const { cacheIncr } = await import('@/lib/utils/cache')
    const got = await Promise.all([1, 2, 3].map(() => cacheIncr('m', 60)))
    expect(got.sort()).toEqual([1, 2, 3])
    expect(incr).not.toHaveBeenCalled()
  })

  it("uses Redis under the names Vercel's Upstash integration sets", async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '')
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '')
    vi.stubEnv('KV_REST_API_URL', 'https://kv.example.test')
    vi.stubEnv('KV_REST_API_TOKEN', 'secret')
    const { cacheSet } = await import('@/lib/utils/cache')
    await cacheSet('k', 1, 60)
    expect(made).toEqual([{ url: 'https://kv.example.test', token: 'secret' }])
    expect(set).toHaveBeenCalledWith('k', 1, { ex: 60 })
  })

  it('stays in memory without either pair', async () => {
    for (const name of [
      'UPSTASH_REDIS_REST_URL',
      'UPSTASH_REDIS_REST_TOKEN',
      'KV_REST_API_URL',
      'KV_REST_API_TOKEN',
    ])
      vi.stubEnv(name, '')
    const { cacheGet, cacheSet } = await import('@/lib/utils/cache')
    await cacheSet('k', 2, 60)
    expect(await cacheGet('k')).toBe(2)
    expect(made).toEqual([])
  })
})
