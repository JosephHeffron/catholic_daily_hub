// @vitest-environment node
import { spawn, type ChildProcess } from 'node:child_process'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

// The same behaviour is expected of the in-memory store (development) and of Redis (production),
// here the stand-in that CI's browser tests use, spoken to with the real Upstash client.
const PORT = 8179
let redis: ChildProcess
const realFetch = globalThis.fetch

beforeAll(async () => {
  redis = spawn(process.execPath, ['tests/e2e/redis.mjs', String(PORT)], { stdio: 'ignore' })
  for (let i = 0; i < 100; i++) {
    try {
      await realFetch(`http://127.0.0.1:${PORT}`)
      return
    } catch {
      await new Promise((done) => setTimeout(done, 50))
    }
  }
  throw new Error('the stand-in Redis did not start')
})
afterAll(() => void redis.kill())
afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
  vi.restoreAllMocks()
})

function env(url: string, more: Record<string, string> = {}) {
  vi.stubEnv('KV_REST_API_URL', '')
  vi.stubEnv('KV_REST_API_TOKEN', '')
  vi.stubEnv('UPSTASH_REDIS_REST_URL', url)
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', url ? 'test' : '')
  for (const [k, v] of Object.entries(more)) vi.stubEnv(k, v)
}

describe.each([
  ['in memory', ''],
  ['in Redis', `http://127.0.0.1:${PORT}`],
])('the kept store %s', (_name, url) => {
  const open = async () => {
    vi.stubGlobal('fetch', realFetch)
    env(url)
    const store = await import('@/lib/store')
    store.clearMemoryStore()
    return store
  }

  it('saves, reads, replaces and deletes values', async () => {
    const s = await open()
    expect(await s.storeGet('a')).toBeNull()
    expect(await s.storeSet('a', { n: 1, name: 'Agnès — ☩' })).toBe(true)
    expect(await s.storeGet('a')).toEqual({ n: 1, name: 'Agnès — ☩' })
    await s.storeSet('a', { n: 2 })
    await s.storeSet('id', 'u12ab')
    expect(await s.storeGetMany(['a', 'none', 'id'])).toEqual([{ n: 2 }, null, 'u12ab'])
    expect(await s.storeGetMany([])).toEqual([])
    await s.storeDelete('a', 'id')
    expect(await s.storeGetMany(['a', 'id'])).toEqual([null, null])
  })

  it('lets only the first take a key', async () => {
    const s = await open()
    expect(await s.storeSet('name', 'u1', { onlyNew: true })).toBe(true)
    expect(await s.storeSet('name', 'u2', { onlyNew: true })).toBe(false)
    expect(await s.storeGet('name')).toBe('u1')
    await s.storeDelete('name')
    expect(await s.storeSet('name', 'u2', { onlyNew: true })).toBe(true)
    await s.storeDelete('name')
  })

  it('can change a value without bringing back one that is gone', async () => {
    const s = await open()
    expect(await s.storeSet('kept', 1, { onlyExisting: true })).toBe(false)
    expect(await s.storeGet('kept')).toBeNull()
    await s.storeSet('kept', 1)
    expect(await s.storeSet('kept', 2, { onlyExisting: true })).toBe(true)
    expect(await s.storeGet('kept')).toBe(2)
    await s.storeDelete('kept')
  })

  it('forgets a value when its time is up', async () => {
    const s = await open()
    await s.storeSet('short', 1, { ttl: 1 })
    expect(await s.storeGet('short')).toBe(1)
    await new Promise((done) => setTimeout(done, 1100))
    expect(await s.storeGet('short')).toBeNull()
    expect(await s.storeSet('short', 2, { ttl: 1, onlyNew: true })).toBe(true)
  })

  it('keeps lists in order, newest first, each member once', async () => {
    const s = await open()
    expect(await s.listNewest('l', 10)).toEqual([])
    expect(await s.listSize('l')).toBe(0)
    for (const [score, id] of [
      [1, 'ua'],
      [3, 'uc'],
      [2, 'ub'],
      [4, 'ua'],
    ] as const)
      await s.listAdd('l', score, id)
    expect(await s.listNewest('l', 10)).toEqual(['ua', 'uc', 'ub'])
    expect(await s.listNewest('l', 2)).toEqual(['ua', 'uc'])
    expect(await s.listOldest('l', 2)).toEqual(['ub', 'uc'])
    expect(await s.listSize('l')).toBe(3)
    await s.listRemove('l', 'uc')
    await s.listRemove('l', 'nobody')
    expect(await s.listNewest('l', 10)).toEqual(['ua', 'ub'])
  })

  it('gives a list’s scores, highest first', async () => {
    const s = await open()
    expect(await s.listScores('scores', 5)).toEqual([])
    for (const [score, id] of [
      [1767200000000, 'ua'],
      [1767300000000, 'ub'],
      [5, 'uc'],
    ] as const)
      await s.listAdd('scores', score, id)
    expect(await s.listScores('scores', 5)).toEqual([1767300000000, 1767200000000, 5])
    expect(await s.listScores('scores', 1)).toEqual([1767300000000])
  })

  it('adds up counts kept under one key', async () => {
    const s = await open()
    expect(await s.countsOf([])).toEqual([])
    await s.countUp('day', [], 60)
    await s.countUp('day', ['page|quiz', 'visit|app|phone'], 60)
    await s.countUp('day', ['page|quiz'], 60)
    expect(await s.countsOf(['day', 'another'])).toEqual([
      { 'page|quiz': 2, 'visit|app|phone': 1 },
      {},
    ])
    await s.storeDelete('day')
    expect(await s.countsOf(['day'])).toEqual([{}])
  })

  it('deletes a list as it does a value', async () => {
    const s = await open()
    await s.listAdd('l', 1, 'ua')
    await s.storeSet('a', 1)
    await s.storeDelete('l', 'a', 'nothing')
    expect(await s.listNewest('l', 10)).toEqual([])
    expect(await s.storeGet('a')).toBeNull()
  })

  it('keeps a preview’s data apart from the live site’s', async () => {
    const s = await open()
    vi.stubEnv('VERCEL_ENV', 'production')
    await s.storeSet('who', 'live')
    await s.listAdd('users', 1, 'ulive')
    vi.stubEnv('VERCEL_ENV', 'preview')
    expect(await s.storeGet('who')).toBeNull()
    expect(await s.listNewest('users', 5)).toEqual([])
  })
})

