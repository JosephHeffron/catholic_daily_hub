import { XMLParser } from 'fast-xml-parser'
import type { NewsItem } from '../types'

// Keeps only headline, link and date from an RSS 2.0 feed. Summaries and article
// bodies are copyrighted and are never read into the result.

const parser = new XMLParser({
  ignoreAttributes: true,
  processEntities: true,
  htmlEntities: true,
  // Headlines like "1917" must stay strings.
  parseTagValue: false,
  isArray: (name) => name === 'item',
})

function str(v: unknown): string {
  if (typeof v === 'string') return v
  if (typeof v === 'number') return String(v)
  if (v && typeof v === 'object' && '#text' in v) return str((v as { '#text': unknown })['#text'])
  return ''
}

const clean = (s: string) =>
  s
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** Accept only https links on the feed's own site (or its subdomains): no javascript:, no redirectors. */
function safeLink(raw: string, feedUrl: string): string | null {
  try {
    const url = new URL(raw.trim())
    const site = new URL(feedUrl).hostname.replace(/^www\./, '')
    if (url.protocol !== 'https:') return null
    if (url.hostname !== site && !url.hostname.endsWith(`.${site}`)) return null
    return url.toString()
  } catch {
    return null
  }
}

export function parseFeed(xml: string, source: string, feedUrl: string): NewsItem[] {
  const doc = parser.parse(xml) as { rss?: { channel?: { item?: Record<string, unknown>[] } } }
  const items = doc.rss?.channel?.item
  if (!Array.isArray(items)) throw new Error(`${source}: not an RSS feed`)

  const out: NewsItem[] = []
  for (const item of items) {
    const title = clean(str(item.title))
    const link = safeLink(str(item.link), feedUrl)
    if (!title || !link) continue
    const date = new Date(str(item.pubDate))
    out.push({
      title,
      link,
      source,
      published: Number.isNaN(date.getTime()) ? undefined : date.toISOString(),
    })
  }
  return out
}

const key = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/** Newest first, one entry per story (sister outlets often carry the same headline), at most `limit`. */
export function mergeNews(lists: NewsItem[][], limit = 8): NewsItem[] {
  const all = lists.flat().sort((a, b) => (b.published ?? '').localeCompare(a.published ?? ''))
  const seen = new Set<string>()
  const out: NewsItem[] = []
  for (const item of all) {
    const k = key(item.title)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(item)
    if (out.length === limit) break
  }
  return out
}
