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

/** The shared or copied message. The URL is separate for navigator.share and joined here for copy. */
export function shareText(score: number, total: number, isoDate: string): string {
  return (
    `I scored ${score}/${total} (${percent(score, total)}%) on the Catholic Daily Hub Quiz for ${longDate(isoDate)}!\n\n` +
    `Think you can beat my score?\n\n` +
    `Take the daily Catholic quiz:`
  )
}

export function shareMessage(score: number, total: number, isoDate: string, url: string): string {
  return `${shareText(score, total, isoDate)}\n${url}`
}
