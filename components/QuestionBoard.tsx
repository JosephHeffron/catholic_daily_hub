'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import AccountPanel, { Problem, useSubmit } from '@/components/AccountPanel'
import FormField from '@/components/FormField'
import { accountFlag, send, useAccount, type Answer } from '@/lib/accounts/client'
import {
  draftProblem,
  MAX,
  tidyDraft,
  type BoardPage,
  type Draft,
  type EntryStatus,
  type MyEntry,
  type PublicEntry,
  type ThreadKind,
  type ThreadView,
} from '@/lib/board/rules'

const PATH = '/api/account/board'
const link = 'text-link underline hover:no-underline'
const small = 'rounded-lg px-2 py-1 text-sm font-semibold text-link hover:bg-inset'
const threadHref = (id: string) => `/questions?id=${id}`

/**
 * /questions (Unit 125): the list, one question with its replies, the form, or what the member
 * wrote. Someone reading without an account makes no account request.
 */
export default function QuestionBoard() {
  const params = useSearchParams()
  const id = params.get('id')
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1)
  if (params.get('write')) return <AccountPanel signedIn={<Compose />} />
  if (params.get('mine')) return <AccountPanel signedIn={<Mine />} />
  if (id) return <Thread key={id} id={id} />
  return <List key={page} page={page} />
}

type Got<T> = { data: T } | { error: string }

/** Reads the board as everyone sees it. The CDN keeps each answer for a minute. */
async function read<T>(query: string): Promise<Got<T>> {
  try {
    const res = await fetch(`/api/questions${query}`)
    const data = (await res.json()) as T & { error?: string }
    return res.ok ? { data } : { error: data.error ?? 'Something went wrong. Please try again.' }
  } catch {
    return { error: 'Couldn’t reach the site. Check your connection and try again.' }
  }
}
function useBoard<T>(query: string) {
  const [got, setGot] = useState<Got<T> | null>(null)
  useEffect(() => {
    let shown = true
    void read<T>(query).then((g) => shown && setGot(g))
    return () => {
      shown = false
    }
  }, [query])
  return got
}

const when = (iso: string) => {
  const date = new Date(iso)
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
  })
}
const KIND: Record<ThreadKind, string> = { question: 'Question', post: 'Post' }
const replies = (n: number) => (n === 0 ? 'No replies yet' : n === 1 ? '1 reply' : `${n} replies`)

const Loading = () => <div className="card min-h-[16rem]" aria-busy="true" />
const Back = () => (
  <p>
    <Link href="/questions" className="more">
      <span aria-hidden="true">←</span> All questions
    </Link>
  </p>
)

