import { joinTimes, memberCount, waitingForOwner } from '@/lib/accounts/accounts'
import { guarded, refuse, reply, signedInOwner } from '@/lib/accounts/http'
import { countsFor } from '@/lib/analytics/counts'
import { analyticsView, daysOf, PERIODS } from '@/lib/analytics/view'
import { publishedTimes } from '@/lib/contribute/times'
import { churchesOf } from '@/lib/parishes/timesData'
import { DIOCESES, type DioceseSlug, type TimesChurch } from '@/lib/parishes/timesTable'
import { toISODate, todayInZone } from '@/lib/utils/date'

export const dynamic = 'force-dynamic'

/** GET /api/owner/analytics?days=7|30|91 → the numbers on /owner/analytics, for the owner only. */
export const GET = (req: Request) =>
  guarded(async () => {
    if (!(await signedInOwner(req))) return refuse('Only the site’s owner can open this page.', 403)
    const asked = Number(new URL(req.url).searchParams.get('days'))
    const period = PERIODS.find((p) => p === asked) ?? 30
    const days = daysOf(period, todayInZone())
    const [counts, total, joined, waiting, published, lists] = await Promise.all([
      countsFor(days),
      memberCount(),
      joinTimes(),
      waitingForOwner(),
      publishedTimes(),
      Promise.all(DIOCESES.map(async (d) => [d.slug, await churchesOf(d.slug)] as const)),
    ])
    return reply(
      analyticsView({
        period,
        days,
        counts,
        accounts: {
          total,
          // The day on the site's own calendar, as the counts are kept.
          joined: joined.map((at) => toISODate(todayInZone(undefined, at))),
          waiting,
        },
        churches: Object.fromEntries(lists) as Record<DioceseSlug, TimesChurch[]>,
        sentIn: published.length,
      }),
    )
  })
