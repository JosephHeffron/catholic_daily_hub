import Link from 'next/link'
import { notFound } from 'next/navigation'
import { COLOR_LABEL } from '@/components/liturgicalColors'
import { todayInZone, toISODate } from '@/lib/utils/date'
import { isMarked, monthCalendar, monthPath, parseMonth, shiftMonth, type MonthDay } from '@/lib/utils/month'

type MonthParams = { yyyy: string; mm: string }

function parse(params: MonthParams) {
  const m = parseMonth(params.yyyy, params.mm)
  if (!m) notFound()
  return m
}

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const LONG_DATE = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })
const monthName = (year: number, month: number) => MONTH.format(new Date(Date.UTC(year, month - 1, 1)))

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
  const shown = days.filter(d => isMarked(d) || d.date === today)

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
        {seasons.length > 1 ? 'Seasons' : 'Season'}: {seasons.join(', ')}. US calendar. Listed are the days with a celebration, fast or holy day; plain weekdays are left out, and every day still has{' '}
        <Link className="text-link underline hover:no-underline" href={`/calendar/${year}/${String(month).padStart(2, '0')}/01`}>its own page</Link>{' '}
        with readings, saints and prayers. You can also{' '}
        <Link className="text-link underline hover:no-underline" href="/saints">search the saints and feasts of the year</Link>.
      </p>

      {shown.length > 0 ? (
        <ol className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
          {shown.map(d => (
            <DayCell key={d.date} day={d} isToday={d.date === today} />
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-soft">Nothing is marked this month.</p>
      )}
    </div>
  )
}

function DayCell({ day, isToday }: { day: MonthDay; isToday: boolean }) {
  const { liturgical, holyDay, fasting, seasonStart } = day
  const [y, m, dd] = day.date.split('-')
  const titles = liturgical.rank === 'optional memorial' ? liturgical.celebrations.map(c => c.title).join(' or ') : liturgical.celebrations[0]?.title
  const major = ['solemnity', 'feast', 'sunday', 'triduum'].includes(liturgical.rank)
  const when = LONG_DATE.format(new Date(Date.UTC(Number(y), Number(m) - 1, Number(dd))))

  return (
    <li data-lit={liturgical.color}>
      <Link
        href={`/calendar/${y}/${m}/${dd}`}
        aria-current={isToday ? 'date' : undefined}
        className={`card flex h-full overflow-hidden hover:border-fg focus-visible:border-fg ${isToday ? 'ring-2 ring-fg' : ''}`}
      >
        <span className="w-2 shrink-0 bg-lit" aria-hidden="true" />
        <span className="flex flex-col gap-1 p-3 text-sm">
          <span className="flex items-baseline gap-2">
            <span className="font-medium">{when}</span>
            {isToday && <span className="text-xs font-medium text-link">Today</span>}
          </span>
          <span className="sr-only">{COLOR_LABEL[liturgical.color]}.</span>
          {titles && <span className={major ? 'font-semibold' : 'text-soft'}>{titles}</span>}
          {liturgical.rank !== 'feria' && liturgical.rank !== 'sunday' && <span className="text-xs capitalize text-muted">{liturgical.rank}</span>}
          {seasonStart && <span className="text-xs text-soft">{seasonStart} begins</span>}
          {holyDay && <span className="w-fit rounded border border-line px-1 text-xs">Holy day of obligation</span>}
          {fasting && <span className="w-fit rounded border border-line px-1 text-xs">{fasting.label}</span>}
        </span>
      </Link>
    </li>
  )
}
