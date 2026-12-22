import { NextResponse } from 'next/server'
import { getTodayBundle } from '@/lib/today'
import { MAX_YEAR, MIN_YEAR, parseSiteDate, toISODate, todayInZone } from '@/lib/utils/date'

export const revalidate = 900

/** GET /api/today[?date=YYYY-MM-DD] — the daily bundle as JSON. "Today" is in SITE_TIMEZONE. */
export async function GET(req: Request) {
  const param = new URL(req.url).searchParams.get('date')
  const date = param ? parseSiteDate(param) : todayInZone()
  if (!date) {
    return NextResponse.json(
      {
        error: `date must be a real date in YYYY-MM-DD format, between ${MIN_YEAR} and ${MAX_YEAR}`,
      },
      { status: 400 },
    )
  }

  const { bundle, failed } = await getTodayBundle(date)
  if (failed.length > 0) {
    // Every section is still present (with fallbacks); 206 tells clients some are degraded.
    return NextResponse.json(
      { date: toISODate(date), ...bundle, degraded: failed },
      { status: 206 },
    )
  }
  return NextResponse.json({ date: toISODate(date), ...bundle }, { status: 200 })
}
