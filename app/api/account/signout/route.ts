import { z } from 'zod'
import { endSession } from '@/lib/accounts/accounts'
import { guarded, readBody, reply, sessionToken, signOutCookie } from '@/lib/accounts/http'

export const dynamic = 'force-dynamic'

/** POST /api/account/signout {} → ends this sign-in. */
export const POST = (req: Request) =>
  guarded(async () => {
    const read = await readBody(req, z.object({}))
    if ('answer' in read) return read.answer
    const token = sessionToken(req)
    if (token) await endSession(token)
    return reply({ account: null }, 200, signOutCookie())
  })
