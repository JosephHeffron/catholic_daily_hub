import { afterEach, describe, it, expect, vi } from 'vitest'
import { buildFeed, calendarPath, escapeXml, feedItem, FEED_DAYS } from '@/lib/utils/feed'
import { DEFAULT_SITE_URL, siteUrl } from '@/lib/config/site'
import { liturgicalDayOffline } from '@/lib/utils/liturgicalDay'
import { GET } from '@/app/feed.xml/route'
import robots from '@/app/robots'
import sitemap from '@/app/sitemap'
import manifest from '@/app/manifest'

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day)
const base = 'https://example.org'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('site URL', () => {
  it('defaults to the production address', () => {
    vi.stubEnv('SITE_URL', '')
    expect(siteUrl()).toBe(DEFAULT_SITE_URL)
  })

  it('uses SITE_URL without a trailing slash or path, and ignores a bad value', () => {
    vi.stubEnv('SITE_URL', 'https://preview.example.org/some/path/')
    expect(siteUrl()).toBe('https://preview.example.org')
    vi.stubEnv('SITE_URL', 'not a url')
    expect(siteUrl()).toBe(DEFAULT_SITE_URL)
    vi.stubEnv('SITE_URL', 'ftp://example.org')
    expect(siteUrl()).toBe(DEFAULT_SITE_URL)
  })

  it('is used by robots and the sitemap, and the manifest has real icons', () => {
    vi.stubEnv('SITE_URL', base)
    expect(robots().sitemap).toBe(`${base}/sitemap.xml`)
    expect(sitemap().every((e) => e.url.startsWith(`${base}/`))).toBe(true)
    const icons = manifest().icons ?? []
    expect(icons.map((i) => i.src)).toContain('/icons/icon-512.png')
    expect(icons.some((i) => i.purpose === 'maskable')).toBe(true)
  })
})

describe('RSS feed', () => {
  it('escapes XML', () => {
    expect(escapeXml(`<a href="x">Tom & Jerry's</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&apos;s&lt;/a&gt;',
    )
  })

  it('builds an item from the calendar and our own data, linking to the readings', () => {
    const item = feedItem(d(2026, 12, 25), base)
    expect(item.title).toBe('Friday, December 25, 2026: Christmas')
    expect(item.link).toBe(`${base}/calendar/2026/12/25`)
    expect(item.pubDate).toBe('Fri, 25 Dec 2026 05:10:00 GMT')
    expect(item.html).toContain('https://bible.usccb.org/bible/readings/122526.cfm')
    expect(item.html).toContain('our summary of CCC')
    expect(item.html).toContain('Charlemagne')
  })

  it('lists the last week, newest first, as well-formed RSS', () => {
    const xml = buildFeed(d(2026, 12, 17), base)
    const links = [...xml.matchAll(/<link>([^<]+)<\/link>/g)].map((m) => m[1])
    expect(links[0]).toBe(`${base}/`)
    expect(links.slice(1)).toEqual(
      Array.from({ length: FEED_DAYS }, (_, i) => `${base}${calendarPath(d(2026, 12, 17 - i))}`),
    )
    expect(xml).toContain('<atom:link href="https://example.org/feed.xml" rel="self"')
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0)
    expect(doc.getElementsByTagName('item')).toHaveLength(FEED_DAYS)
  })

  it('crosses a year end', () => {
    expect(calendarPath(d(2027, 1, 2))).toBe('/calendar/2027/01/02')
    expect(buildFeed(d(2027, 1, 2), base)).toContain('/calendar/2026/12/27')
  })

  it('is served as RSS', async () => {
    const res = GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toMatch(/application\/rss\+xml/)
    expect(await res.text()).toMatch(/^<\?xml/)
  })
})

describe('liturgicalDayOffline', () => {
  it('names the day from the calendar', () => {
    expect(liturgicalDayOffline(d(2026, 12, 25)).color).toBe('white')
  })
})
