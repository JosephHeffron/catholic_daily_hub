import { z } from 'zod'
import { mayPost } from '@/lib/accounts/accounts'
import { guarded, readBody, refuse, reply, signedIn, tooMany } from '@/lib/accounts/http'
import { allowPost, allowReport } from '@/lib/accounts/limit'
import { entry, ID, remove, report, write } from '@/lib/board/posts'
import { draftProblem, MAX, tidyDraft, type Draft } from '@/lib/board/rules'
import { canReplyTo, mine, openOne } from '@/lib/board/view'

export const dynamic = 'force-dynamic'

const Id = z.string().regex(ID)
const Body = z.discriminatedUnion('do', [
  z.object({
    do: z.literal('write'),
    kind: z.enum(['question', 'post']),
    title: z.string().max(MAX.title),
    text: z.string().max(MAX.text),
  }),
  z.object({ do: z.literal('reply'), to: Id, text: z.string().max(MAX.reply) }),
  z.object({ do: z.literal('delete'), id: Id }),
  z.object({ do: z.literal('report'), id: Id }),
])

const signInAgain = () => refuse('Please sign in again.', 401)
const gone = () => refuse('This isn’t here any more. It may have been deleted.', 404)

/** GET /api/account/board → what the signed-in member wrote, and whether others can see it. */
export const GET = (req: Request) =>
  guarded(async () => {
    const me = await signedIn(req)
    if (!me || me.mustChange) return signInAgain()
    return reply({ mine: await mine(me.account.id) })
  })

/** POST /api/account/board {do, …} → write, reply, delete one's own, or report another's. */
export const POST = (req: Request) =>
  guarded(async () => {
    const read = await readBody(req, Body)
    if ('answer' in read) return read.answer
    const me = await signedIn(req)
    if (!me || me.mustChange) return signInAgain()
    const { body } = read
    const { account } = me

    if (body.do === 'delete' || body.do === 'report') {
      const found = await entry(body.id)
      if (body.do === 'delete') {
        // Someone else's is "gone" too: only the owner takes those down (/api/owner).
        if (found?.by !== account.id) return gone()
        await remove(found)
      } else {
        if (found?.status !== 'shown') return gone()
        if (found.by === account.id) return refuse('This is your own. You can delete it instead.')
        if (!(await allowReport(account.id))) return tooMany()
        await report(found, account.id)
      }
      return reply({ ok: true })
    }

    const draft = tidyDraft(
      body.do === 'reply'
        ? ({ kind: 'reply', title: '', text: body.text } satisfies Draft)
        : { kind: body.kind, title: body.title, text: body.text },
    )
    const wrong = draftProblem(draft)
    if (wrong) return refuse(wrong.message, 400, { field: wrong.field })
    const to = body.do === 'reply' ? body.to : undefined
    if (to && !(await canReplyTo(to))) return gone()
    if (!(await allowPost(account.id))) return tooMany()
    const made = await write(account.id, draft, { to, free: mayPost(account) })
    if ('problem' in made) return refuse(made.problem, 429)
    return reply({ entry: await openOne(made), shown: made.status === 'shown' }, 201)
  })
