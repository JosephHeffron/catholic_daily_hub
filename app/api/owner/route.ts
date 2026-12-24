import { z } from 'zod'
import {
  dismissReset,
  findMember,
  letPost,
  makeTemporaryPassword,
  members,
  resetRequests,
  setBlocked,
  usernames,
} from '@/lib/accounts/accounts'
import { guarded, readBody, refuse, reply, signedInOwner } from '@/lib/accounts/http'
import { approve, dropFromOwner, entry, hide, ID } from '@/lib/board/posts'
import { ownerBoard } from '@/lib/board/view'
import { linesOf, type Waiting } from '@/lib/contribute/rules'
import { decide, waiting, waitingCount, waitingOne } from '@/lib/contribute/sent'
import {
  idOf,
  publishedTimes,
  publishTimes,
  shownChurches,
  takeDownTimes,
} from '@/lib/contribute/times'
import { toISODate, todayInZone } from '@/lib/utils/date'

export const dynamic = 'force-dynamic'

const Id = z.string().regex(/^u[0-9a-f]{18}$/)
const SentId = z.string().regex(/^s[0-9a-f]{18}$/)
const Body = z.discriminatedUnion('do', [
  z.object({ do: z.literal('temporary-password'), id: Id }),
  z.object({ do: z.literal('dismiss-reset'), id: Id }),
  z.object({ do: z.literal('block'), id: Id }),
  z.object({ do: z.literal('unblock'), id: Id }),
  z.object({ do: z.literal('find'), who: z.string().min(1).max(300) }),
  z.object({ do: z.literal('approve'), id: SentId }),
  z.object({ do: z.literal('decline'), id: SentId }),
  z.object({ do: z.literal('take-down'), id: z.string().min(1).max(200) }),
  z.object({ do: z.enum(['show-post', 'hide-post', 'keep-post']), id: z.string().regex(ID) }),
])

const notOwner = () => refuse('Only the site’s owner can open this page.', 403)
const gone = () => refuse('That account no longer exists, or can’t be changed.', 404)

/** What members sent in, each beside what the table shows now. */
async function sentIn(): Promise<Waiting[]> {
  const list = await waiting()
  if (!list.length) return []
  const [names, churches] = await Promise.all([usernames(list.map((s) => s.by)), shownChurches()])
  return list.map(({ id, title, at, by, body }) => {
    const church = body.kind === 'times' && churches.find((c) => c.id === idOf(body))
    return {
      id,
      title,
      at,
      by: names.get(by) ?? 'Deleted member',
      body,
      ...(body.kind === 'times'
        ? { now: church ? { ...linesOf(church), website: church.website } : null }
        : {}),
    }
  })
}

/** GET /api/owner → what waits for the owner, what they approved, and the newest members. */
export const GET = (req: Request) =>
  guarded(async () => {
    if (!(await signedInOwner(req))) return notOwner()
    const [resets, list, sent, sentTotal, published, board] = await Promise.all([
      resetRequests(),
      members(),
      sentIn(),
      waitingCount(),
      publishedTimes(),
      ownerBoard(),
    ])
    return reply({ resets, members: list, sent, sentTotal, published, board })
  })

/** POST /api/owner {do, id | who} → one action on a member's account or what they sent in. */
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
      case 'approve':
      case 'decline': {
        const sent = await waitingOne(body.id)
        if (!sent) return refuse('That is no longer waiting.', 404)
        let shown = ''
        if (body.do === 'approve' && sent.body.kind === 'times') {
          // The day it was sent, on the site's own calendar.
          shown = await publishTimes(
            sent.body,
            toISODate(todayInZone(undefined, new Date(sent.at))),
          )
          if (shown === 'gone')
            return refuse('That church is no longer in the table, so its times can’t be shown.')
        }
        await decide(sent, body.do === 'approve' ? 'approved' : 'declined')
        return reply({ ok: true, shown })
      }
      case 'take-down':
        await takeDownTimes(body.id)
        return reply({ ok: true })
      case 'show-post':
      case 'hide-post':
      case 'keep-post': {
        const post = await entry(body.id)
        const from = { 'show-post': 'waiting', 'keep-post': 'shown', 'hide-post': post?.status }
        if (!post || post.status === 'hidden' || post.status !== from[body.do])
          return refuse('That is no longer there.', 404)
        if (body.do === 'show-post') {
          await approve(post)
          await letPost(post.by)
        } else if (body.do === 'hide-post') await hide(post)
        else await dropFromOwner(post.id)
        return reply({ ok: true })
      }
      default: {
        const member = await setBlocked(body.id, body.do === 'block')
        return member ? reply({ member }) : gone()
      }
    }
  })
