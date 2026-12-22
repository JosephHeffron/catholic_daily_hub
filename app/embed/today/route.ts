import { siteUrl } from '@/lib/config/site'
import { embedHtml, parseEmbedOptions } from '@/lib/embed/today'
import { getTodayBundle } from '@/lib/today'
import { todayInZone } from '@/lib/utils/date'
import { gospelQuestionFor, gospelRef } from '@/lib/utils/gospel'

// The parish embed: a small HTML page for an <iframe> on a parish website. It is a route
// handler, not a page, so it carries none of the site's layout, scripts or service worker.
// next.config.mjs lets only /embed/* be framed by other sites.

const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

export async function GET(request: Request) {
  const date = todayInZone()
  const { bundle } = await getTodayBundle(date)
  const { liturgical, readings, saint: saints } = bundle
  const saint = saints.find((s) => s.kind !== 'day')
  const html = embedHtml(
    {
      dateLabel: LONG_DATE.format(date),
      liturgical,
      saint: saint?.name,
      gospel: gospelRef(readings)?.ref,
      readingsLink: readings.link,
      question: gospelQuestionFor(date, liturgical.season, gospelRef(readings)?.ref),
      base: siteUrl().replace(/\/$/, ''),
    },
    parseEmbedOptions(new URL(request.url).searchParams),
  )
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // The same 15 minutes as the pages; the daily cron warms the day's data after midnight.
      'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600',
    },
  })
}
