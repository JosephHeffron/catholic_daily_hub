import { NextResponse } from 'next/server'
import { z } from 'zod'
import { hit, type RateRecord } from '../../../proxy'
import { readBody } from '@/lib/accounts/http'
import { count, countChurch } from '@/lib/analytics/counts'
import { pageId, SCREENS, SOURCES, type Screen, type Source } from '@/lib/analytics/pages'
import { clientIp } from '@/lib/parishes/limit'

export const dynamic = 'force-dynamic'

const Body = z.union([
  z.object({
    page: z.string().startsWith('/').max(300),
    visit: z
      .object({
        from: z.enum(Object.keys(SOURCES) as [Source, ...Source[]]),
        screen: z.enum(Object.keys(SCREENS) as [Screen, ...Screen[]]),
      })
      .optional(),
  }),
  z.object({ church: z.string().min(1).max(200) }),
])

/** More than anyone opens in ten minutes. Kept only in this server's memory, never stored. */
const PER_VISITOR = { limit: 100, windowMs: 10 * 60_000 }
const recent = new Map<string, RateRecord>()
const NOT_PEOPLE = /bot|crawl|spider|slurp|preview|headless|lighthouse|catholicdailyhub/i

/** POST /api/count {page, visit?} or {church} → adds one to today's totals (lib/analytics). */
export async function POST(req: Request) {
  const read = await readBody(req, Body)
  if ('answer' in read) return read.answer
  const { body } = read
  const counted =
    !NOT_PEOPLE.test(req.headers.get('user-agent') ?? '') &&
    hit(recent, clientIp(req.headers), Date.now(), PER_VISITOR)
  if (counted && 'church' in body) await countChurch(body.church)
  else if (counted && 'page' in body) {
    const page = pageId(body.page)
    if (page)
      await count(
        `page|${page}`,
        ...(body.visit ? [`visit|${body.visit.from}|${body.visit.screen}`] : []),
      )
  }
  return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
}
