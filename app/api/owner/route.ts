import { z } from 'zod'
import {
  dismissReset,
  findMember,
  makeTemporaryPassword,
  members,
  resetRequests,
  setBlocked,
} from '@/lib/accounts/accounts'
import { guarded, readBody, refuse, reply, signedInOwner } from '@/lib/accounts/http'

export const dynamic = 'force-dynamic'

const Id = z.string().regex(/^u[0-9a-f]{18}$/)
const Body = z.discriminatedUnion('do', [
  z.object({ do: z.literal('temporary-password'), id: Id }),
  z.object({ do: z.literal('dismiss-reset'), id: Id }),
  z.object({ do: z.literal('block'), id: Id }),
  z.object({ do: z.literal('unblock'), id: Id }),
  z.object({ do: z.literal('find'), who: z.string().min(1).max(300) }),
])

const notOwner = () => refuse('Only the site’s owner can open this page.', 403)
const gone = () => refuse('That account no longer exists, or can’t be changed.', 404)

/** GET /api/owner → what waits for the owner, and the newest members. */
export const GET = (req: Request) =>
  guarded(async () => {
    if (!(await signedInOwner(req))) return notOwner()
    const [resets, list] = await Promise.all([resetRequests(), members()])
    return reply({ resets, members: list })
  })

/** POST /api/owner {do, id | who} → one action on a member's account. */
export const POST = (req: Request) =>
  guarded(async () => {
    const read = await readBody(req, Body)
    if ('answer' in read) return read.answer
    if (!(await signedInOwner(req))) return notOwner()
    const { body } = read
    switch (body.do) {
      case 'temporary-password': {
        const made = await makeTemporaryPassword(body.id)
        return made ? reply(made) : gone()
      }
      case 'dismiss-reset':
        await dismissReset(body.id)
        return reply({ ok: true })
      case 'find':
        return reply({ member: await findMember(body.who) })
      default: {
        const member = await setBlocked(body.id, body.do === 'block')
        return member ? reply({ member }) : gone()
      }
    }
  })
