import { oneLine, plainText } from '@/lib/contribute/rules'

// Unit 125: what may be written on the question board (/questions). Pure and safe in client
// components, so the form and the server (app/api/account/board) check the same rules.

export const MAX = { title: 200, text: 5000, reply: 2000 } as const

export type ThreadKind = 'question' | 'post'
export type Kind = ThreadKind | 'reply'
/** Waits for the owner; on the board; or taken off it (or never let on) by the owner. */
export type EntryStatus = 'waiting' | 'shown' | 'hidden'

/** Something on the board, as everyone sees it. Always plain text. */
export type PublicEntry = {
  id: string
  kind: Kind
  /** The question itself, or a post's title. Empty for a reply. */
  title: string
  text: string
  /** The username, or DELETED. */
  by: string
  /** ISO time it appeared. */
  at: string
}
/** One line of the list. `text` is only its beginning. */
export type ThreadLine = PublicEntry & { replies: number }
export type BoardPage = { threads: ThreadLine[]; more: boolean }
export type ThreadView = { thread: PublicEntry; replies: PublicEntry[] }

/** What a member sees of what they wrote. `thread` is where it stands. */
export type MyEntry = {
  id: string
  kind: Kind
  thread: string
  words: string
  at: string
  status: EntryStatus
}
/** What the owner sees of something that waits or was reported. */
export type OwnerEntry = PublicEntry & {
  /** For a reply: what it answers. */
  to?: { id: string; title: string }
  reports: number
}
export type OwnerBoard = { waiting: OwnerEntry[]; reported: OwnerEntry[] }

/** Shown for someone who deleted their account. No username has a space, so none can copy it. */
export const DELETED = 'Deleted member'

/** The beginning of a text, for lists, cut between words. */
export function beginning(text: string, max = 200): string {
  const line = oneLine(text)
  if (line.length <= max) return line
  const cut = line.slice(0, max)
  return `${cut.slice(0, cut.lastIndexOf(' ') > max / 2 ? cut.lastIndexOf(' ') : max)}…`
}

export type Draft = { kind: Kind; title: string; text: string }

export const tidyDraft = ({ kind, title, text }: Draft): Draft => ({
  kind,
  title: kind === 'reply' ? '' : oneLine(title),
  text: plainText(text),
})

/** What is wrong with something tidied, in words for the visitor, or null. */
export function draftProblem({
  kind,
  title,
  text,
}: Draft): { message: string; field: 'title' | 'text' } | null {
  if (kind === 'reply') return text ? null : { field: 'text', message: 'Write your reply first.' }
  if (!title)
    return {
      field: 'title',
      message: kind === 'question' ? 'Write your question.' : 'Give your post a title.',
    }
  // A question may say everything in its title.
  return kind === 'post' && !text ? { field: 'text', message: 'Write your post.' } : null
}
