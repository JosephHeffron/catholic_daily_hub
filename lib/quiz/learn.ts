import { z } from 'zod'
import { byFilter, publicQuestion } from '@/lib/quiz/bank'
import { CATEGORY_IDS, DIFFICULTIES, LEARN_LENGTHS, type LearnLength, type LearnSettings, type PublicQuestion } from '@/lib/quiz/meta'

// Unit 25: Learn's random quizzes. SERVER ONLY (it reads the bank); the browser gets
// `publicQuestion`s and marks each answer with /api/quiz/check.

export const LearnSettingsSchema = z.object({
  categories: z
    .array(z.enum(CATEGORY_IDS))
    .min(1)
    .max(CATEGORY_IDS.length)
    .transform(list => [...new Set(list)]),
  length: z
    .number()
    .refine((n): n is LearnLength => (LEARN_LENGTHS as readonly number[]).includes(n)),
  difficulty: z.enum(DIFFICULTIES),
})

/** Up to `length` random questions matching the settings, with no answers. */
export function pickLearn(settings: LearnSettings, random: () => number = Math.random): PublicQuestion[] {
  const pool = byFilter(settings.categories, settings.difficulty)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, settings.length).map(publicQuestion)
}
