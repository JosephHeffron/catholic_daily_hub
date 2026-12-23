import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { isAuthorizedCron } from '@/lib/cron'
import { getTodayBundle } from '@/lib/today'
import { addDays, toISODate, todayInZone } from '@/lib/utils/date'
import { monthPath } from '@/lib/utils/month'

export const dynamic = 'force-dynamic'

const DAYS_AHEAD = 7

/**
 * Called by Vercel Cron (see vercel.json) just after midnight in SITE_TIMEZONE.
 * Warms the adapter caches for today and the next week, then regenerates the
 * pages that show today (home, the quiz, the month) without waiting for ISR.
 */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req.headers.get('authorization'))) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 })
  }

  const start = todayInZone()
  const results: { date: string; ok: boolean; degraded?: string[] }[] = []
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const d = addDays(start, i)
    const { failed } = await getTodayBundle(d)
    results.push(
      failed.length
        ? { date: toISODate(d), ok: false, degraded: failed }
        : { date: toISODate(d), ok: true },
    )
  }

  revalidatePath('/')
  revalidatePath('/quiz')
  // The month page marks today. On the 1st, last month's page still marks its last day.
  const months = [start, addDays(start, -1)].map((d) =>
    monthPath(d.getFullYear(), d.getMonth() + 1),
  )
  for (const path of new Set(months)) revalidatePath(path)

  return NextResponse.json({ ok: results.every((r) => r.ok), today: toISODate(start), results })
}
