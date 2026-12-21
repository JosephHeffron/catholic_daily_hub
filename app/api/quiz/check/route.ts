import { NextResponse } from 'next/server'
import { z } from 'zod'
import { mark, questionById } from '@/lib/quiz/bank'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }
const Body = z.object({ id: z.string().min(1).max(100), choice: z.number().int().min(0).max(3) })

/**
 * POST /api/quiz/check {id, choice} → whether the choice is right, the right answer and the
 * explanation. The quiz pages never send answers to the browser before this call.
 */
export async function POST(req: Request) {
  let body: z.infer<typeof Body>
  try {
    body = Body.parse(await req.json())
  } catch {
    return NextResponse.json(
      { error: 'Send a question id and a choice from 0 to 3.' },
      { status: 400, headers: NO_STORE },
    )
  }
  const q = questionById(body.id)
  if (!q)
    return NextResponse.json({ error: 'No such question.' }, { status: 404, headers: NO_STORE })
  return NextResponse.json(mark(q, body.choice), { headers: NO_STORE })
}
