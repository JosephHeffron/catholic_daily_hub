import { NextResponse } from 'next/server'
import { LearnSettingsSchema, pickLearn } from '@/lib/quiz/learn'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }

/**
 * POST /api/learn {categories, length, difficulty, book?} → a random set of questions, without
 * answers. Each choice is then marked by /api/quiz/check.
 */
export async function POST(req: Request) {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    raw = null
  }
  const parsed = LearnSettingsSchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          'Choose at least one category or a book of the Bible, a length of 5, 10, 15 or 20, and a difficulty.',
      },
      { status: 400, headers: NO_STORE },
    )
  }
  return NextResponse.json({ questions: pickLearn(parsed.data) }, { headers: NO_STORE })
}
