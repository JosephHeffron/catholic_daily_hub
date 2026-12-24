'use client'

import { useState } from 'react'
import { formatDate, formatTime } from '@/components/parishText'
import { send } from '@/lib/accounts/client'
import {
  confessionKey,
  hostOf,
  massKey,
  type ConfessionLine,
  type MassLine,
  type Published,
  type TimesBody,
  type Waiting,
} from '@/lib/contribute/rules'

const link = 'text-link underline hover:no-underline'
const outside = { target: '_blank', rel: 'noreferrer', className: `${link} break-words` }

/** What members sent in, for the owner to approve or decline (Unit 124). */
export function SentIn({
  list,
  total,
  onDone,
}: {
  list: Waiting[]
  total: number
  onDone: () => Promise<void>
}) {
  const [status, setStatus] = useState('')
  return (
    <section aria-labelledby="owner-sent">
      <h2 id="owner-sent" className="section-title">
        Sent in by members
      </h2>
      <p role="status" className="mt-3 font-medium empty:hidden">
        {status}
      </p>
      {total > list.length ? (
        <p className="mt-3 text-soft">
          {total} are waiting. These are the {list.length} that have waited longest.
        </p>
      ) : null}
      {list.length ? (
        <ul className="mt-4 space-y-4">
          {list.map((item) => (
            <Item
              key={item.id}
              item={item}
              onDone={(words) => {
                setStatus(words)
                return onDone()
              }}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-soft">Nothing is waiting to be checked.</p>
      )}
    </section>
  )
}

function Item({ item, onDone }: { item: Waiting; onDone: (words: string) => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const times = item.body.kind === 'times'

  async function decide(what: 'approve' | 'decline') {
    setBusy(true)
    setError('')
    const got = await send<{ shown?: string }>('/api/owner', 'POST', { do: what, id: item.id })
    if (!got.ok) {
      setBusy(false)
      return setError(got.error)
    }
    await onDone(
      what === 'decline'
        ? `Declined: ${item.title}.`
        : !times
          ? `Done: ${item.title}.`
          : `Approved: ${item.title}. They show in the table within a few minutes.${
              got.data.shown === 'shown, not on the map'
                ? ' The address wasn’t found on the map, so “Near me” leaves this church out.'
                : ''
            }`,
    )
  }

  return (
    <li className="card space-y-4 p-5 sm:p-6">
      <div>
        <h3 className="break-words text-lg">{item.title}</h3>
        <p className="text-sm text-soft">
          From {item.by},{' '}
          {new Date(item.at).toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </p>
      </div>
      {item.body.kind === 'times' ? (
        <TimesSent body={item.body} now={item.now ?? null} />
      ) : (
        <dl className="space-y-3">
          <Detail name="Page">
            <a href={item.body.page} {...outside}>
              {item.body.page}
            </a>
          </Detail>
          <Detail name="What is wrong">{item.body.wrong}</Detail>
          {item.body.right ? <Detail name="What it should say">{item.body.right}</Detail> : null}
        </dl>
      )}
      <p role="alert" className="text-sm font-medium empty:hidden">
        {error}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn-primary"
          disabled={busy}
          onClick={() => decide('approve')}
        >
          {times ? 'Approve and show' : 'Mark as done'}
          <span className="sr-only">: {item.title}</span>
        </button>
        <button
          type="button"
          className="btn-ghost"
          disabled={busy}
          onClick={() => decide('decline')}
        >
          Decline<span className="sr-only">: {item.title}</span>
        </button>
      </div>
      {times ? null : (
        <p className="text-sm text-soft">
          Nothing on the site changes by itself: the page still has to be corrected by hand.
        </p>
      )}
    </li>
  )
}

function Detail({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm font-semibold text-soft">{name}</dt>
      <dd className="whitespace-pre-wrap break-words">{children}</dd>
    </div>
  )
}

const words = (time: string, detail: string) => formatTime(time) + (detail ? ` (${detail})` : '')
const massWords = (m: MassLine) => words(m.time, m.detail)
const confessionWords = (c: ConfessionLine) =>
  formatTime(c.start) + (c.end ? `–${formatTime(c.end)}` : '') + (c.detail ? ` (${c.detail})` : '')

function TimesSent({ body, now }: { body: TimesBody; now: NonNullable<Waiting['now']> | null }) {
  const { details, source, comment } = body
  const website = now?.website ?? details?.website
  return (
    <div className="space-y-4">
      {details ? (
        <p>
          {now
            ? 'Sent as a new church, but the table already lists it.'
            : 'A church the table doesn’t list yet.'}
          <span className="block break-words text-sm text-soft">
            {details.address} · {details.region} ·{' '}
            <a href={details.website} {...outside}>
              {hostOf(details.website)}
            </a>
          </span>
        </p>
      ) : null}
      <Compare title="Mass" now={now?.masses} sent={body.masses} keyOf={massKey} show={massWords} />
      <Compare
        title="Confession"
        now={now?.confessions}
        sent={body.confessions}
        keyOf={confessionKey}
        show={confessionWords}
      />
      <dl className="space-y-3">
        <Detail name="Read on">
          <a href={source} {...outside}>
            {source}
          </a>
          {website && hostOf(website) !== hostOf(source) ? (
            <span className="block text-sm font-medium">
              This isn’t the parish’s own website ({hostOf(website)}), so check it carefully.
            </span>
          ) : null}
        </Detail>
        {comment ? <Detail name="Their comment">{comment}</Detail> : null}
      </dl>
    </div>
  )
}

/** Today's times beside the ones sent in, with what differs said in words, not only shown. */
function Compare<T extends { day: string }>({
  title,
  now = [],
  sent,
  keyOf,
  show,
}: {
  title: string
  now?: T[]
  sent: T[]
  keyOf: (x: T) => string
  show: (x: T) => string
}) {
  if (!now.length && !sent.length) return null
  const column = (name: string, list: T[], others: T[], mark: string) => {
    const known = new Set(others.map(keyOf))
    return (
      <div className="min-w-0 rounded-xl border border-line bg-inset p-3">
        <h5 className="text-sm font-semibold text-soft">{name}</h5>
        {list.length ? (
          <ul className="mt-1 space-y-1 text-sm">
            {list.map((x) => {
              const same = known.has(keyOf(x))
              return (
                <li key={keyOf(x)} className="break-words">
                  {x.day}{' '}
                  {same ? (
                    show(x)
                  ) : (
                    <strong>
                      {show(x)} · {mark}
                    </strong>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-1 text-sm">None</p>
        )}
      </div>
    )
  }
  return (
    <div>
      <h4 className="font-semibold">{title}</h4>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {column('Shown now', now, sent, 'to be removed')}
        {column('Sent in', sent, now, 'new')}
      </div>
    </div>
  )
}

/** Times from members that the table shows now, which the owner can take down again. */
export function PublishedTimes({
  list,
  onDone,
}: {
  list: Published[]
  onDone: () => Promise<void>
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (!list.length) return null
  async function takeDown({ id, name }: Published) {
    if (!window.confirm(`Take down the times sent in for ${name}? Our own come back, if any.`))
      return
    setBusy(true)
    const got = await send('/api/owner', 'POST', { do: 'take-down', id })
    setBusy(false)
    setError(got.ok ? '' : got.error)
    if (got.ok) await onDone()
  }
  return (
    <section aria-labelledby="owner-published">
      <h2 id="owner-published" className="section-title">
        Members’ times on the site
      </h2>
      <p role="alert" className="mt-3 font-medium empty:hidden">
        {error}
      </p>
      <ul className="card mt-4 divide-y divide-line">
        {list.map((p) => (
          <li
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6"
          >
            <p className="min-w-0 break-words">
              <span className="font-semibold">{p.name}</span>{' '}
              <span className="text-sm text-soft">
                {p.town} · sent in {formatDate(p.checked)}
              </span>
            </p>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => takeDown(p)}>
              Take down
              <span className="sr-only">
                {' '}
                the times for {p.name}, {p.town}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
