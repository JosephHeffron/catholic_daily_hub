import { features } from '@/lib/config/features'
import { siteUrl } from '@/lib/config/site'
import { todayInZone } from '@/lib/utils/date'
import { buildFeed } from '@/lib/utils/feed'

// Rebuilt at least hourly, so a new day's item appears soon after midnight.
export const revalidate = 3600

/** RSS feed of the last week's days (`features.ui.rssExport`). */
export function GET() {
  if (!features.ui.rssExport) return new Response('Not found', { status: 404 })
  return new Response(buildFeed(todayInZone(), siteUrl()), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  })
}