function List({ page }: { page: number }) {
  const got = useBoard<BoardPage>(page > 1 ? `?page=${page}` : '')
  const flag = accountFlag.useValue()
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/questions?write=1" className="btn-primary">
          Ask or write
        </Link>
        {flag ? (
          <Link href="/questions?mine=1" className="btn-ghost">
            What you’ve written
          </Link>
        ) : null}
      </div>
      {!got ? (
        <Loading />
      ) : 'error' in got ? (
        <p role="alert" className="card p-5 sm:p-6">
          {got.error}
        </p>
      ) : got.data.threads.length ? (
        <ul className="card divide-y divide-line">
          {got.data.threads.map((t) => (
            <li key={t.id} className="space-y-1 p-5">
              <p className="eyebrow">{KIND[t.kind as ThreadKind]}</p>
              <h2 className="break-words text-xl">
                <Link href={threadHref(t.id)} className="hover:underline">
                  {t.title}
                </Link>
              </h2>
              {t.text ? <p className="break-words text-soft">{t.text}</p> : null}
              <p className="break-words text-sm text-muted">
                {t.by} · {when(t.at)} · {replies(t.replies)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="card p-5 text-soft sm:p-6">
          {page > 1 ? 'There is nothing older.' : 'Nothing here yet. Be the first to ask.'}
        </p>
      )}
      {got && 'data' in got && (page > 1 || got.data.more) ? (
        <nav aria-label="More questions" className="flex flex-wrap justify-between gap-3">
          {page > 1 ? (
            <Link
              href={page > 2 ? `/questions?page=${page - 1}` : '/questions'}
              className="btn-ghost"
            >
              Newer
            </Link>
          ) : (
            <span />
          )}
          {got.data.more ? (
            <Link href={`/questions?page=${page + 1}`} className="btn-ghost">
              Older
            </Link>
          ) : null}
        </nav>
      ) : null}
      <Advice />
    </div>
  )
}

const Advice = () => (
  <p className="text-sm text-soft">
    What you read here was written by other visitors. It isn’t the Church’s teaching or advice from
    a priest. For something personal, please{' '}
    <Link href="/parishes" className={link}>
      talk to a priest
    </Link>
    .
  </p>
)

function Thread({ id }: { id: string }) {
  const router = useRouter()
  const got = useBoard<ThreadView>(`?id=${encodeURIComponent(id)}`)
  // Until the CDN's copy is a minute old, what was just written or taken off is known only here.
  const [added, setAdded] = useState<PublicEntry[]>([])
  const [gone, setGone] = useState<string[]>([])
  const [status, setStatus] = useState('')
  const title = got && 'data' in got ? got.data.thread.title : ''
  useEffect(() => {
    if (!title) return
    const before = document.title
    document.title = `${title} — Catholic Daily Hub`
    return () => {
      document.title = before
    }
  }, [title])

  if (!got) return <Loading />
  if ('error' in got)
    return (
      <div className="space-y-4">
        <Back />
        <p role="alert" className="card p-5 sm:p-6">
          {got.error}
        </p>
      </div>
    )
  const { thread } = got.data
  const shown = [
    ...got.data.replies,
    ...added.filter((a) => got.data.replies.every((r) => r.id !== a.id)),
  ].filter((r) => !gone.includes(r.id))

  return (
    <div className="space-y-6">
      <Back />
      <article className="card space-y-3 p-5 sm:p-6">
        <p className="eyebrow">{KIND[thread.kind as ThreadKind]}</p>
        <h2 className="break-words text-3xl">{thread.title}</h2>
        <Words entry={thread} />
        <Actions
          entry={thread}
          warning={
            shown.length
              ? `Delete this and its ${shown.length === 1 ? 'reply' : `${shown.length} replies`}?`
              : 'Delete this?'
          }
          onGone={() => router.push('/questions')}
        />
      </article>
      <section aria-labelledby="replies" className="space-y-4">
        <h2 id="replies" className="section-title lining-nums">
          {replies(shown.length)}
        </h2>
        {shown.length ? (
          <ul className="space-y-4">
            {shown.map((r) => (
              <li key={r.id} className="card space-y-3 p-5">
                <Words entry={r} />
                <Actions
                  entry={r}
                  warning="Delete this reply?"
                  onGone={(words) => {
                    setGone((list) => [...list, r.id])
                    setStatus(words)
                  }}
                />
              </li>
            ))}
          </ul>
        ) : null}
        <p role="status" className="font-medium empty:hidden">
          {status}
        </p>
        <Reply
          to={thread.id}
          onSent={({ entry, shown: visible }) => {
            if (visible) setAdded((list) => [...list, entry])
            setStatus(
              visible
                ? 'Your reply is up. Others will see it within a minute.'
                : 'Thank you. Your first reply is checked before it appears.',
            )
          }}
        />
      </section>
      <Advice />
    </div>
  )
}

/** The text, always as plain text, and who wrote it. */
function Words({ entry }: { entry: PublicEntry }) {
  return (
    <>
      {entry.text ? <p className="whitespace-pre-wrap break-words">{entry.text}</p> : null}
      <p className="break-words text-sm text-muted">
        {entry.by} · {when(entry.at)}
      </p>
    </>
  )
}

/** Delete one's own, report another's; the owner can hide any. The server decides who may. */
function Actions({
  entry,
  warning,
  onGone,
}: {
  entry: PublicEntry
  warning: string
  onGone: (words: string) => void
}) {
  const flag = accountFlag.useValue()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  if (!flag) return null
  const own = entry.by === flag.name
  const what = `${entry.kind === 'reply' ? 'the reply' : `the ${entry.kind}`} by ${entry.by}`

  async function act(question: string, path: string, body: object, done: () => void) {
    if (!window.confirm(question)) return
    setBusy(true)
    const got = await send(path, 'POST', body)
    setBusy(false)
    if (got.ok) done()
    else setStatus(got.error)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {own ? (
        <button
          type="button"
          className={`-ml-2 ${small}`}
          disabled={busy}
          onClick={() =>
            act(warning, PATH, { do: 'delete', id: entry.id }, () =>
              onGone('Deleted. It may take a minute to disappear for others.'),
            )
          }
        >
          Delete<span className="sr-only"> {what}</span>
        </button>
      ) : flag.owner ? (
        <button
          type="button"
          className={`-ml-2 ${small}`}
          disabled={busy}
          onClick={() =>
            act('Hide this from everyone?', '/api/owner', { do: 'hide-post', id: entry.id }, () =>
              onGone('Hidden. It may take a minute to disappear for others.'),
            )
          }
        >
          Hide<span className="sr-only"> {what}</span>
        </button>
      ) : (
        <button
          type="button"
          className={`-ml-2 ${small}`}
          disabled={busy}
          onClick={() =>
            act(
              'Report this to the person who runs the site? Use it for spam, or for words that are unkind, false or against the terms.',
              PATH,
              { do: 'report', id: entry.id },
              () => setStatus('Thank you. We’ll take a look.'),
            )
          }
        >
          Report<span className="sr-only"> {what}</span>
        </button>
      )}
      <p role="status" className="text-sm font-medium empty:hidden">
        {status}
      </p>
    </div>
  )
}

type Written = { entry: PublicEntry; shown: boolean }

function Reply({ to, onSent }: { to: string; onSent: (written: Written) => void }) {
  const flag = accountFlag.useValue()
  const [open, setOpen] = useState(false)
  if (!open)
    return (
      <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
        {flag ? 'Write a reply' : 'Sign in to reply'}
      </button>
    )
  return (
    <AccountPanel
      signedIn={
        <ReplyForm
          to={to}
          onSent={(written) => {
            setOpen(false)
            onSent(written)
          }}
        />
      }
    />
  )
}

/** Said to someone whose first question, post or reply hasn't been approved yet. */
function FirstWaits() {
  const { me } = useAccount()
  return !me || me.mayPost ? null : (
    <p className="rounded-lg bg-inset p-3 text-sm">
      Your first one is checked before it appears. After that, what you write appears at once.
    </p>
  )
}

function Rules() {
  return (
    <p className="text-sm text-soft">
      Anyone can read this, so leave out private details. Be kind, and use your own words. Plain
      text only: links can’t be clicked.
    </p>
  )
}

function ReplyForm({ to, onSent }: { to: string; onSent: (written: Written) => void }) {
  const [text, setText] = useState('')
  const { form, busy, submit, errorOf, general } = useSubmit()
  return (
    <form
      ref={form}
      noValidate
      className="card space-y-4 p-5 sm:p-6"
      onSubmit={(e) =>
        submit<Written>(
          e,
          () => draftProblem(tidyDraft({ kind: 'reply', title: '', text })),
          PATH,
          'POST',
          { do: 'reply', to, text },
          onSent,
        )
      }
    >
      <h2 className="text-2xl font-semibold outline-none">Your reply</h2>
      <FirstWaits />
      <Problem>{general}</Problem>
      <FormField
        label="Reply"
        rows={5}
        autoFocus
        value={text}
        onValue={setText}
        error={errorOf('text')}
        maxLength={MAX.reply}
      />
      <Rules />
      <SendButton busy={busy}>Post reply</SendButton>
    </form>
  )
}

function SendButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" className="btn-primary" disabled={busy}>
      {busy ? 'Sending…' : children}
    </button>
  )
}

function Compose() {
  const router = useRouter()
  const [kind, setKind] = useState<ThreadKind>('question')
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [waits, setWaits] = useState(false)
  const { form, busy, submit, errorOf, general, clear } = useSubmit()
  const thanks = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (waits) thanks.current?.focus()
  }, [waits])
  const draft: Draft = { kind, title, text }
  const question = kind === 'question'

  if (waits)
    return (
      <div className="card space-y-4 p-5 sm:p-6">
        <h2 ref={thanks} tabIndex={-1} className="text-2xl font-semibold outline-none">
          Thank you
        </h2>
        <p>
          Your first one is checked before it appears. After that, what you write appears at once.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/questions" className="btn-primary">
            All questions
          </Link>
          <Link href="/questions?mine=1" className="btn-ghost">
            What you’ve written
          </Link>
        </div>
      </div>
    )
  return (
    <div className="space-y-4">
      <Back />
      <form
        ref={form}
        noValidate
        className="card space-y-5 p-5 sm:p-6"
        onSubmit={(e) =>
          submit<Written>(
            e,
            () => draftProblem(tidyDraft(draft)),
            PATH,
            'POST',
            { do: 'write', ...draft },
            ({ entry, shown }) => (shown ? router.push(threadHref(entry.id)) : setWaits(true)),
          )
        }
      >
        <h2 className="text-2xl font-semibold outline-none">What would you like to write?</h2>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['question', 'A question'],
              ['post', 'A post'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k)
                clear()
              }}
              className="rounded-full border border-line bg-page px-4 py-2 font-semibold text-soft hover:text-fg aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-ink"
            >
              {label}
            </button>
          ))}
        </div>
        <FirstWaits />
        <Problem>{general}</Problem>
        <FormField
          label={question ? 'Your question' : 'Title'}
          value={title}
          onValue={setTitle}
          error={errorOf('title')}
          maxLength={MAX.title}
        />
        <FormField
          label={question ? 'More about it (optional)' : 'Your post'}
          rows={question ? 5 : 12}
          value={text}
          onValue={setText}
          error={errorOf('text')}
          maxLength={MAX.text}
        />
        <Rules />
        <SendButton busy={busy}>{question ? 'Ask' : 'Post'}</SendButton>
      </form>
      <Advice />
    </div>
  )
}

