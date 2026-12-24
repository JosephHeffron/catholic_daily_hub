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
import type { Draft, EntryStatus, Kind } from './rules'

// Unit 125: what members write on the question board. SERVER ONLY.
//
//   post:<id>              a question, a post or a reply (Entry)
//   post-replies:<id>      how many replies a question or post shows. Apart from it, so that a
//                          reply arriving as the owner hides the question can't bring it back
//   board                  the questions and posts shown, by the time they appeared
//   replies:<id>           the replies shown under one, by the time they appeared
//   board-waiting          ids that wait for the owner
//   board-reported         ids that members reported
//   reports:<id>           who reported it, so that each member counts once
//   posts-by:<account>     what a member wrote, by the time they wrote it

export type Entry = {
  id: string
  kind: Kind
  /** For a reply: the question or post it answers. */
  to?: string
  /** The member's account id. */
  by: string
  /** ISO time it was written; once the owner approves it, the time it appeared. */
  at: string
  title: string
  text: string
  status: EntryStatus
}

export const REPLIES_MAX = 100
/** So that nobody can fill the free database, or the owner's page. */
export const WAITING_MAX = 300
export const WAITING_EACH = 5
const FOR_OWNER = 50
const MINE = 50

export const ID = /^p[0-9a-f]{18}$/
const postKey = (id: string) => `post:${id}`
const countKey = (id: string) => `post-replies:${id}`
const repliesKey = (id: string) => `replies:${id}`
const reportsKey = (id: string) => `reports:${id}`
const byKey = (account: string) => `posts-by:${account}`

export const entry = (id: string) => storeGet<Entry>(postKey(id))
export const entries = async (ids: string[]) =>
  (await storeGetMany<Entry>(ids.map(postKey))).filter((e): e is Entry => e !== null)

export const boardIds = (count: number) => listNewest('board', count)
export const repliesTo = async (id: string) =>
  entries(await listOldest(repliesKey(id), REPLIES_MAX * 2))
export async function replyCounts(ids: string[]): Promise<Map<string, number>> {
  const counts = await storeGetMany<number>(ids.map(countKey))
  return new Map(ids.map((id, i) => [id, counts[i] ?? 0]))
}
/** What this member wrote, newest first. */
export const writtenBy = async (account: string) => entries(await listNewest(byKey(account), MINE))

const recount = async (thread: string) =>
  storeSet(countKey(thread), await listSize(repliesKey(thread)))

async function putOnBoard({ id, to, at }: Entry): Promise<void> {
  await listAdd(to ? repliesKey(to) : 'board', Date.parse(at), id)
  if (to) await recount(to)
}
async function takeOffBoard({ id, to, status }: Entry): Promise<void> {
  if (status !== 'shown') return
  await listRemove(to ? repliesKey(to) : 'board', id)
  if (to) await recount(to)
}

/** Keeps it, on the board at once if `free`, else for the owner. Or says why not. */
export async function write(
  account: string,
  draft: Draft,
  { to, free }: { to?: string; free: boolean },
): Promise<Entry | { problem: string }> {
  if (to && (await listSize(repliesKey(to))) >= REPLIES_MAX)
    return { problem: 'This conversation is full. Please start a new question.' }
  if (!free) {
    if ((await writtenBy(account)).filter((e) => e.status === 'waiting').length >= WAITING_EACH)
      return {
        problem: 'You’ve written as much as can wait at once. Please wait for the first one.',
      }
    if ((await listSize('board-waiting')) >= WAITING_MAX)
      return {
        problem: 'A lot is waiting to be checked right now. Please try again in a few days.',
      }
  }
  const now = Date.now()
  const made: Entry = {
    id: `p${randomBytes(9).toString('hex')}`,
    ...draft,
    ...(to ? { to } : {}),
    by: account,
    at: new Date(now).toISOString(),
    status: free ? 'shown' : 'waiting',
  }
  await storeSet(postKey(made.id), made)
  await listAdd(byKey(account), now, made.id)
  if (free) await putOnBoard(made)
  else await listAdd('board-waiting', now, made.id)
  return made
}

/** Deletes it for good, with its replies. */
export async function remove(e: Entry): Promise<void> {
  const replies = e.to ? [] : await listNewest(repliesKey(e.id), REPLIES_MAX * 2)
  const all = [e.id, ...replies]
  await storeDelete(...all.map(postKey), ...all.map(reportsKey), countKey(e.id), repliesKey(e.id))
  await takeOffBoard(e)
  await listRemove(byKey(e.by), e.id)
  await dropFromOwner(e.id)
}

/** Flags it for the owner. A member counts once, even after the owner decided to keep it. */
export async function report(e: Entry, account: string): Promise<void> {
  if ((await listNewest(reportsKey(e.id), 1000)).includes(account)) return
  await listAdd(reportsKey(e.id), Date.now(), account)
  await listAdd('board-reported', Date.now(), e.id)
}

// ——— For the owner (/owner) ———

export const waitingIds = () => listOldest('board-waiting', FOR_OWNER)
export const reportedIds = () => listOldest('board-reported', FOR_OWNER)
export const reportCount = (id: string) => listSize(reportsKey(id))
export async function forOwnerCount(): Promise<number> {
  const [waiting, reported] = await Promise.all([
    listSize('board-waiting'),
    listSize('board-reported'),
  ])
  return waiting + reported
}

/** Takes it off the owner's lists; it stays as it is. */
export async function dropFromOwner(id: string): Promise<void> {
  await listRemove('board-waiting', id)
  await listRemove('board-reported', id)
}

/** Puts something that waited on the board, dated now. */
export async function approve(e: Entry): Promise<void> {
  const shown: Entry = { ...e, status: 'shown', at: new Date().toISOString() }
  if (await storeSet(postKey(e.id), shown, { onlyExisting: true })) await putOnBoard(shown)
  await dropFromOwner(e.id)
}

/** Takes it off the board, or never lets it on. Only its writer still sees that it was written. */
export async function hide(e: Entry): Promise<void> {
  await storeSet(postKey(e.id), { ...e, status: 'hidden' }, { onlyExisting: true })
  await takeOffBoard(e)
  await dropFromOwner(e.id)
}

/**
 * When an account is deleted or blocked: removes what it wrote that nobody else can see. What is on
 * the board stays, without a name (deleted), or isn't shown while the account is blocked: see
 * lib/board/view.ts.
 */
export async function forgetUnshown(account: string): Promise<void> {
  const ids = await listNewest(byKey(account), 100_000)
  for (let i = 0; i < ids.length; i += 100) {
    const unseen = (await entries(ids.slice(i, i + 100))).filter((e) => e.status !== 'shown')
    for (const e of unseen) {
      await storeDelete(postKey(e.id), reportsKey(e.id))
      await dropFromOwner(e.id)
      await listRemove(byKey(account), e.id)
    }
  }
}
export const forgetWriter = (account: string) => storeDelete(byKey(account))
