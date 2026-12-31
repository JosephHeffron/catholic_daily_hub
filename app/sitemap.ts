import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/config/site'
import { todayInZone } from '@/lib/utils/date'
import { monthPath, shiftMonth } from '@/lib/utils/month'
import { ROSARY_SETS } from '@/lib/utils/rosary'
import { LATIN_TEXTS } from '@/lib/utils/latin'
import { STATES } from '@/lib/parishes/timesTable'
import { BOOKS } from '@/lib/bible/books'

// Rebuilt daily so the window of months moves.
export const revalidate = 86400

/** Month pages from a year back to a year ahead. */
function monthUrls(base: string): MetadataRoute.Sitemap {
  const now = todayInZone()
  const out: MetadataRoute.Sitemap = []
  for (let delta = -12; delta <= 12; delta++) {
    const m = shiftMonth(now.getFullYear(), now.getMonth() + 1, delta)
    if (m)
      out.push({
        url: `${base}${monthPath(m.year, m.month)}`,
        changeFrequency: 'yearly',
        priority: delta === 0 ? 0.6 : 0.4,
      })
  }
  return out
}

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl()
  return [
    { url: `${base}/`, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${base}/about`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/privacy`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.2 },
    { url: `${base}/terms`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.2 },
    {
      url: `${base}/parishes`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    { url: `${base}/parishes/times`, changeFrequency: 'monthly', priority: 0.6 },
    ...STATES.map(({ slug }) => ({
      url: `${base}/parishes/times/${slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    { url: `${base}/widgets`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.5 },
    { url: `${base}/confession`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${base}/saints`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/quiz`, changeFrequency: 'daily', priority: 0.7 },
    { url: `${base}/install`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${base}/embed`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${base}/plans`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/plans/advent`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/plans/lent`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/learn`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/questions`, changeFrequency: 'daily', priority: 0.4 },
    { url: `${base}/latin`, changeFrequency: 'monthly', priority: 0.5 },
    ...LATIN_TEXTS.map((t) => ({
      url: `${base}/latin/${t.slug}`,
      changeFrequency: 'yearly' as const,
      priority: 0.4,
    })),
    { url: `${base}/bible`, changeFrequency: 'yearly', priority: 0.6 },
    ...BOOKS.flatMap((b) => [
      { url: `${base}/bible/${b.slug}`, changeFrequency: 'yearly' as const, priority: 0.4 },
      ...Array.from({ length: b.chapters }, (_, i) => ({
        url: `${base}/bible/${b.slug}/${i + 1}`,
        changeFrequency: 'yearly' as const,
        priority: 0.3,
      })),
    ]),
    ...ROSARY_SETS.map((set) => ({
      url: `${base}/rosary/${set.toLowerCase()}`,
      changeFrequency: 'yearly' as const,
      priority: 0.5,
    })),
    ...monthUrls(base),
  ]
}
