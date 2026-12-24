import { z } from 'zod'
import { guarded, readBody, refuse, reply, signedIn, tooMany } from '@/lib/accounts/http'
import { allowSend } from '@/lib/accounts/limit'
import { siteUrl } from '@/lib/config/site'
import { contributionProblem, linesOf, MAX, tidy } from '@/lib/contribute/rules'
import { addSent, sentBy } from '@/lib/contribute/sent'
import { idOf, shownChurches } from '@/lib/contribute/times'
import { DAYS } from '@/lib/parishes/days'
import { REGIONS } from '@/lib/parishes/timesTable'

export const dynamic = 'force-dynamic'

const Text = (max: number) => z.string().max(max)
const Time = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/)
const Body = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('times'),
    church: z.string().min(1).max(150).nullable(),
    details: z
      .object({
        name: Text(MAX.name),
        town: Text(MAX.town),
        region: z.enum(REGIONS),
        address: Text(MAX.address),
        website: Text(MAX.link),
      })
      .optional(),
    source: Text(MAX.link),
    masses: z
      .array(z.object({ day: z.enum(DAYS), time: Time, detail: Text(MAX.detail) }))
      .max(MAX.masses),
    confessions: z
      .array(z.object({ day: z.enum(DAYS), start: Time, end: Time, detail: Text(MAX.detail) }))
      .max(MAX.confessions),
    comment: Text(MAX.words),
  }),
  z.object({
    kind: z.literal('correction'),
    page: Text(MAX.link),
    wrong: Text(MAX.words),
    right: Text(MAX.words),
  }),
])

const signInAgain = () => refuse('Please sign in again.', 401)

/** GET /api/account/contributions → what the signed-in member sent in, and what became of it. */
export const GET = (req: Request) =>
  guarded(async () => {
    const me = await signedIn(req)
    if (!me || me.mustChange) return signInAgain()
    return reply({ sent: await sentBy(me.account.id) })
  })

/** POST /api/account/contributions (lib/contribute/rules.ts) → keeps it for the owner. */
export const POST = (req: Request) =>
  guarded(async () => {
    const read = await readBody(req, Body)
    if ('answer' in read) return read.answer
    const me = await signedIn(req)
    if (!me || me.mustChange) return signInAgain()
    const body = tidy(read.body, [req.headers.get('host') ?? '', new URL(siteUrl()).host])
    let title = ''
    let now = null
    if (body.kind === 'times') {
      const church = (await shownChurches()).find((c) => c.id === idOf(body))
      if (body.church !== null && !church)
        return refuse('That church is no longer in the table. Please choose it again.')
      now = church ? linesOf(church) : null
      const { name, town } = church ?? body.details ?? { name: '', town: '' }
      title = `Times for ${name}, ${town}`
    } else title = `A correction to ${body.page}`
    const wrong = contributionProblem(body, now)
    if (wrong) return refuse(wrong.message, 400, { field: wrong.field })
    if (!(await allowSend(me.account.id))) return tooMany()
    const full = await addSent(me.account.id, title, body)
    return full ? refuse(full, 429) : reply({ ok: true }, 201)
  })
