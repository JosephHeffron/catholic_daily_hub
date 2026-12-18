// Units 24–25: quiz names and types that are safe in client components (no answers here;
// the questions themselves are in lib/quiz/bank.ts, which is server only).

export const CATEGORY_IDS = ['bible', 'prayers', 'history', 'saints', 'miracles', 'geography', 'latin', 'teaching'] as const
export type CategoryId = (typeof CATEGORY_IDS)[number]

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'bible', label: 'Bible' },
  { id: 'prayers', label: 'Prayers' },
  { id: 'history', label: 'Church History' },
  { id: 'saints', label: 'Saints' },
  { id: 'miracles', label: 'Miracles' },
  { id: 'geography', label: 'Biblical Geography' },
  { id: 'latin', label: 'Latin' },
  { id: 'teaching', label: 'Catholic Teachings' },
]

export function categoryLabel(id: CategoryId): string {
  return CATEGORIES.find(c => c.id === id)?.label ?? id
}

/** Level 1 is easy, 5 very hard; the daily quiz asks one of each, in order. */
export const LEVEL_LABELS = ['Easy', 'Easy to moderate', 'Moderate', 'Difficult', 'Very difficult'] as const

/** What the browser sees before answering: no answer, explanation or source. */
export type PublicQuestion = {
  id: string
  category: CategoryId
  level: number
  question: string
  options: string[]
}

/** What /api/quiz/check returns once a question is answered. */
export type Marked = {
  correct: boolean
  answer: number
  explanation: string
  source: string
  link?: string
  context?: string
}

/** Learn's difficulty choices, as level ranges. */
export const DIFFICULTIES = ['easy', 'medium', 'hard', 'mixed'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]
export const DIFFICULTY_LEVELS: Record<Difficulty, number[]> = {
  easy: [1, 2],
  medium: [3],
  hard: [4, 5],
  mixed: [1, 2, 3, 4, 5],
}


export const DIFFICULTY_LABELS: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', mixed: 'Mixed' }

/** Learn's quiz lengths. */
export const LEARN_LENGTHS = [5, 10, 15, 20] as const
