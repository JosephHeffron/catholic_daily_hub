import { z } from 'zod'
import { clientIp } from '@/lib/parishes/limit'
import { changePassword, describe, startSession } from '@/lib/accounts/accounts'
import {
  guarded,
  readBody,
  refuse,
  reply,
  signedIn,
  signInCookie,
  tooMany,
} from '@/lib/accounts/http'
import { allowCheck } from '@/lib/accounts/limit'

export const dynamic = 'force-dynamic'

const Body = z.object({
  current: z.string().max(300).default(''),
  next: z.string().min(1).max(300),
})

/**
 * POST /api/account/password {current, next} → a new password. It signs out everywhere else.
 * Someone who signed in with a temporary password sends no `current`.
 */
export const POST = (req: Request) =>
  guarded(async () => {
    const read = await readBody(req, Body)
    if ('answer' in read) return read.answer
    const me = await signedIn(req)
    if (!me) return refuse('Please sign in again.', 401)
    if (!(await allowCheck(clientIp(req.headers), me.account.id))) return tooMany()
    const changed = await changePassword(me, read.body.current, read.body.next)
    if ('problem' in changed) return refuse(changed.problem, 400, { field: changed.field })
    const account = await describe({ account: changed, mustChange: false })
    return reply({ account }, 200, signInCookie(await startSession(changed)))
  })
