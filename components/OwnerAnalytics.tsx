'use client'

import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import { send, type Answer } from '@/lib/accounts/client'
import {
  PERIODS,
  type AnalyticsView,
  type Bar,
  type Covered,
  type Period,
  type Row,
  type Total,
} from '@/lib/analytics/view'

const PERIOD_NAMES: Record<Period, string> = { 7: '7 days', 30: '30 days', 91: '3 months' }
/** Rows shown before "Show all". */
const FIRST = 8

const number = (n: number) => n.toLocaleString('en-US')
const day = (iso: string, long = false) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: long ? 'long' : 'short',
    day: 'numeric',
    ...(long ? { weekday: 'long' } : {}),
    timeZone: 'UTC',
  })

/** The owner's statistics. The server refuses everyone else, so this only shows what it sends. */
export default function OwnerAnalytics() {
  const [period, setPeriod] = useState<Period>(30)
  const [got, setGot] = useState<Answer<AnalyticsView> | null>(null)
  useEffect(() => {
    let shown = true
    void send<AnalyticsView>(`/api/owner/analytics?days=${period}`).then((a) => shown && setGot(a))
    return () => {
      shown = false
    }
  }, [period])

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
  const view = got.data
  return (
    <div className="space-y-12" aria-busy={view.period !== period}>
      <div className="space-y-3">
        <div role="group" aria-label="Show the last" className="switch">
          {PERIODS.map((p) => (
            <button key={p} type="button" aria-pressed={p === period} onClick={() => setPeriod(p)}>
              {PERIOD_NAMES[p]}
            </button>
          ))}
        </div>
        <p className="text-sm text-soft">
          {view.since
            ? `Nothing was counted before ${day(view.since, true)}. `
            : 'Each number is set beside the same length of time before. '}
          Your own visits aren’t counted while you’re signed in, and neither are visitors who ask
          not to be.
        </p>
      </div>
      <Traffic view={view} />
      <Accounts view={view} />
      <Parishes view={view} />
    </div>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <h2 id={id} className="section-title">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Traffic({ view: { period, traffic } }: { view: AnalyticsView }) {
  return (
    <Section id="traffic" title="Website traffic">
      <div className="grid gap-4 sm:grid-cols-2">
        <Tile name="Visits" total={traffic.visits} period={period}>
          A new one begins after half an hour away.
        </Tile>
        <Tile name="Pages opened" total={traffic.views} period={period} />
      </div>
      <Columns title="Pages opened" bars={traffic.bars} one="page" many="pages" />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Ranked title="Most opened pages" rows={traffic.pages} name="Page" />
        <div className="grid gap-4">
          <Ranked title="Where visits came from" rows={traffic.sources} name="From" />
          <Ranked title="Screens" rows={traffic.screens} name="Screen" />
        </div>
      </div>
    </Section>
  )
}

function Accounts({ view: { period, accounts } }: { view: AnalyticsView }) {
  const { resets, sent, posts } = accounts.waiting
  const waits = [
    [resets, 'forgotten password', 'forgotten passwords'],
    [sent, 'thing sent in', 'things sent in'],
    [posts, 'post to read', 'posts to read'],
  ] as const
  return (
    <Section id="accounts" title="Accounts">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile name="Accounts in all" n={accounts.total} />
        <Tile name="New accounts" total={accounts.joined} period={period} />
        <Tile name="Sign-ins" total={accounts.signIns} period={period} />
        <Tile name="Quizzes saved" total={accounts.quizzes} period={period} />
      </div>
      <Columns title="New accounts" bars={accounts.bars} one="account" many="accounts" />
      <p className="text-soft">
        {waits.some(([n]) => n) ? (
          <>
            Waiting for you:{' '}
            {waits
              .filter(([n]) => n)
              .map(([n, one, many]) => `${number(n)} ${n === 1 ? one : many}`)
              .join(', ')}
            .{' '}
            <Link href="/owner" className="text-link underline hover:no-underline">
              Open the owner page
            </Link>
          </>
        ) : (
          'Nothing is waiting for you.'
        )}
      </p>
    </Section>
  )
}

function Parishes({ view: { period, parishes } }: { view: AnalyticsView }) {
  const all = parishes.states.reduce(
    (sum, s) => ({ churches: sum.churches + s.churches, mass: sum.mass + s.mass }),
    { churches: 0, mass: 0 },
  )
  return (
    <Section id="parishes" title="Parishes">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile name="Parish searches" total={parishes.searches} period={period} />
        <Tile name="Churches opened" total={parishes.opened} period={period}>
          To see their times.
        </Tile>
        <Tile name="Churches listed" n={all.churches} />
        <Tile name="With Mass times" n={all.mass}>
          {all.churches ? `${Math.round((all.mass / all.churches) * 100)}% of those listed. ` : ''}
          {parishes.sentIn
            ? `${number(parishes.sentIn)} more ${parishes.sentIn === 1 ? 'shows' : 'show'} times sent in by members.`
            : ''}
        </Tile>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Ranked title="Most opened churches" rows={parishes.churches} name="Church" />
        <div className="grid gap-4">
          <Ranked title="Where people searched" rows={parishes.areas} name="Diocese" />
          <Ranked title="How they searched" rows={parishes.how} name="Search" />
        </div>
      </div>
      <div className="card space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="text-lg font-semibold">Mass and confession times we have</h3>
          <p className="mt-1 text-sm text-soft">
            “Old” times were read more than six months ago. The last three columns say why a church
            has none.
          </p>
        </div>
        <Coverage rows={parishes.states} name="State" />
        <details>
          <summary className="cursor-pointer font-semibold">By diocese</summary>
          <div className="mt-3">
            <Coverage rows={parishes.dioceses} name="Diocese" />
          </div>
        </details>
      </div>
    </Section>
  )
}

/** One number, with the period before it, or as it stands today. */
function Tile({
  name,
  children,
  ...of
}: { name: string; children?: ReactNode } & ({ n: number } | { total: Total; period: Period })) {
  return (
    <div className="card p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-soft">{name}</h3>
      <p className="mt-1 text-3xl font-semibold">{number('n' in of ? of.n : of.total.now)}</p>
      <p className="mt-1 text-sm text-muted empty:hidden">
        {'total' in of ? `${PERIOD_NAMES[of.period]} before: ${number(of.total.before)}. ` : null}
        {children}
      </p>
    </div>
  )
}

/** A column for each day or week. Point at one, or open the list, for its number. */
function Columns({
  title,
  bars,
  one,
  many,
}: {
  title: string
  bars: Bar[]
  one: string
  many: string
}) {
  const [shown, setShown] = useState<string | null>(null)
  const top = Math.max(...bars.map((b) => b.n))
  const at = bars.find((b) => b.from === shown)
  const weekly = bars[0].from !== bars[0].to
  const when = (b: Bar, long = false) =>
    weekly ? `${day(b.from)} to ${day(b.to)}` : day(b.from, long)
  const words = (n: number) => `${number(n)} ${n === 1 ? one : many}`
  return (
    <div className="card p-5 sm:p-6">
      <h3 className="text-lg font-semibold">
        {title}, by {weekly ? 'week' : 'day'}
      </h3>
      {top === 0 ? (
        <p className="mt-2 text-soft">None in this time.</p>
      ) : (
        <>
          <p className="mt-1 min-h-5 text-sm text-soft" aria-hidden="true">
            {at ? (
              <>
                <strong className="text-fg">{words(at.n)}</strong>, {when(at, true)}
              </>
            ) : (
              'Tap or point at a column to see its number.'
            )}
          </p>
          <div className="mt-2 flex gap-2" aria-hidden="true" onMouseLeave={() => setShown(null)}>
            <div className="flex min-w-3 flex-col justify-between text-right text-xs leading-none text-muted">
              <span>{number(top)}</span>
              <span>0</span>
            </div>
            <div className="flex h-36 flex-1 border-y border-line">
              {bars.map((b) => (
                <div
                  key={b.from}
                  className={`flex flex-1 items-end px-px ${shown === b.from ? 'bg-inset' : ''}`}
                  onMouseEnter={() => setShown(b.from)}
                  onClick={() => setShown(b.from)}
                >
                  {b.n > 0 && (
                    <div
                      className="mx-auto w-full max-w-6 rounded-t bg-accent"
                      style={{ height: `max(3px, ${(b.n / top) * 100}%)` }}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-1 flex justify-between pl-5 text-xs text-muted" aria-hidden="true">
            <span>{day(bars[0].from)}</span>
            <span>Today</span>
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer">Show as a list</summary>
            <ul className="mt-2 gap-6 sm:columns-2">
              {[...bars].reverse().map((b) => (
                <li key={b.from}>
                  {when(b)}: <strong>{words(b.n)}</strong>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </div>
  )
}

/** The rows of a count, most first: a bar each, with its number beside it. */
function Ranked({ title, rows, name }: { title: string; rows: Row[]; name: string }) {
  const [all, setAll] = useState(false)
  const top = rows[0]?.n ?? 0
  return (
    <div className="card p-5 sm:p-6">
      <h3 className="text-lg font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-soft">Nothing counted yet.</p>
      ) : (
        <table className="mt-3 w-full text-left">
          <thead className="sr-only">
            <tr>
              <th scope="col">{name}</th>
              <th scope="col">Times</th>
            </tr>
          </thead>
          <tbody>
            {(all ? rows : rows.slice(0, FIRST)).map((r) => (
              <tr key={r.id} className="align-baseline">
                <th scope="row" className="w-1/2 py-1.5 pr-3 font-normal">
                  {r.label}
                </th>
                <td className="py-1.5">
                  <div className="flex items-center gap-3">
                    <div className="h-3 flex-1 bg-inset" aria-hidden="true">
                      <div
                        className="h-full rounded-r bg-accent"
                        style={{ width: `${(r.n / top) * 100}%` }}
                      />
                    </div>
                    <span className="min-w-8 text-right font-semibold tabular-nums">
                      {number(r.n)}
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows.length > FIRST && (
        <button type="button" className="btn-ghost mt-4" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${rows.length}`}
          <span className="sr-only">: {title}</span>
        </button>
      )}
    </div>
  )
}

const COLUMNS: [keyof Covered, string][] = [
  ['churches', 'Churches'],
  ['mass', 'Mass times'],
  ['confession', 'Confession times'],
  ['old', 'Old times'],
  ['blocked', 'Website refuses or won’t open'],
  ['unclear', 'No clear schedule'],
  ['nosite', 'No website'],
]

function Coverage({ rows, name }: { rows: Covered[]; name: string }) {
  return (
    <div
      role="region"
      aria-label={`Times we have, by ${name.toLowerCase()}`}
      tabIndex={0}
      className="overflow-x-auto rounded-xl border border-line"
    >
      <table className="w-full min-w-[46rem] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line bg-inset text-right align-bottom">
            <th scope="col" className="px-3 py-3 text-left">
              {name}
            </th>
            {COLUMNS.map(([key, label]) => (
              <th key={key} scope="col" className="w-24 px-3 py-3 font-semibold">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-line text-right last:border-b-0">
              <th scope="row" className="px-3 py-2 text-left font-normal">
                {r.name}
              </th>
              {COLUMNS.map(([key]) => (
                <td key={key} className="px-3 py-2 tabular-nums">
                  {number(r[key] as number)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
