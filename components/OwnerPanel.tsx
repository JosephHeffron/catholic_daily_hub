'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import FormField from '@/components/FormField'
import { ReportedPosts, WaitingPosts } from '@/components/OwnerBoard'
import { PublishedTimes, SentIn } from '@/components/OwnerSent'
import { formatDate } from '@/components/parishText'
import { loadAccount, send, type Answer } from '@/lib/accounts/client'
import { passwordEmail } from '@/lib/accounts/email'
import type { Member, ResetRequest } from '@/lib/accounts/rules'
import type { OwnerBoard } from '@/lib/board/rules'
import { copyText } from '@/lib/clipboard'
import type { Published, Waiting } from '@/lib/contribute/rules'

type Data = {
  resets: ResetRequest[]
  sent: Waiting[]
  sentTotal: number
  published: Published[]
  board: OwnerBoard
  members: { total: number; newest: Member[] }
}
type Made = { password: string; until: string }

const until = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })

/** The owner's page. The server refuses everyone else, so this only shows what it sends. */
export default function OwnerPanel() {
  const [got, setGot] = useState<Answer<Data> | null>(null)
  const load = useCallback(async () => {
    setGot(await send<Data>('/api/owner'))
    // The count beside the owner's name in the header.
    void loadAccount({ again: true })
  }, [])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows what the server answers
    void load()
  }, [load])

  if (!got) return <div className="card min-h-[16rem]" aria-busy="true" />
  if (!got.ok)
    return (
      <div className="card space-y-4 p-5 sm:p-6">
        <p role="alert">{got.error}</p>
        <Link href="/account" className="btn-ghost">
          Go to your account
        </Link>
      </div>
    )

  const { resets, sent, sentTotal, published, board, members } = got.data
  return (
    <div className="space-y-10">
      <section aria-labelledby="owner-resets">
        <h2 id="owner-resets" className="section-title">
          Forgotten passwords
        </h2>
        {resets.length ? (
          <ul className="mt-4 space-y-4">
            {resets.map((r) => (
              <Reset key={r.id} request={r} onDone={load} />
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-soft">Nobody is waiting for a new password.</p>
        )}
      </section>

      <WaitingPosts list={board.waiting} onDone={load} />
      <ReportedPosts list={board.reported} onDone={load} />
      <SentIn list={sent} total={sentTotal} onDone={load} />
      <PublishedTimes list={published} onDone={load} />

      <section aria-labelledby="owner-members">
        <h2 id="owner-members" className="section-title">
          Members
        </h2>
        <p className="mt-3 text-soft">
          {members.total === 1 ? '1 account.' : `${members.total} accounts.`}
          {members.total > members.newest.length
            ? ` The newest ${members.newest.length} are listed; find any other below.`
            : ''}
        </p>
        <FindMember onChanged={load} />
        <ul className="card mt-4 divide-y divide-line">
          {members.newest.map((m) => (
            <MemberRow key={m.id} member={m} onChanged={load} />
          ))}
        </ul>
      </section>
    </div>
  )
}

function Reset({ request, onDone }: { request: ResetRequest; onDone: () => Promise<void> }) {
  const [made, setMade] = useState<Made | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const email = made && passwordEmail(request, made, window.location.origin)

  async function make() {
    setBusy(true)
    setStatus('')
    const got = await send<Made>('/api/owner', 'POST', { do: 'temporary-password', id: request.id })
    setBusy(false)
    if (got.ok) setMade(got.data)
    else setStatus(got.error)
  }
  async function done() {
    setBusy(true)
    const got = await send('/api/owner', 'POST', { do: 'dismiss-reset', id: request.id })
    if (got.ok) return onDone()
    setBusy(false)
    setStatus(got.error)
  }

  return (
    <li className="card space-y-3 p-5 sm:p-6">
      <div>
        <h3 className="break-words text-lg">{request.username}</h3>
        <p className="break-words text-sm text-soft">{request.email}</p>
      </div>
      {made && email ? (
        <>
          <p>
            Temporary password:{' '}
            <code className="select-all rounded bg-inset px-2 py-1 text-base font-semibold">
              {made.password}
            </code>
          </p>
          <p className="text-sm text-soft">
            It works until {until(made.until)}. It’s shown only now, so send it before you leave
            this page. They’ll choose their own password when they sign in with it.
          </p>
          <div className="flex flex-wrap gap-3">
            <a className="btn-primary" href={email.href}>
              Open email
            </a>
            <button
              type="button"
              className="btn-ghost"
              onClick={async () =>
                setStatus(
                  (await copyText(email.text))
                    ? 'Message copied. Paste it into an email.'
                    : 'Your browser blocked copying. Use “Open email” instead.',
                )
              }
            >
              Copy the message
            </button>
            <button type="button" className="btn-ghost" onClick={done} disabled={busy}>
              Sent, take it off the list
            </button>
          </div>
        </>
      ) : (
        <>
          {request.tempUntil ? (
            <p className="text-sm text-soft">
              You already made a temporary password, which works until {until(request.tempUntil)}.
              Making another replaces it.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-primary" onClick={make} disabled={busy}>
              Make temporary password
            </button>
            <button type="button" className="btn-ghost" onClick={done} disabled={busy}>
              Dismiss
            </button>
          </div>
        </>
      )}
      <p role="status" className="text-sm font-medium empty:hidden">
        {status}
      </p>
    </li>
  )
}

function MemberRow({ member, onChanged }: { member: Member; onChanged: () => Promise<void> }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function change() {
    const question = `Block ${member.username}? They’ll be signed out and won’t be able to sign in, everything they sent in is removed, and what they wrote on the question board is hidden while they’re blocked. Times you approved stay.`
    if (!member.blocked && !window.confirm(question)) return
    setBusy(true)
    const got = await send('/api/owner', 'POST', {
      do: member.blocked ? 'unblock' : 'block',
      id: member.id,
    })
    setBusy(false)
    setError(got.ok ? '' : got.error)
    if (got.ok) await onChanged()
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6">
      <div className="min-w-0">
        <p className="break-words font-semibold">
          {member.username}
          {member.blocked ? <span className="font-normal text-link"> · blocked</span> : null}
        </p>
        <p className="break-words text-sm text-soft">
          {member.email} · joined {formatDate(member.joined)}
        </p>
        <p role="alert" className="text-sm font-medium empty:hidden">
          {error}
        </p>
      </div>
      {member.owner ? (
        <span className="text-sm text-soft">You</span>
      ) : (
        <button type="button" className="btn-ghost" onClick={change} disabled={busy}>
          {member.blocked ? 'Unblock' : 'Block'}
          <span className="sr-only"> {member.username}</span>
        </button>
      )}
    </li>
  )
}

function FindMember({ onChanged }: { onChanged: () => Promise<void> }) {
  const [who, setWho] = useState('')
  const [found, setFound] = useState<Member | null>(null)
  const [status, setStatus] = useState('')
  async function find(e?: FormEvent) {
    e?.preventDefault()
    if (!who.trim()) return
    const got = await send<{ member: Member | null }>('/api/owner', 'POST', { do: 'find', who })
    setFound(got.ok ? got.data.member : null)
    setStatus(
      got.ok ? (got.data.member ? '' : 'No account has that username or email.') : got.error,
    )
  }
  return (
    <div className="card mt-4 p-5 sm:p-6">
      <form onSubmit={find} className="flex max-w-xl flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <FormField
            label="Find a member"
            placeholder="Their exact username or email"
            value={who}
            onValue={setWho}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <button type="submit" className="btn-ghost">
          Find
        </button>
      </form>
      <p role="status" className="mt-2 text-sm font-medium empty:hidden">
        {status}
      </p>
      {found ? (
        <ul className="mt-4 rounded-xl border border-line">
          <MemberRow
            member={found}
            onChanged={async () => {
              await find()
              await onChanged()
            }}
          />
        </ul>
      ) : null}
    </div>
  )
}
