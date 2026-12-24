import { z } from 'zod'
import { clientIp } from '@/lib/parishes/limit'
import { askForReset } from '@/lib/accounts/accounts'
import { guarded, readBody, reply, tooMany } from '@/lib/accounts/http'
import { allowForgot } from '@/lib/accounts/limit'

export const dynamic = 'force-dynamic'

const Body = z.object({ who: z.string().min(1).max(300) })

/**
 * POST /api/account/forgot {who} → flags the account for the owner, who emails a temporary
 * password. The answer is the same whether or not there is such an account.
 */
export const POST = (req: Request) =>
  guarded(async () => {
    const read = await readBody(req, Body)
    if ('answer' in read) return read.answer
    if (!(await allowForgot(clientIp(req.headers)))) return tooMany()
    await askForReset(read.body.who)
    return reply({ ok: true })
  })
