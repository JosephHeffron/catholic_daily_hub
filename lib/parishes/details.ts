import { features } from '@/lib/config/features'
import type { NewsItem } from '@/lib/types'
import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { parseFeed } from '@/lib/utils/rss'
import { applyConfirmed } from './confirmed'
import { getParish, isParishId } from './directory'
import { extractSchedule, extractionAvailable, takeBudget, type Page } from './extract'
import { safeFetch, type Getter } from './fetchSite'
import { MAX_TEXT, findBulletinLink, findFeedLink, findScheduleLinks, htmlToText } from './html'
import { withOurTimes } from './ourTimes'
import { allowedByRobots } from './robots'
import { ruleExtract } from './ruleExtract'
import type { Parish, ParishDetails, ParishStatus } from './types'

// One parish's page: its OSM record, then its website (schedule pages, bulletin link, RSS
// headlines), then the times: ours when we have read them by hand (ourTimes.ts), else an automatic
// reading. Never throws for a site problem; the visitor always gets at least the parish's name,
// address and website link.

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

  // Schedule pages first, then the home page (many parishes put times in the footer).
  const pages: Page[] = []
  for (const link of findScheduleLinks(home.html, home.url)) {
    const page = await fetchPage(link, get)
    if (page) pages.push({ url: page.url, text: htmlToText(page.html) })
  }
  pages.push({ url: home.url, text: htmlToText(home.html) })
  let budget = MAX_TEXT
  const trimmed = pages
    .map((p) => {
      const text = p.text.slice(0, Math.max(0, budget))
      budget -= text.length
      return { ...p, text }
    })
    .filter((p) => p.text.length > 0)
  const sources = trimmed.map((p) => p.url)

  // Without Claude (no key, switched off, hourly cap reached, or it couldn't read the
  // pages) fall back to plain pattern matching before giving up.
  const byRules = (otherwise: ParishStatus): ParishDetails => {
    const schedule = ruleExtract(trimmed)
    return schedule
      ? result(parish, 'ok', { ...base, schedule, sources, method: 'rules' })
      : result(parish, otherwise, otherwise === 'unreadable' ? { ...base, sources } : base)
  }

  if (!features.sources.parishSchedules || !extractionAvailable()) return byRules('disabled')
  if (!(await takeBudget())) return byRules('busy')
  const extracted = await extractSchedule(parish.name, trimmed)
  if ('error' in extracted) return byRules('unreadable')
  return result(parish, 'ok', { ...base, schedule: extracted.schedule, sources, method: 'ai' })
}

function ttl(status: ParishStatus): number {
  if (status === 'ok' || status === 'no-website') return OK_TTL
  if (status === 'busy') return BUSY_TTL
  return RETRY_TTL
}

/** True when our list has since corrected the website, so cached times and news aren't the parish's. */
export function hasOldWebsite({ parish }: ParishDetails): boolean {
  return applyConfirmed(parish).website !== parish.website
}

/**
 * Details for an OSM id like "node-123": null for an id that is not a Catholic church in
 * OpenStreetMap. Throws only when OpenStreetMap itself can't be reached. The times we read by hand
 * go in last, not into the cache, so a correction to them shows at once.
 */
export async function getParishDetails(id: string): Promise<ParishDetails | null> {
  const details = await readDetails(id)
  return details && withOurTimes(details)
}

async function readDetails(id: string): Promise<ParishDetails | null> {
  if (!isParishId(id)) return null
  const key = `parish:details:${id}`
  const cached = await cacheGet<ParishDetails>(key)
  if (cached && !hasOldWebsite(cached)) return cached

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
