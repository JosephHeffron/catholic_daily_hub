import { BOOKS } from '@/lib/bible/books'
import {
  CATEGORIES,
  DAILY_DAYS,
  ENOUGH,
  LEVEL_LABELS,
  RECENT,
  STRONG,
  type CategoryId,
} from '@/lib/quiz/meta'
import { addDays, parseISODate, toISODate } from '@/lib/utils/date'

// Unit 123: what a member's answers say about them. Pure. lib/accounts/stats.ts keeps the
// QuizStats record; the account page (components/QuizStats.tsx) shows the StatsView.

/** At most this many strengths, and this many subjects to practice, are named. */
export const NAMED = 3

/** `marks`: the newest answers, oldest first, "1" right and "0" wrong. `total`: all ever. */
type Tally = { marks: string; total: number }
export type QuizStats = {
  subjects: Record<string, Tally>
  levels: Record<string, Tally>
  books: Record<string, Tally>
  /** The Daily Quiz's score (0–5) by date. */
  daily: Record<string, number>
}
export const NO_STATS: QuizStats = { subjects: {}, levels: {}, books: {}, daily: {} }

export type MarkedAnswer = {
  category: CategoryId
  level: number
  book: string | null
  correct: boolean
}

function count(tallies: Record<string, Tally>, key: string, correct: boolean) {
  const { marks, total } = tallies[key] ?? { marks: '', total: 0 }
  return {
    ...tallies,
    [key]: { marks: (marks + (correct ? '1' : '0')).slice(-RECENT), total: total + 1 },
  }
}

export function addAnswers(stats: QuizStats, answers: readonly MarkedAnswer[]): QuizStats {
  let { subjects, levels, books } = stats
  for (const a of answers) {
    subjects = count(subjects, a.category, a.correct)
    levels = count(levels, String(a.level), a.correct)
    if (a.book) books = count(books, a.book, a.correct)
  }
  return { ...stats, subjects, levels, books }
}

/** The dates shown, oldest first, ending with `today`. */
const lastDays = (today: string) => {
  const end = parseISODate(today) as Date
  return Array.from({ length: DAILY_DAYS }, (_, i) => toISODate(addDays(end, i + 1 - DAILY_DAYS)))
}

/** Adds a Daily Quiz, with its answers. Null if that day's is already counted. */
export function addDaily(
  stats: QuizStats,
  date: string,
  answers: readonly MarkedAnswer[],
  today: string,
): QuizStats | null {
  if (stats.daily[date] !== undefined) return null
  const oldest = lastDays(today)[0]
  const kept = Object.entries(stats.daily).filter(([d]) => d >= oldest)
  const score = answers.filter((a) => a.correct).length
  return { ...addAnswers(stats, answers), daily: { ...Object.fromEntries(kept), [date]: score } }
}

/** One row: a subject, a difficulty or a book. */
export type StatsRow = {
  id: string
  label: string
  /** Of the newest answers (`RECENT`). */
  percent: number
  /** Answers ever. */
  answered: number
  /** Whether there are enough answers (`ENOUGH`) for the percentage to mean something. */
  ready: boolean
}
export type StatsView = {
  answered: number
  strong: StatsRow[]
  practice: StatsRow[]
  subjects: StatsRow[]
  levels: StatsRow[]
  books: StatsRow[]
  daily: { date: string; score: number | null }[]
}

function row(id: string, label: string, tally: Tally | undefined): StatsRow {
  const { marks, total } = tally ?? { marks: '', total: 0 }
  const right = [...marks].filter((m) => m === '1').length
  return {
    id,
    label,
    percent: marks ? Math.round((right / marks.length) * 100) : 0,
    answered: total,
    ready: total >= ENOUGH,
  }
}

export function statsView(stats: QuizStats, today: string): StatsView {
  const subjects = CATEGORIES.map((c) => row(c.id, c.label, stats.subjects[c.id]))
  const ready = subjects.filter((s) => s.ready)
  const strongest = [...ready].sort((a, b) => b.percent - a.percent || b.answered - a.answered)
  const inOrder = strongest.concat(
    subjects.filter((s) => !s.ready).sort((a, b) => b.answered - a.answered),
  )
  return {
    answered: subjects.reduce((sum, s) => sum + s.answered, 0),
    strong: strongest.filter((s) => s.percent >= STRONG).slice(0, NAMED),
    practice: strongest
      .filter((s) => s.percent < STRONG)
      .reverse()
      .slice(0, NAMED),
    subjects: inOrder,
    levels: LEVEL_LABELS.map((label, i) => row(String(i + 1), label, stats.levels[i + 1])),
    books: BOOKS.filter((b) => stats.books[b.slug]).map((b) =>
      row(b.slug, b.name, stats.books[b.slug]),
    ),
    daily: lastDays(today).map((date) => ({ date, score: stats.daily[date] ?? null })),
  }
}
