import { NextResponse } from 'next/server'
import { z } from 'zod'
import { publicQuestion } from '@/lib/quiz/bank'
import { pickLearn } from '@/lib/quiz/learn'
import { CATEGORY_IDS, DIFFICULTIES, LEARN_LENGTHS } from '@/lib/quiz/meta'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }
const Body = z.object({
  categories: z
    .array(z.enum(CATEGORY_IDS))
    .min(1)
    .max(CATEGORY_IDS.length)
    .refine(c => new Set(c).size === c.length),
  difficulty: z.enum(DIFFICULTIES),
  count: z.union(LEARN_LENGTHS.map(n => z.literal(n))),
})

/**
 * POST /api/quiz/learn {categories, difficulty, count} → random questions for Learn, without
 * answers. Each answer is marked by /api/quiz/check, as in the Daily Quiz.
 */
export async function POST(req: Request) {
  let body: z.infer<typeof Body>
  try {
    body = Body.parse(await req.json())
  } catch {
    return NextResponse.json(
      { error: 'Send one or more categories, a difficulty and a length of 5, 10, 15 or 20.' },
      { status: 400, headers: NO_STORE },
    )
  }
  const questions = pickLearn(body.categories, body.difficulty, body.count).map(publicQuestion)
  return NextResponse.json({ questions }, { headers: NO_STORE })
}
