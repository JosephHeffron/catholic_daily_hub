import { z } from 'zod'
import { isOwner } from '@/lib/accounts/accounts'
import { guarded, readBody, refuse, reply, signedIn, tooMany } from '@/lib/accounts/http'
import { allowQuiz } from '@/lib/accounts/limit'
import { quizStats, recordQuiz } from '@/lib/accounts/stats'
import { count } from '@/lib/analytics/counts'
import { LEARN_LENGTHS } from '@/lib/quiz/meta'
import { SCORE_MARKS } from '@/lib/quiz/share'

export const dynamic = 'force-dynamic'

const Body = z
  .object({
    /** The day, for the Daily Quiz. */
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    answers: z
      .array(z.object({ id: z.string().min(1).max(100), choice: z.number().int().min(0).max(3) }))
      .min(1)
      .max(Math.max(...LEARN_LENGTHS))
      .refine((list) => new Set(list.map((a) => a.id)).size === list.length),
  })
  .refine((b) => b.date === undefined || b.answers.length === SCORE_MARKS)

/** GET /api/account/stats → the signed-in member's quiz stats. */
export const GET = (req: Request) =>
  guarded(async () => {
    const me = await signedIn(req)
    if (!me || me.mustChange) return refuse('Please sign in again.', 401)
    return reply(await quizStats(me.account.id))
  })

/** POST /api/account/stats {date?, answers: [{id, choice}]} → counts a finished quiz. */
export const POST = (req: Request) =>
  guarded(async () => {
    const read = await readBody(req, Body)
    if ('answer' in read) return read.answer
    const me = await signedIn(req)
    if (!me || me.mustChange) return refuse('Please sign in again.', 401)
    if (!(await allowQuiz(me.account.id))) return tooMany()
    if (!(await recordQuiz(me.account.id, read.body))) return refuse('This quiz can’t be counted.')
    if (!isOwner(me.account)) await count('do|quiz')
    return reply({ ok: true })
  })
