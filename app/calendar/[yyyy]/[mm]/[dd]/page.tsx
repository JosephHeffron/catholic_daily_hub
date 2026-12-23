import { notFound } from 'next/navigation'
import DayCards from '@/components/DayCards'
import { getTodayBundle } from '@/lib/today'
import { inSiteRange, parseCalendarDate, toISODate } from '@/lib/utils/date'

type CalendarParams = { yyyy: string; mm: string; dd: string }

function parseDate({ yyyy, mm, dd }: CalendarParams): Date {
  const d = parseCalendarDate(yyyy, mm, dd)
  if (!d || !inSiteRange(d)) notFound()
  return d
}

export const revalidate = 900

// Built on the first visit, then cached for `revalidate`: without this, Next renders every visit.
// The Hours links depend on today, so the daily prewarm refreshes the days they change on.
export function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: { params: Promise<CalendarParams> }) {
  const date = parseDate(await params)
  return {
    title: `${toISODate(date)}: Saint of the Day, Readings, Rosary — Catholic Daily Hub`,
  }
}

export default async function CalendarDatePage({ params }: { params: Promise<CalendarParams> }) {
  const date = parseDate(await params)
  const { bundle } = await getTodayBundle(date)

  return <DayCards bundle={bundle} date={date} />
}
