import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/config/site'

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl()
  return [
    { url: `${base}/`, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${base}/about`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/privacy`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.2 },
    { url: `${base}/terms`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.2 },
    { url: `${base}/parishes`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/widgets`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.5 },
  ]
}
