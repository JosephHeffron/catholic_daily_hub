import { z } from 'zod'

// What the extractor asks Claude to return. Every field is required (nullable where it may
// be missing) so the structured-output schema stays simple; times are checked again after.

export const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const
const Day = z.enum(DAYS)
const Time = z.string().describe('24-hour time, HH:MM, e.g. "17:30"')
const Note = z.string().nullable().describe('Short note in a few words, or null')

export const ModelScheduleSchema = z.object({
  masses: z
    .array(
      z.object({
        day: Day,
        time: Time,
        vigil: z
          .boolean()
          .describe('true only for a Saturday evening Mass that fulfils the Sunday obligation'),
        language: z
          .string()
          .nullable()
          .describe('Language if not English, e.g. "Spanish", else null'),
        note: Note.describe('e.g. "Chapel", "Latin (Extraordinary Form)", "Summer only", or null'),
      }),
    )
    .describe('Regular weekly Masses. One entry per day and time.'),
  confessions: z
    .array(z.object({ day: Day, start: Time, end: Time.nullable(), note: Note }))
    .describe('Regular weekly confession (reconciliation) times'),
  confessionNote: Note.describe('e.g. "Also by appointment", or null'),
  holyDayMasses: z
    .array(z.object({ time: Time, note: Note }))
    .describe('Mass times stated for holy days of obligation'),
  holyDayNote: Note.describe(
    'What the parish says about holy days, e.g. "Vigil 7 PM the evening before", or null',
  ),
  adoration: Note.describe('Eucharistic adoration times in a few words, or null'),
  officeHours: Note.describe('Parish office hours in a few words, or null'),
  confidence: z
    .enum(['high', 'medium', 'low'])
    .describe('How clearly the pages state a current weekly schedule'),
})

export type ModelSchedule = z.infer<typeof ModelScheduleSchema>

export type Mass = {
  day: (typeof DAYS)[number]
  time: string
  vigil: boolean
  language?: string
  note?: string
}
export type Confession = { day: (typeof DAYS)[number]; start: string; end?: string; note?: string }

export type ParishSchedule = {
  masses: Mass[]
  confessions: Confession[]
  confessionNote?: string
  holyDayMasses: { time: string; note?: string }[]
  holyDayNote?: string
  adoration?: string
  officeHours?: string
  confidence: 'high' | 'medium' | 'low'
}

const MAX_NOTE = 120

/** "7:30" / "07:30" / "19:30" → "07:30"/"19:30"; anything else → null. */
export function normalizeTime(t: string | null | undefined): string | null {
  const m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(t ?? '')
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return `${String(h).padStart(2, '0')}:${m[2]}`
}

function note(s: string | null | undefined): string | undefined {
  const t = s?.replace(/\s+/g, ' ').trim()
  if (!t) return undefined
  return t.length > MAX_NOTE ? `${t.slice(0, MAX_NOTE - 1)}…` : t
}

const dayIndex = (d: string) => DAYS.indexOf(d as (typeof DAYS)[number])

/** Drops entries with bad times, removes duplicates, sorts by day and time, trims notes. */
export function cleanSchedule(raw: ModelSchedule): ParishSchedule {
  const masses = new Map<string, Mass>()
  for (const m of raw.masses.slice(0, 80)) {
    const time = normalizeTime(m.time)
    if (!time || dayIndex(m.day) < 0) continue
    const key = `${m.day}-${time}-${m.language ?? ''}-${m.note ?? ''}`
    masses.set(key, {
      day: m.day,
      time,
      vigil: m.vigil && m.day === 'Saturday',
      language: note(m.language),
      note: note(m.note),
    })
  }
  const confessions = new Map<string, Confession>()
  for (const c of raw.confessions.slice(0, 40)) {
    const start = normalizeTime(c.start)
    if (!start || dayIndex(c.day) < 0) continue
    const end = normalizeTime(c.end) ?? undefined
    confessions.set(`${c.day}-${start}`, {
      day: c.day,
      start,
      end: end && end > start ? end : undefined,
      note: note(c.note),
    })
  }
  const holyDayMasses = new Map<string, { time: string; note?: string }>()
  for (const h of raw.holyDayMasses.slice(0, 20)) {
    const time = normalizeTime(h.time)
    if (time) holyDayMasses.set(`${time}-${h.note ?? ''}`, { time, note: note(h.note) })
  }
  const byDayTime =
    <T extends { day: string }>(key: (x: T) => string) =>
    (a: T, b: T) =>
      dayIndex(a.day) - dayIndex(b.day) || key(a).localeCompare(key(b))
  return {
    masses: [...masses.values()].sort(byDayTime((m) => m.time)),
    confessions: [...confessions.values()].sort(byDayTime((c) => c.start)),
    confessionNote: note(raw.confessionNote),
    holyDayMasses: [...holyDayMasses.values()].sort((a, b) => a.time.localeCompare(b.time)),
    holyDayNote: note(raw.holyDayNote),
    adoration: note(raw.adoration),
    officeHours: note(raw.officeHours),
    confidence: raw.confidence,
  }
}

/** True when the schedule has anything worth showing. */
export function hasTimes(s: ParishSchedule): boolean {
  return s.masses.length > 0 || s.confessions.length > 0 || s.holyDayMasses.length > 0
}
