import { authors } from '@/lib/accounts/accounts'
import {
  boardIds,
  dropFromOwner,
  entries,
  entry,
  hide,
  repliesTo,
  replyCounts,
  reportCount,
  reportedIds,
  waitingIds,
  writtenBy,
  type Entry,
} from './posts'
import {
  beginning,
  DELETED,
  type BoardPage,
  type MyEntry,
  type OwnerBoard,
  type OwnerEntry,
  type PublicEntry,
  type ThreadView,
} from './rules'

// What each reader of the question board gets to see. Nothing here gives away an account id.
// SERVER ONLY.

export const PAGE = 20
export const PAGES_MAX = 25

type Names = Awaited<ReturnType<typeof authors>>
const namesOf = (list: Entry[]) => authors(list.map((e) => e.by))

const open = (e: Entry, names: Names): PublicEntry => ({
  id: e.id,
  kind: e.kind,
  title: e.title,
  text: e.text,
  by: names.get(e.by) ?? DELETED,
  at: e.at,
})
/** On the board, and not by someone who is blocked. */
const visible = (e: Entry, names: Names) => e.status === 'shown' && names.get(e.by) !== null

/** One page of questions and posts, newest first, from page 1. */
export async function boardPage(page: number): Promise<BoardPage> {
  const ids = (await boardIds(page * PAGE + 1)).slice((page - 1) * PAGE)
  const list = await entries(ids.slice(0, PAGE))
  const [names, counts] = await Promise.all([namesOf(list), replyCounts(list.map((e) => e.id))])
  return {
    threads: list
      .filter((e) => visible(e, names))
      .map((e) => ({
        ...open(e, names),
        text: beginning(e.text),
        replies: counts.get(e.id) ?? 0,
      })),
    more: ids.length > PAGE && page < PAGES_MAX,
  }
}

/** A question or post anyone can open, or null. */
async function openThread(id: string): Promise<{ thread: Entry; names: Names } | null> {
  const thread = await entry(id)
  if (!thread || thread.kind === 'reply') return null
  const names = await namesOf([thread])
  return visible(thread, names) ? { thread, names } : null
}
export const canReplyTo = async (id: string) => (await openThread(id)) !== null

export async function threadView(id: string): Promise<ThreadView | null> {
  const found = await openThread(id)
  if (!found) return null
  const replies = await repliesTo(id)
  const names = await namesOf(replies)
  return {
    thread: open(found.thread, found.names),
    replies: replies.filter((e) => visible(e, names)).map((e) => open(e, names)),
  }
}

/** One thing just written, as others will see it. */
export const openOne = async (e: Entry) => open(e, await namesOf([e]))

export const mine = async (account: string): Promise<MyEntry[]> =>
  (await writtenBy(account)).map((e) => ({
    id: e.id,
    kind: e.kind,
    thread: e.to ?? e.id,
    words: e.title || beginning(e.text, 100),
    at: e.at,
    status: e.status,
  }))

/**
 * One of the owner's lists. What is no longer there to decide on (deleted, its question gone, or
 * its writer blocked) is taken off the list on the way.
 */
async function forOwner(ids: string[], status: Entry['status']): Promise<OwnerEntry[]> {
  if (!ids.length) return []
  const list = (await entries(ids)).filter((e) => e.status === status)
  const threads = new Map(
    (await entries([...new Set(list.flatMap((e) => e.to ?? []))])).map((t) => [t.id, t]),
  )
  const names = await namesOf(list)
  const there = list.filter(
    (e) => names.get(e.by) !== null && (!e.to || threads.get(e.to)?.status === 'shown'),
  )
  for (const id of ids) {
    if (there.some((e) => e.id === id)) continue
    const lost = list.find((e) => e.id === id && status === 'waiting')
    // A reply that waited while its question was taken down: its writer sees "Not shown".
    if (lost) await hide(lost)
    else await dropFromOwner(id)
  }
  return Promise.all(
    there.map(async (e) => ({
      ...open(e, names),
      ...(e.to ? { to: { id: e.to, title: threads.get(e.to)!.title } } : {}),
      reports: status === 'shown' ? await reportCount(e.id) : 0,
    })),
  )
}

export async function ownerBoard(): Promise<OwnerBoard> {
  const [waiting, reported] = await Promise.all([waitingIds(), reportedIds()])
  return {
    waiting: await forOwner(waiting, 'waiting'),
    reported: await forOwner(reported, 'shown'),
  }
}
