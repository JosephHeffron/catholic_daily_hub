import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { toISODate } from '@/lib/utils/date'
import { historyForDate } from '@/lib/utils/history'
import { features } from '@/lib/config/features'
import entries from '@/data/history.json'
import type { HistoryEvent } from '@/lib/types'

const TTL = 86_400

/** Church history on this day, from `data/history.json` (our own summaries). */
export async function getByDate(date: Date): Promise<HistoryEvent[]> {
  if (!features.sources.history) return []
  const key = `history:${toISODate(date)}`
  const cached = await cacheGet<HistoryEvent[]>(key)
  if (cached) return cached

  const events = historyForDate(date, entries as HistoryEvent[])
  await cacheSet(key, events, TTL)
  return events
}
