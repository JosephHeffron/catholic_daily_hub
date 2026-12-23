import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The in-memory cache on its own: no Redis, and a fresh module (so an empty cache) each time.
describe('the in-memory cache', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    for (const name of [
      'UPSTASH_REDIS_REST_URL',
      'UPSTASH_REDIS_REST_TOKEN',
      'KV_REST_API_URL',
      'KV_REST_API_TOKEN',
    ])
      vi.stubEnv(name, '')
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  async function full() {
    const cache = await import('@/lib/utils/cache')
    await cache.cacheSet('kept', 'yes', 3600)
    for (let i = 1; i < cache.MAX_MEMORY_KEYS; i++) await cache.cacheSet(`old:${i}`, i, 60)
    expect(cache.memorySize()).toBe(cache.MAX_MEMORY_KEYS)
    vi.advanceTimersByTime(61_000)
    return cache
  }

  it('drops expired entries when a new key arrives and it is full', async () => {
    const cache = await full()
    await cache.cacheSet('new', 1, 60)
    expect(cache.memorySize()).toBe(2)
    expect(await cache.cacheGet('kept')).toBe('yes')
    expect(await cache.cacheGet('new')).toBe(1)
  })

  it('does the same for counters', async () => {
    const cache = await full()
    expect(await cache.cacheIncr('hits', 60)).toBe(1)
    expect(cache.memorySize()).toBe(2)
    expect(await cache.cacheIncr('hits', 60)).toBe(2)
  })
})
