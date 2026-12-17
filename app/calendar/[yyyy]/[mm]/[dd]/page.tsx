import { notFound } from 'next/navigation'
import DayCards from '@/components/DayCards'
import { getTodayBundle } from '@/lib/today'
import { parseCalendarDate, toISODate } from '@/lib/utils/date'

type CalendarParams = { yyyy: string; mm: string; dd: string }

function parseDate({ yyyy, mm, dd }: CalendarParams): Date {
  const d = parseCalendarDate(yyyy, mm, dd)
  if (!d) notFound()
  return d
}

export const revalidate = 900

export async function generateMetadata({ params }: { params: Promise<CalendarParams> }) {
  const date = parseDate(await params)
  return {
    title: `${toISODate(date)}: Saint of the Day, Readings, Rosary — Catholic Daily Hub`
  }
}

export default async function CalendarDatePage({ params }: { params: Promise<CalendarParams> }) {
  const date = parseDate(await params)
  const { bundle } = await getTodayBundle(date)

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-4">{toISODate(date)}</h1>
      <DayCards bundle={bundle} date={date} />
    </div>
  )
}
