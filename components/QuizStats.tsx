'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { send, type Answer } from '@/lib/accounts/client'
import type { StatsRow, StatsView } from '@/lib/quiz/stats'
import { DAILY_DAYS, ENOUGH, RECENT, STRONG } from '@/lib/quiz/meta'
import { percent, SCORE_MARKS } from '@/lib/quiz/share'

const DAILY_MAX = SCORE_MARKS
const practiceSubject = (r: StatsRow) => `/learn?category=${r.id}`
const practiceBook = (r: StatsRow) => `/learn?book=${r.id}`

const day = (iso: string, long = false) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: long ? 'long' : 'short',
    day: 'numeric',
    ...(long ? { weekday: 'long' } : {}),
    timeZone: 'UTC',
  })

/** A member's quiz stats on the account page (Unit 123): lib/quiz/stats.ts works them out. */
export default function QuizStats() {
  const [got, setGot] = useState<Answer<StatsView> | null>(null)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let shown = true
    void send<StatsView>('/api/account/stats').then((a) => shown && setGot(a))
    return () => {
      shown = false
    }
  }, [tries])
  // "See how you're doing" links here, but the section isn't on the page until this loads.
  const section = useRef<HTMLElement>(null)
  useEffect(() => {
    if (got && window.location.hash === '#quiz-stats') section.current?.scrollIntoView()
  }, [got])

  return (
    <section
      ref={section}
      id="quiz-stats"
      aria-labelledby="quiz-stats-title"
      aria-busy={!got}
      className="card min-h-[16rem] scroll-mt-24 space-y-8 p-5 sm:p-6"
    >
      <h2 id="quiz-stats-title" className="-mb-4 text-2xl font-semibold">
        Your quiz stats
      </h2>
      {!got ? null : !got.ok ? (
        <div className="space-y-3">
          <p role="alert">{got.error}</p>
          <button type="button" className="btn-ghost" onClick={() => setTries((n) => n + 1)}>
            Try again
          </button>
        </div>
      ) : got.data.answered === 0 ? (
        <NoQuizzes />
      ) : (
        <Stats view={got.data} />
      )}
    </section>
  )
}

function NoQuizzes() {
  return (
    <div className="space-y-4">
      <p className="text-soft">
        Finish a quiz while you’re signed in, and this shows which subjects you know best and which
        to practice.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/quiz" className="btn-primary">
          Take today’s quiz
        </Link>
        <Link href="/learn" className="btn-ghost">
          Choose a subject
        </Link>
      </div>
    </div>
  )
}

function Stats({ view }: { view: StatsView }) {
  const { strong, practice, subjects, levels, books } = view
  const anyReady = subjects.some((s) => s.ready)
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Named
          title="You excel in"
          rows={strong}
          empty={
            anyReady
              ? `No subject is at ${STRONG}% yet. Keep going!`
              : `Shown once you’ve answered ${ENOUGH} questions in a subject.`
          }
        />
        <Named
          title="Keep practicing"
          rows={practice}
          practice
          empty={
            anyReady
              ? `Every subject you’ve answered enough in is at ${STRONG}% or more. Well done!`
              : `Shown once you’ve answered ${ENOUGH} questions in a subject.`
          }
        />
      </div>

      <Daily days={view.daily} />

      <div>
        <h3 className="text-lg font-semibold">By subject</h3>
        <Rows rows={subjects} name="Subject" href={practiceSubject} />
        <p className="mt-3 text-sm text-soft">
          Choose a subject to practice it. The percentage is how many of your last {RECENT} answers
          in it were right, so it shows how you’re doing now.
        </p>
      </div>

      <details>
        <summary className="cursor-pointer text-lg font-semibold">By difficulty</summary>
        <Rows rows={levels} name="Difficulty" />
      </details>

      {books.length ? (
        <details>
          <summary className="cursor-pointer text-lg font-semibold">By book of the Bible</summary>
          <Rows rows={books} name="Book" href={practiceBook} />
        </details>
      ) : null}
    </>
  )
}

function Named({
  title,
  rows,
  empty,
  practice = false,
}: {
  title: string
  rows: StatsRow[]
  empty: string
  practice?: boolean
}) {
  return (
    <div className="rounded-xl border border-line bg-inset p-4">
      <h3 className="text-lg font-semibold">{title}</h3>
      {rows.length ? (
        <ul className="mt-2 space-y-2">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span>
                {practice ? (
                  <Link
                    href={practiceSubject(r)}
                    className="text-link underline hover:no-underline"
                  >
                    {r.label}
                  </Link>
                ) : (
                  r.label
                )}
              </span>
              <span className="font-semibold tabular-nums">{r.percent}%</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-soft">{empty}</p>
      )}
    </div>
  )
}

