import { z } from 'zod'
import { clientIp } from '@/lib/parishes/limit'
import { createAccount, deleteAccount, describe, startSession } from '@/lib/accounts/accounts'
import {
  guarded,
  readBody,
  refuse,
  reply,
  signedIn,
  signInCookie,
  signOutCookie,
  tooMany,
} from '@/lib/accounts/http'
import { allowCheck, allowSignUp } from '@/lib/accounts/limit'

export const dynamic = 'force-dynamic'

const Text = z.string().min(1).max(300)
const SignUp = z.object({
  username: Text,
  email: Text,
  password: Text,
  over13: z.literal(true),
})
const Delete = z.object({ password: Text })

/** GET /api/account → the signed-in account, or null. */
export const GET = (req: Request) =>
  guarded(async () => {
    const me = await signedIn(req)
    return reply({ account: me && (await describe(me)) })
  })

/** POST /api/account {username, email, password, over13} → makes an account and signs in. */
export const POST = (req: Request) =>
  guarded(async () => {
    const read = await readBody(req, SignUp)
    if ('answer' in read) return read.answer
    if (!(await allowSignUp(clientIp(req.headers)))) return tooMany()
    const made = await createAccount(read.body)
    if ('problem' in made) return refuse(made.problem, 400, { field: made.field })
    const account = await describe({ account: made, mustChange: false })
    return reply({ account }, 201, signInCookie(await startSession(made)))
  })

/** DELETE /api/account {password} → deletes the signed-in account. */
export const DELETE = (req: Request) =>
  guarded(async () => {
    const read = await readBody(req, Delete)
    if ('answer' in read) return read.answer
    const me = await signedIn(req)
    if (!me || me.mustChange) return refuse('Please sign in again.', 401)
    if (!(await allowCheck(clientIp(req.headers), me.account.id))) return tooMany()
    const failed = await deleteAccount(me.account, read.body.password)
    if (failed) return refuse(failed.problem, 400, { field: failed.field })
    return reply({ account: null }, 200, signOutCookie())
  })