const STATUS: Record<EntryStatus, string> = {
  waiting: 'Waiting to be checked',
  shown: 'On the board',
  hidden: 'Not shown',
}

/** Everything this member wrote, with a way to delete it. */
function Mine() {
  const [got, setGot] = useState<Answer<{ mine: MyEntry[] }> | null>(null)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => setGot(await send<{ mine: MyEntry[] }>(PATH)), [])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows what the server answers
    void load()
  }, [load])

  async function remove(e: MyEntry) {
    const warning = e.kind === 'reply' ? 'Delete this reply?' : 'Delete this and any replies to it?'
    if (!window.confirm(warning)) return
    setBusy(true)
    const done = await send(PATH, 'POST', { do: 'delete', id: e.id })
    if (done.ok) await load()
    setBusy(false)
    setStatus(done.ok ? 'Deleted. It may take a minute to disappear for others.' : done.error)
  }

  return (
    <div className="space-y-4">
      <Back />
      <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="mine" aria-busy={!got}>
        <h2 id="mine" className="text-2xl font-semibold outline-none">
          What you’ve written
        </h2>
        <p role="status" className="font-medium empty:hidden">
          {status}
        </p>
        {!got ? null : !got.ok ? (
          <p role="alert">{got.error}</p>
        ) : got.data.mine.length ? (
          <ul className="divide-y divide-line">
            {got.data.mine.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="break-words">
                    {e.status === 'shown' ? (
                      <Link href={threadHref(e.thread)} className={link}>
                        {e.words}
                      </Link>
                    ) : (
                      e.words
                    )}
                  </p>
                  <p className="text-sm text-soft">
                    {e.kind === 'reply' ? 'Reply' : KIND[e.kind]} · {when(e.at)} ·{' '}
                    <span className="font-semibold">{STATUS[e.status]}</span>
                  </p>
                </div>
                <button type="button" className={small} disabled={busy} onClick={() => remove(e)}>
                  Delete<span className="sr-only">: {e.words}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-soft">Nothing yet.</p>
        )}
        <Link href="/questions?write=1" className="btn-ghost">
          Ask or write
        </Link>
      </section>
    </div>
  )
}
