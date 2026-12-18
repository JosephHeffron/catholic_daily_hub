import Link from 'next/link'
import { notFound } from 'next/navigation'
import { COLOR_LABEL } from '@/components/liturgicalColors'
import { todayInZone, toISODate } from '@/lib/utils/date'
import { monthCalendar, monthPath, parseMonth, shiftMonth, type MonthDay } from '@/lib/utils/month'

type MonthParams = { yyyy: string; mm: string }

function parse(params: MonthParams) {
  const m = parseMonth(params.yyyy, params.mm)
  if (!m) notFound()
  return m
}

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const LONG_DATE = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })
const monthName = (year: number, month: number) => MONTH.format(new Date(Date.UTC(year, month - 1, 1)))

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
// Static class names, so Tailwind keeps them: the first day starts under its weekday.
const COL_START = ['md:col-start-1', 'md:col-start-2', 'md:col-start-3', 'md:col-start-4', 'md:col-start-5', 'md:col-start-6', 'md:col-start-7']

// The grid names these; optional memorials and weekdays are on the day page.
const NAMED = new Set(['solemnity', 'feast', 'sunday', 'triduum', 'memorial'])

export const revalidate = 900

export async function generateMetadata({ params }: { params: Promise<MonthParams> }) {
  const { year, month } = parse(await params)
  return {
    title: `${monthName(year, month)}: Liturgical Calendar — Catholic Daily Hub`,
    description: `The US liturgical calendar for ${monthName(year, month)}: colours, solemnities and feasts, holy days of obligation, and days of fasting and abstinence.`,
  }
}

export default async function MonthPage({ params }: { params: Promise<MonthParams> }) {
  const { year, month } = parse(await params)
  const days = monthCalendar(year, month)
  const today = toISODate(todayInZone())
  const prev = shiftMonth(year, month, -1)
  const next = shiftMonth(year, month, 1)
  const seasons = [...new Set(days.map(d => d.liturgical.season))]

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-3xl md:text-4xl font-semibold">{monthName(year, month)}</h1>
        <nav aria-label="Months" className="flex gap-4 text-sm">
          {prev && <Link className="text-link underline-offset-4 hover:underline" href={monthPath(prev.year, prev.month)}>← {monthName(prev.year, prev.month)}</Link>}
          {next && <Link className="text-link underline-offset-4 hover:underline" href={monthPath(next.year, next.month)}>{monthName(next.year, next.month)} →</Link>}
        </nav>
      </div>
      <p className="mt-1 text-sm text-soft">
        {seasons.length > 1 ? 'Seasons' : 'Season'}: {seasons.join(', ')}. US calendar. Choose a day for its readings, saints and prayers, or{' '}
        <Link className="text-link underline hover:no-underline" href="/saints">search the saints and feasts of the year</Link>.
      </p>

      <div className="mt-4 hidden md:grid grid-cols-7 gap-2 text-center text-xs font-medium text-muted" aria-hidden="true">
        {WEEKDAYS.map(w => <div key={w}>{w}</div>)}
      </div>
      <ol className="mt-4 md:mt-2 grid grid-cols-1 md:grid-cols-7 gap-2">
        {days.map((d, i) => (
          <DayCell key={d.date} day={d} isToday={d.date === today} className={i === 0 ? COL_START[d.weekday] : ''} />
        ))}
      </ol>
    </div>
  )
}

function DayCell({ day, isToday, className }: { day: MonthDay; isToday: boolean; className: string }) {
  const { liturgical, holyDay, fasting, seasonStart } = day
  const [y, m, dd] = day.date.split('-')
  const main = liturgical.celebrations[0]
  const named = NAMED.has(liturgical.rank) || fasting?.fast
  const when = LONG_DATE.format(new Date(Date.UTC(Number(y), Number(m) - 1, Number(dd))))

  return (
    <li data-lit={liturgical.color} className={className}>
      <Link
        href={`/calendar/${y}/${m}/${dd}`}
        aria-current={isToday ? 'date' : undefined}
        className={`card flex h-full md:min-h-24 overflow-hidden hover:border-fg focus-visible:border-fg md:flex-col ${isToday ? 'ring-2 ring-fg' : ''}`}
      >
        <span className="w-2 shrink-0 bg-lit md:h-2 md:w-auto" aria-hidden="true" />
        <span className="flex flex-col gap-1 p-2 text-sm">
          <span className="flex items-baseline gap-2">
            <span className="hidden md:inline text-lg font-semibold leading-none" aria-hidden="true">{day.day}</span>
            <span className="font-medium md:sr-only">{when}</span>
            {isToday && <span className="text-xs font-medium text-link">Today</span>}
          </span>
          <span className="sr-only">{COLOR_LABEL[liturgical.color]}.</span>
          {named && main && <span className={liturgical.rank === 'memorial' ? 'text-soft' : 'font-medium'}>{main.title}</span>}
          {seasonStart && <span className="text-xs text-soft">{seasonStart} begins</span>}
          {holyDay && <span className="w-fit rounded border border-line px-1 text-xs">Holy day of obligation</span>}
          {fasting && <span className="w-fit rounded border border-line px-1 text-xs">{fasting.label}</span>}
        </span>
      </Link>
    </li>
  )
}