it('forgets counts in Redis after their time', async () => {
  vi.stubGlobal('fetch', realFetch)
  env(`http://127.0.0.1:${PORT}`)
  const { countsOf, countUp } = await import('@/lib/store')
  await countUp('brief', ['a'], 1)
  await countUp('brief', ['a'], 1)
  expect(await countsOf(['brief'])).toEqual([{ a: 2 }])
  await new Promise((done) => setTimeout(done, 1100))
  expect(await countsOf(['brief'])).toEqual([{}])
})

describe('the kept store when Redis is missing or failing', () => {
  it('never pretends to save in production without Redis', async () => {
    env('', { NODE_ENV: 'production' })
    const { StoreUnavailable, storeGet, storeSet } = await import('@/lib/store')
    await expect(storeSet('a', 1)).rejects.toBeInstanceOf(StoreUnavailable)
    await expect(storeGet('a')).rejects.toBeInstanceOf(StoreUnavailable)
  })

  it('says a command failed without logging the key or the value', async () => {
    vi.stubGlobal('fetch', realFetch)
    env(`http://127.0.0.1:${PORT}`)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () => new Response('{"error":"ERR max requests limit exceeded"}', { status: 400 }),
      ),
    )
    const { StoreUnavailable, storeSet } = await import('@/lib/store')
    await expect(storeSet('user:secret-id', 'secret-value')).rejects.toBeInstanceOf(
      StoreUnavailable,
    )
    expect(warn).toHaveBeenCalledWith('[store] a Redis command failed')
    expect(JSON.stringify(warn.mock.calls)).not.toContain('secret')
  })
})
