import { describe, expect, it } from 'vitest'
import { MAX_KEYS, hit, pruneExpired, type RateRecord } from '@/proxy'

const cfg = { limit: 2, windowMs: 60_000 }
const T = 1_000_000

describe('the /api rate limiter', () => {
  it('allows the limit within a window, then refuses', () => {
    const store = new Map<string, RateRecord>()
    expect([
      hit(store, 'rl:a', T, cfg),
      hit(store, 'rl:a', T + 1, cfg),
      hit(store, 'rl:a', T + 2, cfg),
    ]).toEqual([true, true, false])
  })

  it('starts an expired entry again at one', () => {
    const store = new Map<string, RateRecord>()
    hit(store, 'rl:a', T, cfg)
    hit(store, 'rl:a', T, cfg)
    expect(hit(store, 'rl:a', T + cfg.windowMs + 1, cfg)).toBe(true)
    expect(store.get('rl:a')?.count).toBe(1)
  })

  it('sweeps expired entries once the map holds MAX_KEYS', () => {
    const store = new Map<string, RateRecord>()
    for (let i = 0; i < MAX_KEYS; i++) hit(store, `rl:${i}`, T, cfg)
    expect(store.size).toBe(MAX_KEYS)
    hit(store, 'rl:new', T + cfg.windowMs + 1, cfg)
    expect([...store.keys()]).toEqual(['rl:new'])
  })

  it('pruneExpired keeps entries whose window is still open', () => {
    const store = new Map<string, RateRecord>([
      ['rl:old', { count: 1, reset: T - 1 }],
      ['rl:live', { count: 1, reset: T + 1 }],
    ])
    pruneExpired(store, T)
    expect([...store.keys()]).toEqual(['rl:live'])
  })
})
