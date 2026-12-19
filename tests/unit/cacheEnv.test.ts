import { afterEach, describe, expect, it, vi } from 'vitest'

const set = vi.fn(async () => 'OK')
vi.mock('@upstash/redis', () => ({
  Redis: class {
    constructor(public opts: { url: string; token: string }) {
      made.push(opts)
    }
    set = set
    get = vi.fn(async () => null)
    del = vi.fn(async () => 1)
  },
}))
const made: { url: string; token: string }[] = []

describe('the shared cache', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
    made.length = 0
    set.mockClear()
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
    for (const name of ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN']) vi.stubEnv(name, '')
    const { cacheGet, cacheSet } = await import('@/lib/utils/cache')
    await cacheSet('k', 2, 60)
    expect(await cacheGet('k')).toBe(2)
    expect(made).toEqual([])
  })
})
