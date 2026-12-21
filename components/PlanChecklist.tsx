'use client'

import Link from 'next/link'
import { parseProgress, progressKey, toggleDay } from '@/lib/utils/planProgress'
import { createStoredValue } from '@/lib/storedValue'

export type ChecklistDay = {
  day: number
  dateLabel: string
  read: string
  readHref: string | null
  prayer: { title: string; text: string } | null
  line: string
  quiz: { href: string; label: string }
  /** One of our pages for the day, e.g. /confession. */
  more?: { href: string; label: string }
  /** Marks for the day, e.g. a fast. */
  note?: string
}

const stores = new Map<string, ReturnType<typeof createStoredValue<number[]>>>()
function storeFor(key: string, total: number) {
  let store = stores.get(key)
  if (!store) {
    store = createStoredValue<number[]>(key, [], {
      parse: (raw) => parseProgress(raw, total),
      stringify: (v) => JSON.stringify(v),
    })
    stores.set(key, store)
  }
  return store
}

/** A seasonal plan's days, each with a "Done" tick kept in this browser only. */
export default function PlanChecklist({
  id,
  year,
  days,
  today,
}: {
  id: string
  year: number
  days: ChecklistDay[]
  today?: number
}) {
  const store = storeFor(progressKey(id, year), days.length)
  const done = store.useValue()
  const percent = Math.round((done.length / days.length) * 100)

  return (
    <div className="space-y-4">
      <div className="card p-5 sm:p-6">
        <p className="text-sm font-medium" id="plan-progress-label">
          {done.length} of {days.length} days done
        </p>
        <div
          className="mt-2 h-3 overflow-hidden rounded-full bg-inset"
          role="progressbar"
          aria-labelledby="plan-progress-label"
          aria-valuemin={0}
          aria-valuemax={days.length}
          aria-valuenow={done.length}
        >
          <div className="h-full bg-lit" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted">
          Your ticks are saved in this browser only.
          {done.length > 0 && (
            <>
              {' '}
              <button
                type="button"
                className="underline hover:no-underline"
                onClick={() => store.write(null)}
              >
                Clear them
              </button>
            </>
          )}
        </p>
      </div>

      <ol className="space-y-3">
        {days.map((d) => {
          const isDone = done.includes(d.day)
          return (
            <li
              key={d.day}
              id={`day-${d.day}`}
              className={`card p-5 sm:p-6${d.day === today ? ' ring-2 ring-accent' : ''}${isDone ? ' bg-inset' : ''}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-serif text-2xl font-semibold">
                  Day {d.day} <span className="text-sm font-normal text-soft">· {d.dateLabel}</span>
                  {d.day === today && (
                    <span className="ml-2 rounded-full bg-accent px-2.5 py-0.5 align-middle font-sans text-xs font-semibold text-accent-ink">
                      Today
                    </span>
                  )}
                </h3>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={isDone}
                    onChange={() => store.write(toggleDay(done, d.day))}
                  />
                  Done
                </label>
              </div>
              {d.note && <p className="mt-1 text-sm font-medium">{d.note}</p>}
              <p className="mt-3 text-[1.05rem]">{d.line}</p>
              <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
                <li>
                  <span className="font-medium">Read: </span>
                  {d.readHref ? (
                    <Link className="text-link underline hover:no-underline" href={d.readHref}>
                      {d.read}
                    </Link>
                  ) : (
                    d.read
                  )}{' '}
                  <span className="text-muted">(Douay–Rheims)</span>
                </li>
                {d.prayer && (
                  <li>
                    <details>
                      <summary className="cursor-pointer">
                        <span className="font-medium">Pray: </span>
                        {d.prayer.title}
                      </summary>
                      <p className="prayer mt-1 whitespace-pre-line">{d.prayer.text}</p>
                    </details>
                  </li>
                )}
                {d.more && (
                  <li>
                    <span className="font-medium">Also: </span>
                    <Link className="text-link underline hover:no-underline" href={d.more.href}>
                      {d.more.label}
                    </Link>
                  </li>
                )}
                <li>
                  <span className="font-medium">Learn: </span>
                  <Link className="text-link underline hover:no-underline" href={d.quiz.href}>
                    {d.quiz.label}
                  </Link>
                </li>
              </ul>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
