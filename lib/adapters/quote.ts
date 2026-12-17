import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { toISODate } from '@/lib/utils/date'
import { pickForDate } from '@/lib/utils/daily'
import quotes from '@/data/quotes.json'
import type { TodayBundle } from '@/lib/types'

const TTL = 86_400

type Quote = TodayBundle['quote']

/** Quote of the day, rotating through `data/quotes.json`. */
export async function getByDate(date: Date): Promise<Quote> {
  const key = `quote:${toISODate(date)}`
  const cached = await cacheGet<Quote>(key)
  if (cached) return cached

  const picked: Quote = pickForDate(quotes as Quote[], date)
  await cacheSet(key, picked, TTL)
  return picked
}
