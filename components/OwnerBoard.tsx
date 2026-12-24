'use client'

import { useState } from 'react'
import { send } from '@/lib/accounts/client'
import type { OwnerEntry } from '@/lib/board/rules'

type Props = { list: OwnerEntry[]; onDone: () => Promise<void> }
type Choice = { what: 'show-post' | 'hide-post' | 'keep-post'; label: string; done: string }

const KIND = { question: 'Question', post: 'Post', reply: 'Reply' }

/** What new members wrote on the question board, for the owner to approve (Unit 125). */
export const WaitingPosts = (props: Props) => (
  <Posts
    {...props}
    id="owner-posts"
    title="First posts on the question board"
    empty="Nothing is waiting to be read."
    choices={[
      {
        what: 'show-post',
        label: 'Approve',
        done: 'Approved. What they write now appears at once.',
      },
      { what: 'hide-post', label: 'Decline', done: 'Declined. Nobody else will see it.' },
    ]}
  />
)

/** What members reported. */
export const ReportedPosts = (props: Props) => (
  <Posts
    {...props}
    id="owner-reports"
    title="Reported on the question board"
    empty="Nothing is reported."
    choices={[
      { what: 'hide-post', label: 'Hide it', done: 'Hidden. It’s off the board within a minute.' },
      { what: 'keep-post', label: 'Keep it', done: 'Kept on the board.' },
    ]}
  />
)

function Posts({
  id,
  title,
  empty,
  list,
  choices,
  onDone,
}: Props & { id: string; title: string; empty: string; choices: Choice[] }) {
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  async function decide(entry: OwnerEntry, { what, done }: Choice) {
    setBusy(true)
    const got = await send('/api/owner', 'POST', { do: what, id: entry.id })
    if (got.ok) await onDone()
    setBusy(false)
    setStatus(got.ok ? done : got.error)
  }

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="section-title">
        {title}
      </h2>
      <p role="status" className="mt-3 font-medium empty:hidden">
        {status}
      </p>
      {list.length ? (
        <ul className="mt-4 space-y-4">
          {list.map((e) => (
            <li key={e.id} className="card space-y-3 p-5 sm:p-6">
              <div>
                <h3 className="break-words text-lg">
                  {KIND[e.kind]} by {e.by}
                </h3>
                <p className="break-words text-sm text-soft">
                  {new Date(e.at).toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                  {e.reports ? ` · reported by ${e.reports} member${e.reports > 1 ? 's' : ''}` : ''}
                </p>
              </div>
              {e.to ? (
                <p className="break-words text-sm">
                  In reply to{' '}
                  <a
                    href={`/questions?id=${e.to.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-link underline hover:no-underline"
                  >
                    {e.to.title}
                  </a>
                </p>
              ) : (
                <p className="break-words font-semibold">{e.title}</p>
              )}
              {e.text ? <p className="whitespace-pre-wrap break-words">{e.text}</p> : null}
              <div className="flex flex-wrap gap-3">
                {choices.map((c, i) => (
                  <button
                    key={c.what}
                    type="button"
                    className={i ? 'btn-ghost' : 'btn-primary'}
                    disabled={busy}
                    onClick={() => decide(e, c)}
                  >
                    {c.label}
                    <span className="sr-only">
                      : {KIND[e.kind].toLowerCase()} by {e.by}
                    </span>
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-soft">{empty}</p>
      )}
    </section>
  )
}
