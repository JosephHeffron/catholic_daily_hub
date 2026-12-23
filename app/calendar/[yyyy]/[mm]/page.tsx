import Link from 'next/link'
import PageHeader from '@/components/PageHeader'
import { notFound } from 'next/navigation'
import { COLOR_LABEL } from '@/components/liturgicalColors'
import { todayInZone, toISODate } from '@/lib/utils/date'
import {
  isMarked,
  monthCalendar,
  monthPath,
  parseMonth,
  shiftMonth,
  type MonthDay,
} from '@/lib/utils/month'

type MonthParams = { yyyy: string; mm: string }

function parse(params: MonthParams) {
  const m = parseMonth(params.yyyy, params.mm)
  if (!m) notFound()
  return m
}

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
})
const monthName = (year: number, month: number) =>
  MONTH.format(new Date(Date.UTC(year, month - 1, 1)))

export const revalidate = 900

// Built on the first visit, then cached for `revalidate`: without this, Next renders every visit.
export function generateStaticParams() {
  return []
}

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
  const seasons = [...new Set(days.map((d) => d.liturgical.season))]
  const shown = days.filter((d) => isMarked(d) || d.date === today)

  return (
    <div>
      <PageHeader
        eyebrow="The liturgical year"
        title={monthName(year, month)}
        aside={
          <nav aria-label="Months" className="flex flex-wrap gap-2">
            {prev && (
              <Link className="btn-ghost" href={monthPath(prev.year, prev.month)}>
                ← {monthName(prev.year, prev.month)}
              </Link>
            )}
            {next && (
              <Link className="btn-ghost" href={monthPath(next.year, next.month)}>
                {monthName(next.year, next.month)} →
              </Link>
            )}
          </nav>
        }
      >
        <p>
          {seasons.length > 1 ? 'Seasons' : 'Season'}: {seasons.join(', ')}. US calendar. Listed are
          the days with a celebration, fast or holy day; plain weekdays are left out, and every day
          still has{' '}
          <Link
            className="text-link underline hover:no-underline"
            href={`/calendar/${year}/${String(month).padStart(2, '0')}/01`}
          >
            its own page
          </Link>{' '}
          with readings, saints and prayers. You can also{' '}
          <Link className="text-link underline hover:no-underline" href="/saints">
            search the saints and feasts of the year
          </Link>
          .
        </p>
      </PageHeader>

      {shown.length > 0 ? (
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((d) => (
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
  const titles =
    liturgical.rank === 'optional memorial'
      ? liturgical.celebrations.map((c) => c.title).join(' or ')
      : liturgical.celebrations[0]?.title
  const major = ['solemnity', 'feast', 'sunday', 'triduum'].includes(liturgical.rank)
  const when = LONG_DATE.format(new Date(Date.UTC(Number(y), Number(m) - 1, Number(dd))))

  return (
    <li data-lit={liturgical.color}>
      <Link
        href={`/calendar/${y}/${m}/${dd}`}
        aria-current={isToday ? 'date' : undefined}
        className={`card flex h-full overflow-hidden transition-colors hover:border-gold hover:bg-inset ${isToday ? 'ring-2 ring-accent' : ''}`}
      >
        <span className="w-1.5 shrink-0 bg-lit" aria-hidden="true" />
        <span
          aria-hidden="true"
          className="flex w-16 shrink-0 flex-col items-center justify-center border-r border-line py-3"
        >
          <span className="font-serif text-3xl font-semibold leading-none">{Number(dd)}</span>
          <span className="mt-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted">
            {when.slice(0, 3)}
          </span>
        </span>
        <span className="flex flex-col gap-1 p-3 text-sm">
          <span className="flex items-baseline gap-2">
            <span className="text-xs text-muted">{when}</span>
            {isToday && <span className="text-xs font-medium text-link">Today</span>}
          </span>
          <span className="sr-only">{COLOR_LABEL[liturgical.color]}.</span>
          {titles && (
            <span className={major ? 'font-serif text-lg font-semibold leading-snug' : 'text-soft'}>
              {titles}
            </span>
          )}
          {liturgical.rank !== 'feria' && liturgical.rank !== 'sunday' && (
            <span className="text-xs capitalize text-muted">{liturgical.rank}</span>
          )}
          {seasonStart && <span className="text-xs text-soft">{seasonStart} begins</span>}
          {holyDay && (
            <span className="w-fit rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-ink">
              Holy day of obligation
            </span>
          )}
          {fasting && (
            <span className="w-fit rounded-full border border-line bg-inset px-2 py-0.5 text-xs">
              {fasting.label}
            </span>
          )}
        </span>
      </Link>
    </li>
  )
}
