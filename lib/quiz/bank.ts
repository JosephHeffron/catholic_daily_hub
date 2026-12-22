import { z } from 'zod'
import data from '@/data/quiz.json'
import { BOOKS, bookBySlug } from '@/lib/bible/books'
import {
  CATEGORY_IDS,
  DIFFICULTY_LEVELS,
  type CategoryId,
  type Difficulty,
  type Marked,
  type PublicQuestion,
  type QuizBook,
} from '@/lib/quiz/meta'

// Units 24–25: the one question bank shared by the Daily Quiz (/quiz) and Learn (/learn).
// Questions live in data/quiz.json; adding one there needs no code change.
// SERVER ONLY: this module holds the answers. Client components import lib/quiz/meta.ts;
// pages pass `publicQuestion`s, and /api/quiz/check marks an answer.

export const QuestionSchema = z.object({
  id: z.string().regex(/^[a-z]+-[a-z0-9]+(?:-[a-z0-9]+)*$/),
  category: z.enum(CATEGORY_IDS),
  level: z.number().int().min(1).max(5),
  question: z.string().min(10),
  options: z.array(z.string().min(1)).length(4),
  answer: z.number().int().min(0).max(3),
  explanation: z.string().min(10),
  source: z.string().min(2),
  link: z
    .string()
    .regex(/^(\/[a-z0-9/-]*|https:\/\/\S+)$/)
    .optional(),
  context: z.string().optional(),
})
export type Question = z.infer<typeof QuestionSchema> & { category: CategoryId }

export const QUESTIONS = data.questions as Question[]
const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]))

export function questionById(id: string): Question | null {
  return BY_ID.get(id) ?? null
}

export function publicQuestion(q: Question): PublicQuestion {
  return {
    id: q.id,
    category: q.category,
    level: q.level,
    question: q.question,
    options: q.options,
  }
}

export function mark(q: Question, choice: number): Marked {
  return {
    correct: choice === q.answer,
    answer: q.answer,
    explanation: q.explanation,
    source: q.source,
    ...(q.link ? { link: q.link } : {}),
    ...(q.context ? { context: q.context } : {}),
  }
}

export function byFilter(categories: readonly CategoryId[], difficulty: Difficulty): Question[] {
  const levels = DIFFICULTY_LEVELS[difficulty]
  return QUESTIONS.filter((q) => categories.includes(q.category) && levels.includes(q.level))
}

// Phase 6: quizzes on one book of the Bible. A question belongs to the book its `link`
// points into (/bible/<slug>/<chapter>), whatever its category, so the JSON needs no new field.

/** A book is offered on its own once it has this many questions. */
export const BOOK_QUIZ_MIN = 20

const BOOK_LINK = /^\/bible\/([a-z0-9-]+)\/\d+$/

/** The slug of the book the question is about, or null. */
export function bookOf(q: Question): string | null {
  const slug = BOOK_LINK.exec(q.link ?? '')?.[1]
  return slug && bookBySlug(slug) ? slug : null
}

/** The book's questions at the difficulty's levels. */
export function byBook(slug: string, difficulty: Difficulty): Question[] {
  const levels = DIFFICULTY_LEVELS[difficulty]
  return QUESTIONS.filter((q) => bookOf(q) === slug && levels.includes(q.level))
}

/** The books with enough questions for a quiz of their own, in Bible order. */
let quizBookList: QuizBook[] | null = null
export function quizBooks(): QuizBook[] {
  return (quizBookList ??= countBooks())
}

function countBooks(): QuizBook[] {
  const counts = new Map<string, number>()
  for (const q of QUESTIONS) {
    const slug = bookOf(q)
    if (slug) counts.set(slug, (counts.get(slug) ?? 0) + 1)
  }
  return BOOKS.filter((b) => (counts.get(b.slug) ?? 0) >= BOOK_QUIZ_MIN).map((b) => ({
    slug: b.slug,
    name: b.name,
    ...(b.drName ? { drName: b.drName } : {}),
    count: counts.get(b.slug) ?? 0,
  }))
}

export function isQuizBook(slug: string): boolean {
  return quizBooks().some((b) => b.slug === slug)
}
