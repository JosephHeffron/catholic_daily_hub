import type { Redis } from '@upstash/redis'

// Lazy optional Redis import to avoid breaking runtime when module/env is unavailable.
// undefined = not yet checked, null = not configured or failed to load.
let redis: Redis | null | undefined

async function ensureRedis() {
  if (redis !== undefined) return
  // Vercel's Upstash integration names them KV_REST_API_*; Upstash's own docs, UPSTASH_REDIS_REST_*.
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN
  if (!url || !token) {
    redis = null
    return
  }
  try {
    const { Redis } = await import('@upstash/redis')
    redis = new Redis({ url, token })
  } catch {
    redis = null
  }
}

/** The Redis client, or null when none is configured. For lib/store.ts, which keeps accounts in it. */
export async function getRedis(): Promise<Redis | null> {
  await ensureRedis()
  return redis ?? null
}

const memory = new Map<string, { value: unknown; exp: number }>()

/** Past this many keys in memory, a new key first sweeps out every expired entry. */
export const MAX_MEMORY_KEYS = 5_000

function memorySet(key: string, value: unknown, exp: number) {
  if (memory.size >= MAX_MEMORY_KEYS && !memory.has(key)) {
    const now = Date.now()
    for (const [k, rec] of memory) if (rec.exp <= now) memory.delete(k)
  }
  memory.set(key, { value, exp })
}

/** How many entries memory holds, expired ones included. For tests. */
export const memorySize = () => memory.size

export async function cacheGet<T>(key: string): Promise<T | null> {
  const now = Date.now()
  const inMem = memory.get(key)
  if (inMem && inMem.exp > now) return inMem.value as T
  await ensureRedis()
  if (redis) {
    try {
      const v = await redis.get<T>(key)
      if (v) return v
    } catch {}
  }
  return null
}

export async function cacheSet<T>(key: string, value: T, ttlSeconds: number) {
  const exp = Date.now() + ttlSeconds * 1000
  memorySet(key, value, exp)
  await ensureRedis()
  if (redis) {
    try {
      await redis.set(key, value, { ex: ttlSeconds })
    } catch {}
  }
}

export async function cacheDelete(key: string) {
  memory.delete(key)
  await ensureRedis()
  if (redis) {
    try {
      await redis.del(key)
    } catch {}
  }
}

/**
 * Adds one to a counter and returns the new count; the counter expires `ttlSeconds` after its
 * first hit. In Redis, INCR and EXPIRE NX go in one transaction, so a counted key always has an
 * expiry (NX keeps the first hit's). Without Redis, or if Redis fails (logged), an in-memory
 * count read and written in one step, so calls that arrive together can't all see the same value.
 */
export async function cacheIncr(key: string, ttlSeconds: number): Promise<number> {
  await ensureRedis()
  if (redis) {
    try {
      const [n] = await redis
        .multi()
        .incr(key)
        .expire(key, ttlSeconds, 'NX')
        .exec<[number, 0 | 1]>()
      return n
    } catch (err) {
      // Never the key, which can identify a visitor. Upstash ends some errors with the command.
      const reason = (err instanceof Error ? err.message : String(err))
        .split(', command was:')[0]
        .replaceAll(key, '[key]')
      console.warn(`[cache] a counter fell back to memory: ${reason}`)
    }
  }
  const now = Date.now()
  const rec = memory.get(key)
  const live = rec && rec.exp > now && typeof rec.value === 'number'
  const n = live ? (rec.value as number) + 1 : 1
  memorySet(key, n, live ? rec.exp : now + ttlSeconds * 1000)
  return n
}
