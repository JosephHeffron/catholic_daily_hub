import { afterEach, describe, expect, it, vi } from 'vitest'

const set = vi.fn(async () => 'OK')
// A key's value and whether it has an expiry, as the fake Redis holds them.
const store = new Map<string, { value: number; ttl: boolean }>()
let failExpire = false
const incr = vi.fn(async (key: string) => {
  const cur = store.get(key) ?? { value: 0, ttl: false }
  store.set(key, { ...cur, value: cur.value + 1 })
  return cur.value + 1
})
const expire = vi.fn(async (key: string) => {
  if (failExpire) throw new Error('expire failed')
  store.set(key, { ...(store.get(key) ?? { value: 0 }), ttl: true })
  return 1
})
const exec = vi.fn()
// MULTI/EXEC, all or nothing like Redis: if a queued command fails, none is applied.
const multi = vi.fn(() => {
  const ops: [string, unknown[]][] = []
  const tx = {
    incr: (...a: unknown[]) => (ops.push(['incr', a]), tx),
    expire: (...a: unknown[]) => (ops.push(['expire', a]), tx),
    exec: async () => {
      exec(ops)
      if (failExpire && ops.some(([op]) => op === 'expire')) throw new Error('expire failed')
      const out: number[] = []
      for (const [op, a] of ops) {
        const key = a[0] as string
        const cur = store.get(key) ?? { value: 0, ttl: false }
        if (op === 'incr') {
          store.set(key, { ...cur, value: cur.value + 1 })
          out.push(cur.value + 1)
        }
        if (op === 'expire') {
          const set = a[2] === 'NX' ? !cur.ttl : true
          store.set(key, { ...cur, ttl: cur.ttl || set })
          out.push(set ? 1 : 0)
        }
      }
      return out
    },
  }
  return tx
})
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
    multi = multi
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
    multi.mockClear()
    exec.mockClear()
    store.clear()
    failExpire = false
    vi.restoreAllMocks()
  })

  it('counts in Redis with INCR and EXPIRE NX sent together in one transaction', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://r.example.test')
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'secret')
    const { cacheIncr } = await import('@/lib/utils/cache')
    expect(await cacheIncr('n', 3600)).toBe(1)
    expect(await cacheIncr('n', 3600)).toBe(2)
    expect(exec).toHaveBeenCalledTimes(2)
    expect(exec).toHaveBeenLastCalledWith([
      ['incr', ['n']],
      ['expire', ['n', 3600, 'NX']],
    ])
    // Never as two separate calls, which could leave a counted key with no expiry.
    expect(incr).not.toHaveBeenCalled()
    expect(expire).not.toHaveBeenCalled()
    expect(store.get('n')).toEqual({ value: 2, ttl: true })
  })

  it('never leaves a Redis key without an expiry, and says so when it falls back to memory', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://r.example.test')
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'secret')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    failExpire = true
    const { cacheIncr } = await import('@/lib/utils/cache')
    expect(await cacheIncr('f', 3600)).toBe(1)
    expect(await cacheIncr('f', 3600)).toBe(2)
    expect([...store.values()].filter((v) => !v.ttl)).toEqual([])
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^\[cache\]/))
  })

  it('keeps the key out of its warning, even when the error repeats it', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://r.example.test')
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'secret')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { cacheIncr } = await import('@/lib/utils/cache')
    const key = 'counter:192.0.2.7:hour'
    // Upstash's client adds the command it sent to some of its errors.
    for (const message of [`ERR limit, command was: [["incr","${key}"]]`, `ERR limit on ${key}`]) {
      exec.mockImplementationOnce(() => {
        throw new Error(message)
      })
      await cacheIncr(key, 60)
      const logged = String(warn.mock.lastCall)
      expect(logged).toContain('ERR limit')
      expect(logged).not.toContain('192.0.2.7')
    }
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
    expect(multi).not.toHaveBeenCalled()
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
