import { NextResponse } from 'next/server'
import { churchesOf } from '@/lib/parishes/timesData'
import { DIOCESES, type DioceseSlug } from '@/lib/parishes/timesTable'

// Built once per release, one file per diocese; any other name is a 404.
export const dynamic = 'force-static'
export const dynamicParams = false
export const generateStaticParams = () => DIOCESES.map(({ slug }) => ({ diocese: slug }))

/**
 * GET /api/parishes/times/<diocese> → the churches of one diocese, for “Near me” across state lines
 * and for /contribute (lib/parishes/timesLists.ts).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ diocese: string }> }) {
  const { diocese } = await params
  return NextResponse.json({ churches: await churchesOf(diocese as DioceseSlug) })
}
