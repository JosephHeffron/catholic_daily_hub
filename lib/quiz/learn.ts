import { z } from 'zod'
import { byBook, byFilter, isQuizBook, publicQuestion } from '@/lib/quiz/bank'
import {
  CATEGORY_IDS,
  DIFFICULTIES,
  LEARN_LENGTHS,
  type LearnLength,
  type LearnSettings,
  type PublicQuestion,
} from '@/lib/quiz/meta'

// Unit 25: Learn's random quizzes. SERVER ONLY (it reads the bank); the browser gets
// `publicQuestion`s and marks each answer with /api/quiz/check.
// Phase 6: with `book`, the quiz is on one book of the Bible and the categories are ignored.

export const LearnSettingsSchema = z
  .object({
    categories: z
      .array(z.enum(CATEGORY_IDS))
      .max(CATEGORY_IDS.length)
      .transform((list) => [...new Set(list)]),
    length: z
      .number()
      .refine((n): n is LearnLength => (LEARN_LENGTHS as readonly number[]).includes(n)),
    difficulty: z.enum(DIFFICULTIES),
    book: z.string().refine(isQuizBook).optional(),
  })
  .refine((s) => s.book !== undefined || s.categories.length > 0)

/** Up to `length` random questions matching the settings, with no answers. */
export function pickLearn(
  settings: LearnSettings,
  random: () => number = Math.random,
): PublicQuestion[] {
  const pool = settings.book
    ? byBook(settings.book, settings.difficulty)
    : byFilter(settings.categories, settings.difficulty)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, settings.length).map(publicQuestion)
}