/** A bar for each row, with its number beside it, so nothing is told by the bar alone. */
function Rows({
  rows,
  name,
  href,
}: {
  rows: StatsRow[]
  name: string
  href?: (r: StatsRow) => string
}) {
  return (
    <table className="mt-3 w-full text-left">
      <thead className="sr-only">
        <tr>
          <th scope="col">{name}</th>
          <th scope="col">Right answers</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className="align-baseline">
            <th scope="row" className="w-2/5 py-2 pr-3 font-normal">
              {href ? (
                <Link href={href(r)} className="text-link underline hover:no-underline">
                  <span className="sr-only">Practice </span>
                  {r.label}
                </Link>
              ) : (
                r.label
              )}
            </th>
            <td className="py-2">
              {r.ready ? (
                <>
                  <div className="flex items-center gap-3">
                    <div className="h-3 flex-1 bg-inset" aria-hidden="true">
                      <div
                        className="h-full rounded-r bg-accent"
                        style={{ width: `${r.percent}%` }}
                      />
                    </div>
                    <span className="w-11 text-right font-semibold tabular-nums">{r.percent}%</span>
                  </div>
                  <p className="text-xs text-muted">{r.answered} answered</p>
                </>
              ) : (
                <p className="text-sm text-muted">
                  {r.answered ? `${r.answered} answered, ${ENOUGH} needed` : 'No answers yet'}
                </p>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The last 30 days' Daily Quiz scores: a column for each day taken, and the same as a list. */
function Daily({ days }: { days: StatsView['daily'] }) {
  const taken = days.filter((d) => d.score !== null)
  const [shown, setShown] = useState<string | null>(null)
  const right = taken.reduce((sum, d) => sum + (d.score ?? 0), 0)
  const at = days.find((d) => d.date === shown)
  const words = (d: StatsView['daily'][number]) =>
    d.score === null ? 'no quiz' : `${d.score} of ${DAILY_MAX}`

  return (
    <div>
      <h3 className="text-lg font-semibold">Daily Quiz, last {DAILY_DAYS} days</h3>
      {taken.length === 0 ? (
        <p className="mt-2 text-soft">
          None yet.{' '}
          <Link href="/quiz" className="text-link underline hover:no-underline">
            Take today’s quiz
          </Link>
        </p>
      ) : (
        <>
          <p className="mt-1 text-soft">
            {taken.length === 1 ? '1 quiz' : `${taken.length} quizzes`} taken,{' '}
            {percent(right, taken.length * DAILY_MAX)}% right.
          </p>
          <p className="mt-3 min-h-5 text-sm text-soft" aria-hidden="true">
            {at ? (
              <>
                <strong className="text-fg">{words(at)}</strong> on {day(at.date, true)}
              </>
            ) : (
              'Tap or point at a day to see its score.'
            )}
          </p>
          <div className="mt-1 flex gap-2" aria-hidden="true" onMouseLeave={() => setShown(null)}>
            <div className="flex w-3 flex-col justify-between text-right text-xs leading-none text-muted">
              <span>{DAILY_MAX}</span>
              <span>0</span>
            </div>
            <div className="flex h-28 flex-1 border-y border-line">
              {days.map((d) => (
                <div
                  key={d.date}
                  className={`flex flex-1 items-end px-px ${shown === d.date ? 'bg-inset' : ''}`}
                  onMouseEnter={() => setShown(d.date)}
                  onClick={() => setShown(d.date)}
                >
                  {d.score === null ? null : (
                    <div
                      className="mx-auto w-full max-w-4 rounded-t bg-accent"
                      style={{ height: d.score ? `${(d.score / DAILY_MAX) * 100}%` : '3px' }}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-1 flex justify-between pl-5 text-xs text-muted" aria-hidden="true">
            <span>{day(days[0].date)}</span>
            <span>Today</span>
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer">Show as a list</summary>
            <ul className="mt-2 columns-2 gap-6">
              {[...taken].reverse().map((d) => (
                <li key={d.date}>
                  {day(d.date)}: <strong>{words(d)}</strong>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </div>
  )
}
