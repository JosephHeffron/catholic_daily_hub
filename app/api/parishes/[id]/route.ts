import { NextResponse } from 'next/server'
import { getParishDetails } from '@/lib/parishes/details'
import { isParishId } from '@/lib/parishes/directory'
import { allowDetails, clientIp, LIMIT_MESSAGE, RETRY_AFTER_SECONDS } from '@/lib/parishes/limit'
import { todayInZone } from '@/lib/utils/date'
import { upcomingHolyDays } from '@/lib/utils/holyDays'

export const dynamic = 'force-dynamic'
// Reading a parish's site and its times can take a while the first time; later visits are cached.
export const maxDuration = 60

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isParishId(id)) return NextResponse.json({ error: 'Unknown parish id.' }, { status: 400 })
  // Before reading the church or its website.
  if (!(await allowDetails(clientIp(req.headers)))) {
    return NextResponse.json(
      { error: LIMIT_MESSAGE },
      { status: 429, headers: { 'Retry-After': String(RETRY_AFTER_SECONDS) } },
    )
  }
  try {
    const details = await getParishDetails(id)
    if (!details)
      return NextResponse.json(
        { error: 'That church is not in the parish directory.' },
        { status: 404 },
      )
    return NextResponse.json(
      { ...details, holyDays: upcomingHolyDays(todayInZone()).slice(0, 4) },
      // Let the CDN keep settled answers; a "busy" or "unreachable" one should be retried.
      details.status === 'ok' || details.status === 'no-website'
        ? { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } }
        : { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    console.warn(
      `[parishes] details for ${id} failed: ${err instanceof Error ? err.message : String(err)}`,
    )
    return NextResponse.json(
      { error: 'The parish directory is unavailable right now. Please try again shortly.' },
      { status: 503 },
    )
  }
}
