import { z } from 'zod'
import { clientIp } from '@/lib/parishes/limit'
import { checkSignIn, describe, findAccount, startSession } from '@/lib/accounts/accounts'
import { guarded, readBody, refuse, reply, signInCookie, tooMany } from '@/lib/accounts/http'
import { allowCheck, typedName } from '@/lib/accounts/limit'
import { count } from '@/lib/analytics/counts'

export const dynamic = 'force-dynamic'

const Body = z.object({ who: z.string().min(1).max(300), password: z.string().min(1).max(300) })

/** POST /api/account/signin {who, password}: `who` is a username or an email. */
export const POST = (req: Request) =>
  guarded(async () => {
    const read = await readBody(req, Body)
    if ('answer' in read) return read.answer
    const { who, password } = read.body
    if (!(await allowCheck(clientIp(req.headers), typedName(who)))) return tooMany()
    const checked = await checkSignIn(await findAccount(who), password)
    if (!checked) return refuse('That username or password isn’t right.', 401)
    if (checked.account.blocked) return refuse('This account has been blocked.', 403)
    const token = await startSession(checked.account, checked.temp)
    const me = await describe({ account: checked.account, mustChange: checked.temp })
    if (!me.owner) await count('do|sign-in')
    return reply({ account: me }, 200, signInCookie(token))
  })
