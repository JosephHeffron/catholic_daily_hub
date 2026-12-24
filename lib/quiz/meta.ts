// Units 24–25: quiz names and types that are safe in client components (no answers here;
// the questions themselves are in lib/quiz/bank.ts, which is server only).

export const CATEGORY_IDS = [
  'bible',
  'prayers',
  'history',
  'saints',
  'miracles',
  'geography',
  'latin',
  'teaching',
] as const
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

export const isCategoryId = (v: unknown): v is CategoryId =>
  (CATEGORY_IDS as readonly unknown[]).includes(v)

export function categoryLabel(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id
}

/** Level 1 is easy, 5 very hard; the daily quiz asks one of each, in order. */
export const LEVEL_LABELS = [
  'Easy',
  'Easy to moderate',
  'Moderate',
  'Difficult',
  'Very difficult',
] as const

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

/** Learn's quiz lengths. */
export const LEARN_LENGTHS = [5, 10, 15, 20] as const
export type LearnLength = (typeof LEARN_LENGTHS)[number]

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  mixed: 'Mixed',
}

/** A book of the Bible with enough questions for a quiz of its own (Phase 6). */
export type QuizBook = { slug: string; name: string; drName?: string; count: number }

/** Learn's choices (validated again on the server by lib/quiz/learn.ts). With `book`, the
 *  quiz is on that book of the Bible alone and the categories are ignored. */
export type LearnSettings = {
  categories: CategoryId[]
  length: LearnLength
  difficulty: Difficulty
  book?: string
}

const BOOK_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const DEFAULT_SETTINGS: LearnSettings = {
  categories: [...CATEGORY_IDS],
  length: 10,
  difficulty: 'mixed',
}

/** Stored settings, or the defaults if they are missing or malformed. */
export function parseSettings(raw: unknown): LearnSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_SETTINGS
  const s = raw as Record<string, unknown>
  const categories = Array.isArray(s.categories)
    ? CATEGORY_IDS.filter((id) => (s.categories as unknown[]).includes(id))
    : []
  const length = (LEARN_LENGTHS as readonly unknown[]).includes(s.length)
    ? (s.length as LearnLength)
    : DEFAULT_SETTINGS.length
  const difficulty = (DIFFICULTIES as readonly unknown[]).includes(s.difficulty)
    ? (s.difficulty as Difficulty)
    : DEFAULT_SETTINGS.difficulty
  const book = typeof s.book === 'string' && BOOK_SLUG.test(s.book) ? s.book : undefined
  return {
    categories: categories.length ? categories : DEFAULT_SETTINGS.categories,
    length,
    difficulty,
    ...(book ? { book } : {}),
  }
}

// A member's quiz stats (lib/quiz/stats.ts, components/QuizStats.tsx).

/** Only a subject's newest answers count, so the figures show how someone is doing now. */
export const RECENT = 40
/** Fewer answers than this say too little: two lucky guesses aren't a strength. */
export const ENOUGH = 10
/** The percentage from which a subject is a strength; below it, it is worth practicing. */
export const STRONG = 75
/** How many days of daily scores are kept and shown. */
export const DAILY_DAYS = 30
