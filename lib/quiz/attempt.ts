import type { Marked } from '@/lib/quiz/meta'

// Unit 24: the visitor's Daily Quiz attempt, kept in localStorage.dailyQuiz (only the
// latest day). Each answer keeps the question's text so a finished result can be shown
// again without the server, and an answered question can't be answered again.

export const ATTEMPT_KEY = 'dailyQuiz'

export type Answered = Marked & { id: string; choice: number; question: string; options: string[] }
export type Attempt = { date: string; ids: string[]; answers: Answered[] }

const isStr = (v: unknown): v is string => typeof v === 'string'
const isIndex = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 3

function parseAnswer(v: unknown): Answered | null {
  if (!v || typeof v !== 'object') return null
  const a = v as Record<string, unknown>
  if (!isStr(a.id) || !isStr(a.question) || !isStr(a.explanation) || !isStr(a.source)) return null
  if (!isIndex(a.choice) || !isIndex(a.answer) || typeof a.correct !== 'boolean') return null
  if (!Array.isArray(a.options) || a.options.length !== 4 || !a.options.every(isStr)) return null
  return {
    id: a.id,
    choice: a.choice,
    answer: a.answer,
    correct: a.choice === a.answer,
    question: a.question,
    options: a.options,
    explanation: a.explanation,
    source: a.source,
    ...(isStr(a.link) ? { link: a.link } : {}),
    ...(isStr(a.context) ? { context: a.context } : {}),
  }
}

/** A stored attempt, or null if it is missing or malformed. */
export function parseAttempt(raw: unknown): Attempt | null {
  if (!raw || typeof raw !== 'object') return null
  const a = raw as Record<string, unknown>
  if (!isStr(a.date) || !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) return null
  if (!Array.isArray(a.ids) || a.ids.length !== 5 || !a.ids.every(isStr)) return null
  if (!Array.isArray(a.answers) || a.answers.length > 5) return null
  const answers: Answered[] = []
  for (const [i, v] of a.answers.entries()) {
    const ans = parseAnswer(v)
    if (!ans || ans.id !== a.ids[i]) return null
    answers.push(ans)
  }
  return { date: a.date, ids: a.ids, answers }
}

export function score(answers: readonly Answered[]): number {
  return answers.filter((a) => a.correct).length
}

/** Today's attempt from storage, if it belongs to this date and quiz (or is already finished). */
export function attemptFor(
  stored: Attempt | null,
  date: string,
  ids: readonly string[],
): Attempt | null {
  if (!stored || stored.date !== date) return null
  const same = stored.ids.length === ids.length && stored.ids.every((id, i) => id === ids[i])
  // A deploy that changed today's questions keeps a finished result, and restarts an unfinished one.
  if (same || stored.answers.length === stored.ids.length) return stored
  return null
}
