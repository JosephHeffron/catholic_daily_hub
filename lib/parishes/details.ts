import { features } from '@/lib/config/features'
import type { NewsItem } from '@/lib/types'
import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { parseFeed } from '@/lib/utils/rss'
import { getParish, isParishId } from './directory'
import { extractSchedule, extractionAvailable, takeBudget, type Page } from './extract'
import { safeFetch, type Getter } from './fetchSite'
import { MAX_TEXT, findBulletinLink, findFeedLink, findScheduleLinks, htmlToText } from './html'
import { allowedByRobots } from './robots'
import type { Parish, ParishDetails, ParishStatus } from './types'

// One parish's page: its OSM record, then its website (schedule pages, bulletin link, RSS
// headlines), then Claude's reading of the times. Never throws for a site problem; the
// visitor always gets at least the parish's name, address and website link.

const OK_TTL = 7 * 24 * 3600
const RETRY_TTL = 24 * 3600
const BUSY_TTL = 15 * 60

const inflight = new Map<string, Promise<ParishDetails | null>>()

async function fetchPage(url: string, get?: Getter): Promise<{ url: string; html: string } | null> {
  if (!(await allowedByRobots(url, get))) return null
  try {
    const page = await safeFetch(url, { get })
    return page ? { url: page.url, html: page.body } : null
  } catch {
    return null
  }
}

async function readNews(
  feedUrl: string | undefined,
  name: string,
  get?: Getter,
): Promise<NewsItem[]> {
  if (!feedUrl || !(await allowedByRobots(feedUrl, get))) return []
  try {
    const feed = await safeFetch(feedUrl, {
      accept: 'application/rss+xml, application/xml, text/xml',
      types: ['application/rss+xml', 'application/xml', 'text/xml'],
      get,
    })
    return feed ? parseFeed(feed.body, name, feed.url).slice(0, 5) : []
  } catch {
    return []
  }
}

function result(
  parish: Parish,
  status: ParishStatus,
  extra: Partial<ParishDetails> = {},
): ParishDetails {
  return { parish, status, sources: [], news: [], checkedAt: new Date().toISOString(), ...extra }
}

/** Reads the parish's website. Exported for tests, which pass a fake `get`. */
export async function readParishSite(parish: Parish, get?: Getter): Promise<ParishDetails> {
  if (!parish.website) return result(parish, 'no-website')
  const home = await fetchPage(parish.website, get)
  if (!home) return result(parish, 'unreachable')

  const bulletinUrl = findBulletinLink(home.html, home.url)
  const news = await readNews(findFeedLink(home.html, home.url), parish.name, get)
  const base = { bulletinUrl, news }

  if (!features.sources.parishSchedules || !extractionAvailable())
    return result(parish, 'disabled', base)

  // Schedule pages first, then the home page (many parishes put times in the footer).
  const pages: Page[] = []
  for (const link of findScheduleLinks(home.html, home.url)) {
    const page = await fetchPage(link, get)
    if (page) pages.push({ url: page.url, text: htmlToText(page.html) })
  }
  pages.push({ url: home.url, text: htmlToText(home.html) })
  let budget = MAX_TEXT
  const trimmed = pages
    .map(p => {
      const text = p.text.slice(0, Math.max(0, budget))
      budget -= text.length
      return { ...p, text }
    })
    .filter(p => p.text.length > 0)

  if (!(await takeBudget())) return result(parish, 'busy', base)
  const extracted = await extractSchedule(parish.name, trimmed)
  if ('error' in extracted)
    return result(parish, 'unreadable', { ...base, sources: trimmed.map(p => p.url) })
  return result(parish, 'ok', {
    ...base,
    schedule: extracted.schedule,
    sources: trimmed.map(p => p.url),
  })
}

function ttl(status: ParishStatus): number {
  if (status === 'ok' || status === 'no-website') return OK_TTL
  if (status === 'busy' || status === 'disabled') return BUSY_TTL
  return RETRY_TTL
}

/**
 * Details for an OSM id like "node-123": null for an id that is not a Catholic church in
 * OpenStreetMap. Throws only when OpenStreetMap itself can't be reached.
 */
export async function getParishDetails(id: string): Promise<ParishDetails | null> {
  if (!isParishId(id)) return null
  const key = `parish:details:${id}`
  const cached = await cacheGet<ParishDetails>(key)
  if (cached) return cached

  const running = inflight.get(id)
  if (running) return running
  const job = (async () => {
    const parish = await getParish(id)
    if (!parish) return null
    const details = await readParishSite(parish)
    await cacheSet(key, details, ttl(details.status))
    return details
  })()
  inflight.set(id, job)
  try {
    return await job
  } finally {
    inflight.delete(id)
  }
}
