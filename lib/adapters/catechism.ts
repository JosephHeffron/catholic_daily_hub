import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { toISODate } from '@/lib/utils/date'
import { pickForDate } from '@/lib/utils/daily'
import entries from '@/data/catechism.json'
import type { TodayBundle } from '@/lib/types'

const TTL = 86_400

type Catechism = TodayBundle['catechism']

/**
 * Catechism insight of the day, rotating through `data/catechism.json`. Each entry
 * is our own one-line summary with the paragraph number, never the Catechism's
 * text (it is copyrighted); the card links to the Vatican's edition.
 */
export async function getByDate(date: Date): Promise<Catechism> {
  const key = `catechism:${toISODate(date)}`
  const cached = await cacheGet<Catechism>(key)
  if (cached) return cached

  const picked: Catechism = pickForDate(entries as Catechism[], date)
  await cacheSet(key, picked, TTL)
  return picked
}
