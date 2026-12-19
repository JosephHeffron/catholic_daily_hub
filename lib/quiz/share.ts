// Unit 24: the Daily Quiz result's words, and the message people share. Pure, so it is
// unit-tested and works the same on the server and in the browser.

/** "Friday, December 18, 2026" for "2026-12-18" (a calendar day, so read in UTC). */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)))
}

export function percent(score: number, total: number): number {
  return total > 0 ? Math.round((score / total) * 100) : 0
}

/** Our own line for each daily score, 0 to 5. */
const PERFORMANCE = [
  'Every saint was once a beginner. Try again tomorrow!',
  'A start! Each day is a new chance to learn.',
  'Not bad: you are on the way.',
  'Well done: a solid grasp of the faith.',
  'Excellent! Nearly perfect.',
  'Perfect! Worthy of a Doctor of the Church.',
]

/** The line for a score out of `total`, scaled to 0–5 for quizzes of other lengths. */
export function performance(score: number, total = 5): string {
  const band = total === 5 ? score : Math.round((score / Math.max(total, 1)) * 5)
  return PERFORMANCE[Math.min(Math.max(band, 0), 5)]
}

/** The shared text: the score and one ✅ or ❌ per answer, in order (no percent, no date). */
export function shareText(answers: readonly { correct: boolean }[]): string {
  const score = answers.filter(a => a.correct).length
  return `${score}/${answers.length}\n${answers.map(a => (a.correct ? '✅' : '❌')).join('')}`
}

/** The copied message: the shared text and the link. navigator.share gets the URL separately. */
export function shareMessage(answers: readonly { correct: boolean }[], url: string): string {
  return `${shareText(answers)}\n${url}`
}

/** The Daily Quiz always asks five questions, so a shared result has five marks. */
export const SCORE_MARKS = 5

/**
 * The path a shared result links to: `/quiz/score/<date>/<marks>`, one `1` (right) or `0`
 * (wrong) per answer, so the link preview can show the score. Only the date and the marks.
 */
export function scorePath(date: string, answers: readonly { correct: boolean }[]): string {
  return `/quiz/score/${date}/${answers.map(a => (a.correct ? '1' : '0')).join('')}`
}

/** Reads a shared result's route params; null unless the date is a real day and there are five marks. */
export function parseScore(date: string, marks: string): { date: string; marks: boolean[] } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m || !new RegExp(`^[01]{${SCORE_MARKS}}$`).test(marks)) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const day = new Date(Date.UTC(y, mo - 1, d))
  if (day.getUTCFullYear() !== y || day.getUTCMonth() !== mo - 1 || day.getUTCDate() !== d) return null
  return { date, marks: [...marks].map(c => c === '1') }
}
