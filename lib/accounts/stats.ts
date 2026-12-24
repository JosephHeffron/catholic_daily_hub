import { bookOf, mark, questionById } from '@/lib/quiz/bank'
import {
  addAnswers,
  addDaily,
  NO_STATS,
  statsView,
  type MarkedAnswer,
  type QuizStats,
  type StatsView,
} from '@/lib/quiz/stats'
import { storeGet, storeSet } from '@/lib/store'
import { addDays, toISODate, todayInZone } from '@/lib/utils/date'
import { statsKey } from './accounts'

// Unit 123: a member's quiz stats, one record each (`stats:<id>`), deleted with the account.
// Each finished quiz costs one read and one write. SERVER ONLY.

export type Choice = { id: string; choice: number }
export type FinishedQuiz = { answers: Choice[]; date?: string }

const load = async (id: string) => (await storeGet<QuizStats>(statsKey(id))) ?? NO_STATS

/** The answers as the server marks them, so the browser's word isn't taken. Null for a bad id. */
function marked(answers: readonly Choice[]): MarkedAnswer[] | null {
  const list = answers.map(({ id, choice }) => {
    const q = questionById(id)
    return (
      q && {
        category: q.category,
        level: q.level,
        book: bookOf(q),
        correct: mark(q, choice).correct,
      }
    )
  })
  return list.every((a) => a !== null) ? list : null
}

/**
 * Counts a finished quiz. With `date` it is that day's Daily Quiz, which counts once: today's, or
 * yesterday's for one finished just before midnight. False if it can't be counted.
 */
export async function recordQuiz(id: string, quiz: FinishedQuiz): Promise<boolean> {
  const answers = marked(quiz.answers)
  if (!answers) return false
  const today = todayInZone()
  const { date } = quiz
  if (date === undefined) {
    await storeSet(statsKey(id), addAnswers(await load(id), answers))
    return true
  }
  if (![today, addDays(today, -1)].map(toISODate).includes(date)) return false
  const next = addDaily(await load(id), date, answers, toISODate(today))
  if (next) await storeSet(statsKey(id), next)
  return true
}

export const quizStats = async (id: string): Promise<StatsView> =>
  statsView(await load(id), toISODate(todayInZone()))
