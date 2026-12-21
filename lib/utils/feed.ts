import { addDays } from '@/lib/utils/date'
import { pickForDate } from '@/lib/utils/daily'
import { historyForDate, historyLabel } from '@/lib/utils/history'
import { liturgicalDayOffline } from '@/lib/utils/liturgicalDay'
import { rosarySetForDate } from '@/lib/utils/rosary'
import { usccbReadingsUrl } from '@/lib/utils/usccb'
import { sources } from '@/lib/config/sources'
import { SITE_DESCRIPTION, SITE_NAME } from '@/lib/config/site'
import history from '@/data/history.json'
import quotes from '@/data/quotes.json'
import catechism from '@/data/catechism.json'
import type { HistoryEvent, TodayBundle } from '@/lib/types'

/** How many days the feed lists, ending today. */
export const FEED_DAYS = 7

const TITLE_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

const pad = (n: number) => String(n).padStart(2, '0')

/** `/calendar/YYYY/MM/DD` for the calendar date of `d`. */
export function calendarPath(d: Date): string {
  return `/calendar/${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}

export type FeedItem = { title: string; link: string; pubDate: string; html: string }

/**
 * One feed item for `date`, built offline from the calendar and our own data: the
 * celebration, the Rosary set, our quote and catechism summary, Church history and a
 * link to the readings. Never the text of the readings or any other copyrighted text.
 */
export function feedItem(date: Date, base: string): FeedItem {
  const day = liturgicalDayOffline(date)
  const utc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  const title = day.celebrations[0]?.title ?? day.season
  const quote = pickForDate(quotes as TodayBundle['quote'][], date)
  const ccc = pickForDate(catechism as TodayBundle['catechism'][], date)
  const events = historyForDate(date, history as HistoryEvent[])
  const e = escapeXml

  const parts = [
    `<p>${day.celebrations.map((c) => e(c.title) + (c.type ? ` <em>(${e(c.type)})</em>` : '')).join('<br/>')}</p>`,
    `<p>${e(day.season)}, liturgical colour ${e(day.color)}${day.cycle ? `; Sunday readings ${e(day.cycle)}` : ''}. Rosary: the ${e(rosarySetForDate(date, day.season))} Mysteries.</p>`,
    `<p><a href="${e(usccbReadingsUrl(sources.readingsBase, date))}">The day’s Mass readings at USCCB</a></p>`,
    `<p>“${e(quote.text)}” — ${e(quote.author)}${quote.source ? `, ${e(quote.source)}` : ''}</p>`,
    ccc.paragraph ? `<p>${e(ccc.paragraph)} (our summary of CCC ${e(ccc.number ?? '')})</p>` : '',
    ...events.map((h) => `<p>${e(historyLabel(h, date))}: ${e(h.text)}</p>`),
  ]

  return {
    title: `${TITLE_DATE.format(new Date(utc))}: ${title}`,
    link: `${base}${calendarPath(date)}`,
    // The daily refresh runs at 05:10 UTC.
    pubDate: new Date(utc + (5 * 60 + 10) * 60_000).toUTCString(),
    html: parts.filter(Boolean).join('\n'),
  }
}

/** RSS 2.0 for the `FEED_DAYS` days ending `today`, newest first. */
export function buildFeed(today: Date, base: string): string {
  const items = Array.from({ length: FEED_DAYS }, (_, i) => feedItem(addDays(today, -i), base))
  const e = escapeXml
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${e(SITE_NAME)}</title>
<link>${e(base)}/</link>
<description>${e(SITE_DESCRIPTION)}</description>
<language>en-us</language>
<atom:link href="${e(base)}/feed.xml" rel="self" type="application/rss+xml"/>
<lastBuildDate>${items[0].pubDate}</lastBuildDate>
${items
  .map(
    (i) => `<item>
<title>${e(i.title)}</title>
<link>${e(i.link)}</link>
<guid isPermaLink="true">${e(i.link)}</guid>
<pubDate>${i.pubDate}</pubDate>
<description>${e(i.html)}</description>
</item>`,
  )
  .join('\n')}
</channel>
</rss>
`
}
