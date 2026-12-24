import { randomBytes } from 'node:crypto'
import {
  listAdd,
  listNewest,
  listOldest,
  listRemove,
  listSize,
  storeDelete,
  storeGet,
  storeGetMany,
  storeSet,
} from '@/lib/store'
import type { Contribution, SentItem, SentStatus } from './rules'

// Unit 124: what members send in, kept until the owner decides. SERVER ONLY.
//
//   sent:<id>            one thing sent in (Sent); after the owner decides, for DECIDED_DAYS more
//   sent                 the ids that wait for the owner, by the time they were sent
//   sent-by:<account>    a member's ids, by the time they were sent

export type Sent = {
  id: string
  /** The member's account id. */
  by: string
  /** ISO time. */
  at: string
  title: string
  status: SentStatus
  body: Contribution
}

/** So that nobody can fill the free database, or the owner's page. */
export const WAITING_MAX = 300
export const WAITING_EACH = 20
/** How long a member can still see what became of something they sent. */
const DECIDED_DAYS = 90
const SHOWN = 50
/** How much the owner is shown at once: all of it, at its longest, would be too much to send. */
const FOR_OWNER = 50

const sentKey = (id: string) => `sent:${id}`
const byKey = (account: string) => `sent-by:${account}`

const read = async (ids: string[]) =>
  (await storeGetMany<Sent>(ids.map(sentKey))).filter((s): s is Sent => s !== null)

/** What this member sent, newest first. */
export const sentBy = async (account: string): Promise<SentItem[]> =>
  (await read(await listNewest(byKey(account), SHOWN))).map(({ id, title, at, status }) => ({
    id,
    title,
    at,
    status,
  }))

/** Keeps it for the owner, or says why not. */
export async function addSent(
  account: string,
  title: string,
  body: Contribution,
): Promise<string | null> {
  if ((await sentBy(account)).filter((s) => s.status === 'waiting').length >= WAITING_EACH)
    return 'You’ve sent in as much as we can keep at once. Please wait until some of it is checked.'
  if ((await waitingCount()) >= WAITING_MAX)
    return 'A lot is waiting to be checked right now. Please try again in a few days.'
  const id = `s${randomBytes(9).toString('hex')}`
  const now = Date.now()
  const sent: Sent = {
    id,
    by: account,
    at: new Date(now).toISOString(),
    title,
    status: 'waiting',
    body,
  }
  await storeSet(sentKey(id), sent)
  await listAdd(byKey(account), now, id)
  await listAdd('sent', now, id)
  return null
}

export const waitingCount = () => listSize('sent')

/** What has waited longest for the owner, oldest first. */
export const waiting = async (): Promise<Sent[]> => read(await listOldest('sent', FOR_OWNER))

/** One that still waits, or null. */
export async function waitingOne(id: string): Promise<Sent | null> {
  const sent = await storeGet<Sent>(sentKey(id))
  return sent?.status === 'waiting' ? sent : null
}

export async function decide(sent: Sent, status: 'approved' | 'declined'): Promise<void> {
  await storeSet(
    sentKey(sent.id),
    { ...sent, status },
    { ttl: DECIDED_DAYS * 24 * 3600, onlyExisting: true },
  )
  await listRemove('sent', sent.id)
}

/** Removes everything a member sent, when their account is deleted or blocked. */
export async function forgetSent(account: string): Promise<void> {
  const ids = await listNewest(byKey(account), 10_000)
  const waits = (await read(ids)).filter((s) => s.status === 'waiting')
  for (const { id } of waits) await listRemove('sent', id)
  await storeDelete(...ids.map(sentKey), byKey(account))
}
