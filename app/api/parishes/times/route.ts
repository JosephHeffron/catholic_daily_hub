import { NextResponse } from 'next/server'
import { approvedTimes } from '@/lib/contribute/times'
import { StoreUnavailable } from '@/lib/store'

export const dynamic = 'force-dynamic'

/**
 * GET /api/parishes/times → times members sent in and the owner approved, which the table adds to
 * its own (components/useSentTimes.ts). The CDN keeps the answer for five minutes, so the database is
 * read at most that often; browsers ask each time, so an approval is never hidden by an old copy.
 * If the database can't be read, the table shows its own times alone.
 */
export async function GET() {
  try {
    return NextResponse.json(
      { churches: await approvedTimes() },
      { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=300' } },
    )
  } catch (err) {
    if (!(err instanceof StoreUnavailable)) throw err
    return NextResponse.json(
      { churches: [] },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
