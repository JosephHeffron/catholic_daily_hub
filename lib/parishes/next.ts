import { DAYS } from './days'
import type { Confession, Mass, ParishSchedule } from './schema'
import type { HolyDay } from '@/lib/utils/holyDays'

// "What's next" at the saved parish, from its weekly schedule. Times are the parish's
// local times; we read them on the visitor's own clock, which is right when the visitor
// is near their parish (the usual case for "my parish").

export type DayLabel = string // 'Today' | 'Tomorrow' | a weekday name

export type NextMass = Mass & { when: Date; dayLabel: DayLabel }
export type NextConfession = Confession & { when: Date; dayLabel: DayLabel; inProgress: boolean }
export type NextHolyDay = HolyDay & {
  /** The parish's holy-day Mass times, when its schedule gives them. */
  masses: ParishSchedule['holyDayMasses']
  parishNote?: string
}

function at(base: Date, dayOffset: number, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, h, m, 0, 0)
}

function labelFor(offset: number, when: Date): DayLabel {
  if (offset === 0) return 'Today'
  if (offset === 1) return 'Tomorrow'
  return DAYS[when.getDay()]
}

/**
 * The first time on or after `from` that a weekly `day` + `time` (HH:MM) comes round,
 * on the local clock. `from` itself counts.
 */
export function nextOccurrence(day: (typeof DAYS)[number], time: string, from: Date): Date {
  const offset = (DAYS.indexOf(day) - from.getDay() + 7) % 7
  const when = at(from, offset, time)
  return when >= from ? when : at(from, offset + 7, time)
}

const ORDINALS = [
  ['first', '1st'],
  ['second', '2nd'],
  ['third', '3rd'],
  ['fourth', '4th'],
  ['fifth', '5th'],
]
const MONTHS =
  'january february march april may june july august september october november december'.split(' ')

/**
 * Whether the note on a time says it isn't held on that date: "first Friday", "2nd/4th of the
 * month", "except the first Saturday", "July–December" or "odd months" (January, March…). Anything
 * else, such as "school year", can't be worked out, so the time stays, with its note.
 */
export function ruledOut(note: string | undefined, when: Date): boolean {
  const text = note?.toLowerCase() ?? ''
  const isWeek = (words: string) =>
    ORDINALS[Math.ceil(when.getDate() / 7) - 1].some((w) => words.includes(w))
  const [, except, week] =
    text.match(/^(except the )?(first|second|third|fourth|fifth) \w+day\b/) ?? []
  if (week) return except ? isWeek(week) : !isWeek(week)
  const weeks = text.match(/^((?:1st|2nd|3rd|4th|5th)(?:\/|, | and )?)+(?= of the month)/)?.[0]
  if (weeks) return !isWeek(weeks)
  const months = text.match(/^(odd|even) months\b/)?.[1]
  if (months) return (when.getMonth() % 2 === 0) !== (months === 'odd')
  const [from, to] = (text.match(/^([a-z]+)–([a-z]+)$/) ?? [])
    .slice(1)
    .map((m) => MONTHS.indexOf(m))
  if (from === undefined || from < 0 || to < 0) return false
  const month = when.getMonth()
  return from <= to ? month < from || month > to : month < from && month > to
}

/**
 * Occurrences of weekly entries from `now` over the next 7 days, soonest first, leaving out those
 * their own note rules out (unless that leaves none).
 */
function upcoming<T extends { day: (typeof DAYS)[number]; note?: string }>(
  entries: T[],
  now: Date,
  start: (e: T) => string,
  end?: (e: T) => string | undefined,
): (T & { when: Date; dayLabel: DayLabel; inProgress: boolean })[] {
  const out: (T & { when: Date; dayLabel: DayLabel; inProgress: boolean })[] = []
  for (let offset = 0; offset <= 7; offset++) {
    const dow = (now.getDay() + offset) % 7
    for (const e of entries) {
      if (DAYS.indexOf(e.day) !== dow) continue
      const when = at(now, offset, start(e))
      const finish = end?.(e)
      const endsAt = finish ? at(now, offset, finish) : when
      const inProgress = when < now && now < endsAt
      if (when >= now || inProgress)
        out.push({ ...e, when, dayLabel: labelFor(offset, when), inProgress })
    }
  }
  const held = out.filter((e) => !ruledOut(e.note, e.when))
  return (held.length ? held : out).sort((a, b) => a.when.getTime() - b.when.getTime())
}

/** The next Mass at or after `now` (a Mass starting this minute still counts). */
export function nextMass(schedule: ParishSchedule | undefined, now: Date): NextMass | null {
  if (!schedule?.masses.length) return null
  const first = upcoming(schedule.masses, now, (m) => m.time)[0]
  if (!first) return null
  const { inProgress: _inProgress, ...rest } = first
  return rest
}

/** The next confession time, or the one going on now (`inProgress`). */
export function nextConfession(
  schedule: ParishSchedule | undefined,
  now: Date,
): NextConfession | null {
  if (!schedule?.confessions.length) return null
  return (
    upcoming(
      schedule.confessions,
      now,
      (c) => c.start,
      (c) => c.end,
    )[0] ?? null
  )
}

/** The first holy day of obligation on or after `todayISO`, with the parish's times for it. */
export function nextHolyDay(
  holyDays: HolyDay[],
  todayISO: string,
  schedule?: ParishSchedule,
): NextHolyDay | null {
  const h = holyDays.find((d) => d.obligation && d.date >= todayISO)
  if (!h) return null
  return { ...h, masses: schedule?.holyDayMasses ?? [], parishNote: schedule?.holyDayNote }
}
