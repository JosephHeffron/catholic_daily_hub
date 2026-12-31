import { getRedis } from '@/lib/utils/cache'

// Data that must be kept (accounts and what members send in), as opposed to lib/utils/cache.ts,
// whose entries may vanish. SERVER ONLY. It uses the same free Redis database, but never falls
// back to memory in production: a sign-up that only looked saved would be worse than an error.
// Without Redis, development and the unit tests keep it in memory.
//
// Every key starts with the Vercel environment, so a preview never touches the live site's
// accounts. Never log a key or a value.

export class StoreUnavailable extends Error {
  constructor() {
    super('the store is unavailable')
  }
}

type Rec = { value: string; exp: number }
type Memory = { values: Map<string, Rec>; sets: Map<string, Map<string, number>> }

// On globalThis, since the dev server loads this module once per route.
const holder = globalThis as { __keptStore?: Memory }
const memory = (): Memory => (holder.__keptStore ??= { values: new Map(), sets: new Map() })

/** Empties the in-memory store. For tests. */
export function clearMemoryStore() {
  holder.__keptStore = undefined
}

const full = (key: string) => `kept:${process.env.VERCEL_ENV || 'local'}:${key}`

function live(key: string): Rec | undefined {
  const rec = memory().values.get(key)
  if (rec && rec.exp <= Date.now()) memory().values.delete(key)
  return memory().values.get(key)
}

type Client = NonNullable<Awaited<ReturnType<typeof getRedis>>>

async function run<T>(onRedis: (redis: Client) => Promise<T>, inMemory: () => T): Promise<T> {
  const redis = await getRedis()
  if (!redis) {
    if (process.env.NODE_ENV === 'production') throw new StoreUnavailable()
    return inMemory()
  }
  try {
    return await onRedis(redis)
  } catch {
    // Upstash ends some errors with the whole command, so the reason isn't logged.
    console.warn('[store] a Redis command failed')
    throw new StoreUnavailable()
  }
}

export function storeGet<T>(key: string): Promise<T | null> {
  const k = full(key)
  return run(
    (r) => r.get<T>(k),
    () => {
      const rec = live(k)
      return rec ? (JSON.parse(rec.value) as T) : null
    },
  )
}

/** Several values at once, in order; null where there is none. */
export async function storeGetMany<T>(keys: string[]): Promise<(T | null)[]> {
  if (!keys.length) return []
  const ks = keys.map(full)
  return run(
    (r) => r.mget<(T | null)[]>(...ks),
    () =>
      ks.map((k) => {
        const rec = live(k)
        return rec ? (JSON.parse(rec.value) as T) : null
      }),
  )
}

/**
 * Saves a value for good, or for `ttl` seconds. False if nothing was saved: with `onlyNew`, the
 * key was taken; with `onlyExisting`, it was gone.
 */
export function storeSet(
  key: string,
  value: unknown,
  { ttl, onlyNew, onlyExisting }: { ttl?: number; onlyNew?: boolean; onlyExisting?: boolean } = {},
): Promise<boolean> {
  const k = full(key)
  return run(
    async (r) => {
      const options = {
        ...(ttl ? { ex: ttl } : {}),
        ...(onlyNew ? { nx: true } : onlyExisting ? { xx: true } : {}),
      }
      return (await r.set(k, value, options as { ex: number })) !== null
    },
    () => {
      if (live(k) ? onlyNew : onlyExisting) return false
      memory().values.set(k, {
        value: JSON.stringify(value),
        exp: ttl ? Date.now() + ttl * 1000 : Infinity,
      })
      return true
    },
  )
}

/** Deletes values and lists. */
export async function storeDelete(...keys: string[]): Promise<void> {
  if (!keys.length) return
  const ks = keys.map(full)
  await run(
    (r) => r.del(...ks),
    () => ks.filter((k) => memory().values.delete(k) || memory().sets.delete(k)).length,
  )
}

// Counts kept together under one key (Redis hashes), such as a day's visits (lib/analytics).

/** Adds one to each of these counts. The whole key is forgotten `ttl` seconds after its first. */
export async function countUp(key: string, fields: string[], ttl: number): Promise<void> {
  if (!fields.length) return
  const k = full(key)
  await run<unknown>(
    async (r) => {
      const pipeline = r.pipeline()
      for (const field of fields) pipeline.hincrby(k, field, 1)
      const now = await pipeline.exec<number[]>()
      // Only a count's first time can be the key's, so the rest cost one command each.
      if (now.includes(1)) await r.expire(k, ttl, 'NX')
    },
    () => {
      const counts = memory().sets.get(k) ?? new Map<string, number>()
      for (const field of fields) counts.set(field, (counts.get(field) ?? 0) + 1)
      memory().sets.set(k, counts)
    },
  )
}

/** The counts under each key, in order; none for a key that isn't there. */
export async function countsOf(keys: string[]): Promise<Record<string, number>[]> {
  if (!keys.length) return []
  const ks = keys.map(full)
  const found = await run<(Record<string, number> | null)[]>(
    (r) => {
      const pipeline = r.pipeline()
      for (const k of ks) pipeline.hgetall(k)
      return pipeline.exec()
    },
    () => ks.map((k) => Object.fromEntries(memory().sets.get(k) ?? [])),
  )
  return found.map((counts) => counts ?? {})
}

// Lists kept in order (Redis sorted sets): members are ids that start with a letter, since the
// client turns a member that looks like a number into one.

export async function listAdd(key: string, score: number, member: string): Promise<void> {
  const k = full(key)
  await run<unknown>(
    (r) => r.zadd(k, { score, member }),
    () => {
      const set = memory().sets.get(k) ?? new Map<string, number>()
      memory().sets.set(k, set.set(member, score))
    },
  )
}

export async function listRemove(key: string, member: string): Promise<void> {
  const k = full(key)
  await run<unknown>(
    (r) => r.zrem(k, member),
    () => memory().sets.get(k)?.delete(member),
  )
}

function listed(key: string, count: number, newestFirst: boolean): Promise<string[]> {
  const k = full(key)
  return run(
    (r) => r.zrange<string[]>(k, 0, count - 1, newestFirst ? { rev: true } : {}),
    () => {
      const members = [...(memory().sets.get(k) ?? [])]
        .sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))
        .map(([member]) => member)
      return (newestFirst ? members.reverse() : members).slice(0, count)
    },
  )
}

/** Up to `count` members, highest score (the newest) first. */
export const listNewest = (key: string, count: number) => listed(key, count, true)
/** Up to `count` members, lowest score (the oldest) first. */
export const listOldest = (key: string, count: number) => listed(key, count, false)

/** The scores of up to `count` members, highest first. */
export function listScores(key: string, count: number): Promise<number[]> {
  const k = full(key)
  return run(
    async (r) =>
      // Members and their scores, one after the other.
      (await r.zrange<(string | number)[]>(k, 0, count - 1, { rev: true, withScores: true }))
        .filter((_, i) => i % 2)
        .map(Number),
    () => [...(memory().sets.get(k)?.values() ?? [])].sort((a, b) => b - a).slice(0, count),
  )
}

export function listSize(key: string): Promise<number> {
  const k = full(key)
  return run(
    (r) => r.zcard(k),
    () => memory().sets.get(k)?.size ?? 0,
  )
}
