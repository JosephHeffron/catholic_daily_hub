import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { simpleLiturgicalDay } from '@/lib/utils/seasons'
import { liturgicalDayFromCalendar } from '@/lib/utils/calendar'
import { toISODate } from '@/lib/utils/date'
import type { LiturgicalDay } from '@/lib/types'
import { features } from '@/lib/config/features'

const TTL = 86400 // computed offline; the day's calendar never changes

export async function getByDate(date: Date): Promise<LiturgicalDay> {
  const key = `liturgical:${toISODate(date)}`
  const cached = await cacheGet<LiturgicalDay>(key)
  if (cached) return cached

  let data: LiturgicalDay
  try {
    data = features.sources.liturgical ? liturgicalDayFromCalendar(date) : simpleLiturgicalDay(date)
  } catch {
    data = { ...simpleLiturgicalDay(date), restricted: true }
  }

  await cacheSet(key, data, TTL)
  return data
}
