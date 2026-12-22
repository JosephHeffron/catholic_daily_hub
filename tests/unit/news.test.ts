import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { mergeNews, parseFeed } from '@/lib/utils/rss'

// Real feeds cut to 6 items, with summaries and article bodies removed (tests/fixtures/news).
const fixture = (name: string) =>
  fs.readFileSync(path.join(import.meta.dirname, '../fixtures/news', `${name}.xml`), 'utf8')
const VN = 'https://www.vaticannews.va/en.rss.xml'
const EWTN = 'https://www.ewtnnews.com/rss'
const NCR = 'https://www.ncregister.com/feeds/general-news.xml'

const xml = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'application/xml' } })

describe('RSS parsing', () => {
  it('keeps headline, link, source and date only', () => {
    const items = parseFeed(fixture('vn'), 'Vatican News', VN)
    expect(items).toHaveLength(6)
    expect(items[0]).toEqual({
      title: 'Italian Christmas carol rings out on both sides of the Atlantic',
      link: 'https://www.vaticannews.va/en/pope/news/2026-12/italian-christmas-carol-rings-out-on-both-sides-of-the-atlantic.html',
      source: 'Vatican News',
      published: '2026-12-17T13:50:42.000Z',
    })
    expect(JSON.stringify(items)).not.toMatch(/Summary removed/)
  })

  it('reads all three feeds', () => {
    expect(parseFeed(fixture('ewtn'), 'EWTN News', EWTN)[0].title).toMatch(
      /^Africa’s bishops urge women, youth/,
    )
    expect(parseFeed(fixture('ncr'), 'National Catholic Register', NCR)[0]).toMatchObject({
      title: 'The Art and Craft of Classic Christmas Homilies',
      published: '2026-12-17T11:16:46.000Z',
    })
  })

  it('drops links that are not https on the publisher’s own site', () => {
    const feed = `<rss><channel>
      <item><title>Good</title><link>https://www.vaticannews.va/en/a.html</link></item>
      <item><title>Script</title><link>javascript:alert(1)</link></item>
      <item><title>Elsewhere</title><link>https://evil.example/vaticannews.va</link></item>
      <item><title>Plain http</title><link>http://www.vaticannews.va/en/b.html</link></item>
      <item><title></title><link>https://www.vaticannews.va/en/c.html</link></item>
    </channel></rss>`
    expect(parseFeed(feed, 'Vatican News', VN).map((i) => i.title)).toEqual(['Good'])
  })

  it('keeps numeric-looking headlines as text', () => {
    const feed =
      '<rss><channel><item><title>1917</title><link>https://www.ncregister.com/news/x</link></item></channel></rss>'
    expect(parseFeed(feed, 'NCR', NCR)[0].title).toBe('1917')
  })

  it('rejects something that is not a feed', () => {
    expect(() => parseFeed('<html><body>Not found</body></html>', 'X', VN)).toThrow(
      /not an RSS feed/,
    )
  })

  it('merges newest first and removes the same story from sister outlets', () => {
    const merged = mergeNews([
      parseFeed(fixture('vn'), 'Vatican News', VN),
      parseFeed(fixture('ewtn'), 'EWTN News', EWTN),
      parseFeed(fixture('ncr'), 'National Catholic Register', NCR),
    ])
    expect(merged).toHaveLength(8)
    const dates = merged.map((n) => n.published!)
    expect([...dates].sort().reverse()).toEqual(dates)
    // EWTN News and NCR both carry the Lourdes statue story.
    expect(
      merged.filter((n) => /statue vandalized across from lourdes/i.test(n.title)).length,
    ).toBeLessThanOrEqual(1)
  })
})

describe('news adapter', () => {
  beforeEach(() => {
    vi.resetModules()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('still shows headlines when one feed is down', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url === VN) return xml(fixture('vn'))
      if (url === EWTN) return xml('Service Unavailable', 503)
      return xml(fixture('ncr'))
    })
    const { getLatest } = await import('@/lib/adapters/news')
    const news = await getLatest()
    expect(news).toHaveLength(8)
    expect(new Set(news.map((n) => n.source))).toEqual(
      new Set(['Vatican News', 'National Catholic Register']),
    )
  })

  it('returns no headlines, without throwing, when every feed fails', async () => {
    const { getLatest } = await import('@/lib/adapters/news')
    await expect(getLatest()).resolves.toEqual([])
  })
})
