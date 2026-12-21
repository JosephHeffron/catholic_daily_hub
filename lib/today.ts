import { getByDate as getLiturgical } from '@/lib/adapters/liturgical'
import { getByDate as getReadings } from '@/lib/adapters/readings'
import { getByDate as getSaint } from '@/lib/adapters/saint'
import { getByDate as getHours } from '@/lib/adapters/hours'
import { getByDate as getHistory } from '@/lib/adapters/history'
import { getByDate as getQuote } from '@/lib/adapters/quote'
import { getByDate as getCatechism } from '@/lib/adapters/catechism'
import { getActive as getNovenas } from '@/lib/adapters/novenas'
import { getLatest as getNews } from '@/lib/adapters/news'
import { mysteriesForDate } from '@/lib/utils/rosary'
import { prayerForDate } from '@/lib/utils/prayers'
import { simpleLiturgicalDay } from '@/lib/utils/seasons'
import { usccbReadingsUrl } from '@/lib/utils/usccb'
import { sources } from '@/lib/config/sources'
import { toISODate } from '@/lib/utils/date'
import type { TodayBundle } from '@/lib/types'

export type BundleSection =
  | 'liturgical'
  | 'readings'
  | 'saint'
  | 'hours'
  | 'history'
  | 'quote'
  | 'catechism'
  | 'novenas'
  | 'news'

export type BundleResult = {
  bundle: TodayBundle
  /** Sections whose adapter threw and were replaced by a fallback. */
  failed: BundleSection[]
}

/**
 * Load every section of the daily page for `date`. This is the only place that
 * calls the adapters: pages, /api/today, /health and the cron prewarm all use it.
 * A section whose adapter throws gets a safe fallback, so one bad source never
 * takes the page down.
 */
export async function getTodayBundle(date: Date): Promise<BundleResult> {
  const iso = toISODate(date)
  const failed: BundleSection[] = []

  async function section<T>(
    name: BundleSection,
    load: () => Promise<T>,
    fallback: () => T,
  ): Promise<T> {
    try {
      return await load()
    } catch {
      failed.push(name)
      return fallback()
    }
  }

  const [liturgical, readings, saint, hours, history, quote, catechism, novenas, news] =
    await Promise.all([
      section(
        'liturgical',
        () => getLiturgical(date),
        () => ({ ...simpleLiturgicalDay(date), restricted: true }),
      ),
      section(
        'readings',
        () => getReadings(date),
        () => ({
          date: iso,
          refs: [],
          reflection: 'The readings could not be loaded right now. Please try again later.',
          link: usccbReadingsUrl(sources.readingsBase, date),
          canDisplayFullText: false,
          restricted: true,
        }),
      ),
      section(
        'saint',
        () => getSaint(date),
        () => [],
      ),
      section(
        'hours',
        () => getHours(date),
        () => ({ date: iso, hours: [], restricted: true }),
      ),
      section(
        'history',
        () => getHistory(date),
        () => [],
      ),
      section(
        'quote',
        () => getQuote(date),
        () => ({ text: 'Pray, hope, and don’t worry.', author: 'St. Padre Pio' }),
      ),
      section(
        'catechism',
        () => getCatechism(date),
        () => ({ paragraph: '', restricted: true }),
      ),
      section(
        'novenas',
        () => getNovenas(date),
        () => [],
      ),
      section(
        'news',
        () => getNews(),
        () => [],
      ),
    ])

  return {
    bundle: {
      liturgical,
      readings,
      saint,
      rosary: mysteriesForDate(date, liturgical.season),
      hours,
      history,
      quote,
      catechism,
      devotions: { novenas },
      prayer: prayerForDate(date, liturgical.season),
      news,
    },
    failed,
  }
}
