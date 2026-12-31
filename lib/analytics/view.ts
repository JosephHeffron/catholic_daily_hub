import { addDays, toISODate } from '@/lib/utils/date'
import {
  diocesesOf,
  DIOCESES,
  isStale,
  STATES,
  type DioceseSlug,
  type TimesChurch,
} from '@/lib/parishes/timesTable'
import { pageName, SCREENS, SOURCES } from './pages'

// What the owner's statistics page shows, worked out from the daily counts (counts.ts). Pure.

/** The periods to choose from, in days. The longest is shown by week. */
export const PERIODS = [7, 30, 91] as const
export type Period = (typeof PERIODS)[number]
/** Long enough to set the longest period beside the one before it. */
export const KEPT_DAYS = 2 * 91 + 3
/** How many churches are named. */
export const CHURCHES_SHOWN = 20

export type Counts = Record<string, number>
export type Row = { id: string; label: string; n: number }
/** A day, or a week from `from` to `to` (YYYY-MM-DD). */
export type Bar = { from: string; to: string; n: number }
/** A number, and the same for the period before. */
export type Total = { now: number; before: number }

export type Covered = {
  id: string
  name: string
  churches: number
  mass: number
  confession: number
  /** Without times: the site refuses automated visits, states none clearly, or there is none. */
  blocked: number
  unclear: number
  nosite: number
  /** Times read more than six months ago. */
  old: number
}

export type AnalyticsView = {
  period: Period
  /** The first day with anything counted, when that is within this period. */
  since: string | null
  traffic: {
    views: Total
    visits: Total
    bars: Bar[]
    pages: Row[]
    sources: Row[]
    screens: Row[]
  }
  accounts: {
    total: number
    joined: Total
    bars: Bar[]
    signIns: Total
    quizzes: Total
    waiting: { resets: number; sent: number; posts: number }
  }
  parishes: {
    searches: Total
    opened: Total
    /** How people searched, and where. */
    how: Row[]
    areas: Row[]
    churches: Row[]
    states: Covered[]
    dioceses: Covered[]
    /** Churches showing times a member sent in. */
    sentIn: number
  }
}

/** The days of a period and of the one before it, oldest first, both as YYYY-MM-DD. */
export function daysOf(period: Period, today: Date): string[] {
  return Array.from({ length: 2 * period }, (_, i) => toISODate(addDays(today, i + 1 - 2 * period)))
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
const under = (counts: Counts, kind: string) =>
  sum(Object.entries(counts).flatMap(([field, n]) => (field.startsWith(`${kind}|`) ? [n] : [])))

/** A row for each name in the `part`th place of the fields of this kind, most first. */
function rows(
  days: Counts[],
  kind: string,
  name: (id: string) => string | undefined,
  part = 1,
): Row[] {
  const found = new Map<string, number>()
  for (const day of days)
    for (const [field, n] of Object.entries(day)) {
      const parts = field.split('|')
      if (parts[0] === kind) found.set(parts[part], (found.get(parts[part]) ?? 0) + n)
    }
  return [...found]
    .map(([id, n]) => ({ id, label: name(id) ?? id, n }))
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label))
}

const HOW: Record<string, string> = {
  near: 'Used their location',
  place: 'Typed a ZIP code or city',
  none: 'Typed a place that wasn’t found',
}

function coverage(id: string, name: string, churches: TimesChurch[], today: string): Covered {
  const count = (test: (c: TimesChurch) => unknown) => churches.filter(test).length
  return {
    id,
    name,
    churches: churches.length,
    mass: count((c) => c.masses?.length),
    confession: count((c) => c.confessions?.length),
    blocked: count((c) => c.noTimes === 'blocked'),
    unclear: count((c) => c.noTimes === 'unclear'),
    nosite: count((c) => c.noTimes === 'nosite'),
    old: count((c) => c.checked && isStale(c.checked, today)),
  }
}

export function analyticsView({
  period,
  days,
  counts,
  accounts,
  churches,
  sentIn,
}: {
  period: Period
  /** From `daysOf`; the last is today. */
  days: string[]
  /** The counts of each of `days`. */
  counts: Counts[]
  accounts: {
    total: number
    /** The day each of the newest accounts was made, YYYY-MM-DD. */
    joined: string[]
    waiting: AnalyticsView['accounts']['waiting']
  }
  churches: Record<DioceseSlug, TimesChurch[]>
  sentIn: number
}): AnalyticsView {
  const today = days[days.length - 1]
  const now = counts.slice(period)
  const total = (of: (day: Counts) => number): Total => ({
    now: sum(now.map(of)),
    before: sum(counts.slice(0, period).map(of)),
  })
  /** One bar a day, or a week when there are too many days to tell apart. */
  const bars = (of: (index: number) => number): Bar[] => {
    const step = period > 31 ? 7 : 1
    return Array.from({ length: period / step }, (_, i) => {
      const first = period + i * step
      const inBar = Array.from({ length: step }, (_, d) => first + d)
      return { from: days[first], to: days[first + step - 1], n: sum(inBar.map(of)) }
    })
  }
  const did = (what: string) => total((day) => day[`do|${what}`] ?? 0)
  const joinedOn = (index: number) => accounts.joined.filter((d) => d === days[index]).length
  const first = counts.findIndex((day) => Object.keys(day).length > 0)

  const names = new Map(
    Object.values(churches).flatMap((list) =>
      list.map((c): [string, string] => [c.id, `${c.name}, ${c.town}`]),
    ),
  )
  const dioceseName = (slug: string) => DIOCESES.find((d) => d.slug === slug)?.name

  return {
    period,
    since: first >= period ? days[first] : null,
    traffic: {
      views: total((day) => under(day, 'page')),
      visits: total((day) => under(day, 'visit')),
      bars: bars((i) => under(counts[i], 'page')),
      pages: rows(now, 'page', pageName),
      sources: rows(now, 'visit', (id) => SOURCES[id as keyof typeof SOURCES]),
      screens: rows(now, 'visit', (id) => SCREENS[id as keyof typeof SCREENS], 2),
    },
    accounts: {
      total: accounts.total,
      joined: {
        now: sum(days.slice(period).map((_, i) => joinedOn(period + i))),
        before: sum(days.slice(0, period).map((_, i) => joinedOn(i))),
      },
      bars: bars(joinedOn),
      signIns: did('sign-in'),
      quizzes: did('quiz'),
      waiting: accounts.waiting,
    },
    parishes: {
      searches: total((day) => under(day, 'search')),
      opened: total((day) => under(day, 'church')),
      how: rows(now, 'search', (id) => HOW[id]),
      areas: rows(now, 'area', (id) =>
        id === 'elsewhere' ? 'Somewhere we have no times yet' : dioceseName(id),
      ),
      churches: rows(now, 'church', (id) =>
        id === 'other' ? 'Churches not in our times tables' : names.get(id),
      ).slice(0, CHURCHES_SHOWN),
      states: STATES.map(({ slug, name }) =>
        coverage(
          slug,
          name,
          diocesesOf(slug).flatMap((d) => churches[d.slug]),
          today,
        ),
      ),
      dioceses: DIOCESES.map((d) => coverage(d.slug, d.name, churches[d.slug], today)),
      sentIn,
    },
  }
}
