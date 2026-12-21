import { NextResponse } from 'next/server'
import { getTodayBundle } from '@/lib/today'
import { siteTimeZone, toISODate, todayInZone } from '@/lib/utils/date'

export const revalidate = 300

const SECTIONS = [
  'liturgical',
  'readings',
  'saint',
  'hours',
  'history',
  'quote',
  'catechism',
  'novenas',
  'news',
] as const

export async function GET() {
  const date = todayInZone()
  const { failed } = await getTodayBundle(date)

  const status: Record<string, { ok: boolean }> = {}
  for (const s of SECTIONS) status[s] = { ok: !failed.includes(s) }

  const ok = failed.length === 0
  return NextResponse.json(
    {
      ok,
      status,
      today: toISODate(date),
      timeZone: siteTimeZone(),
      time: new Date().toISOString(),
    },
    { status: ok ? 200 : 207 },
  )
}
