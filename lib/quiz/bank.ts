import { z } from 'zod'
import data from '@/data/quiz.json'
import { CATEGORY_IDS, DIFFICULTY_LEVELS, type CategoryId, type Difficulty, type Marked, type PublicQuestion } from '@/lib/quiz/meta'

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
  link: z.string().regex(/^(\/[a-z0-9/-]*|https:\/\/\S+)$/).optional(),
  context: z.string().optional(),
})
export type Question = z.infer<typeof QuestionSchema> & { category: CategoryId }

export const QUESTIONS = data.questions as Question[]
const BY_ID = new Map(QUESTIONS.map(q => [q.id, q]))

export function questionById(id: string): Question | null {
  return BY_ID.get(id) ?? null
}

export function publicQuestion(q: Question): PublicQuestion {
  return { id: q.id, category: q.category, level: q.level, question: q.question, options: q.options }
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
  return QUESTIONS.filter(q => categories.includes(q.category) && levels.includes(q.level))
}
