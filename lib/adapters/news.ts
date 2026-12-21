import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { fetchWithTimeout } from '@/lib/utils/http'
import { mergeNews, parseFeed } from '@/lib/utils/rss'
import type { NewsItem } from '@/lib/types'
import { features } from '@/lib/config/features'
import { newsFeeds } from '@/lib/config/sources'

const TTL = 3600 // headlines change through the day
const TTL_EMPTY = 600 // retry sooner when no feed answered
const KEY = 'news:latest'

async function readFeed(feed: (typeof newsFeeds)[number]): Promise<NewsItem[]> {
  const res = await fetchWithTimeout(feed.url, {
    timeoutMs: 5000,
    accept: 'application/rss+xml, application/xml, text/xml',
    revalidate: TTL,
  })
  if (!res.ok) throw new Error(`${feed.name}: HTTP ${res.status}`)
  return parseFeed(await res.text(), feed.name, feed.url)
}

/** Latest Catholic headlines from all feeds. One dead feed never empties the card. */
export async function getLatest(): Promise<NewsItem[]> {
  const cached = await cacheGet<NewsItem[]>(KEY)
  if (cached) return cached
  if (!features.sources.news) return []

  const results = await Promise.allSettled(newsFeeds.map(readFeed))
  const lists: NewsItem[][] = []
  for (const r of results) {
    if (r.status === 'fulfilled') lists.push(r.value)
    else console.warn(`[news] ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`)
  }
  const news = mergeNews(lists)

  await cacheSet(KEY, news, news.length ? TTL : TTL_EMPTY)
  return news
}
