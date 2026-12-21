'use client'

import Link from 'next/link'
import { useId, useMemo, useState } from 'react'
import type { SaintIndexEntry } from '@/lib/utils/saintIndex'
import { searchKey } from '@/lib/utils/searchKey'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const RANK_LABEL: Record<string, string> = {
  solemnity: 'Solemnity',
  feast: 'Feast',
  memorial: 'Memorial',
  'optional memorial': 'Optional memorial',
  commemoration: 'Commemoration',
}

/**
 * The year's saints and feasts, grouped by month, with a search box that filters them.
 * Rendered on the server too, so the whole list is there before (or without) JavaScript.
 */
export default function SaintSearch({ entries }: { entries: SaintIndexEntry[] }) {
  const [query, setQuery] = useState('')
  const id = useId()
  const keyed = useMemo(
    () => entries.map((e) => ({ e, key: searchKey(`${e.name} ${e.short}`) })),
    [entries],
  )
  const words = searchKey(query).split(/\s+/).filter(Boolean)
  const shown =
    words.length === 0
      ? entries
      : keyed.filter(({ key }) => words.every((w) => key.includes(w))).map(({ e }) => e)

  const months: [number, SaintIndexEntry[]][] = []
  for (const e of shown) {
    const m = Number(e.date.slice(5, 7)) - 1
    const last = months[months.length - 1]
    if (last && last[0] === m) last[1].push(e)
    else months.push([m, [e]])
  }

  return (
    <div className="space-y-4">
      <div className="card p-5 sm:p-6">
        <label htmlFor={id} className="font-medium">
          Search saints and feasts
        </label>
        <input
          id={id}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. Joseph, Teresa, martyrs"
          autoComplete="off"
          className="mt-1 block w-full rounded-lg border border-line bg-surface px-3 py-2 text-fg"
        />
        <p className="mt-1 text-sm text-muted" aria-live="polite">
          {words.length === 0
            ? `${entries.length} celebrations`
            : shown.length === 1
              ? '1 match'
              : `${shown.length} matches`}
        </p>
      </div>

      {shown.length === 0 ? (
        <p className="card p-5 sm:p-6 text-soft">
          No saint or feast matches “{query.trim()}”. Try part of the name.
        </p>
      ) : (
        months.map(([m, list]) => (
          <section key={m} className="card p-5 sm:p-6" aria-labelledby={`${id}-m${m}`}>
            <h2 id={`${id}-m${m}`} className="text-2xl font-semibold">
              {MONTHS[m]}
            </h2>
            <ul className="mt-2 divide-y divide-line">
              {list.map((e) => (
                <li key={`${e.date}-${e.name}`} className="flex gap-3 py-1.5">
                  <span className="w-8 shrink-0 text-right tabular-nums text-muted">
                    {Number(e.date.slice(8))}
                  </span>
                  <span>
                    <Link
                      href={e.href}
                      className="text-link underline decoration-1 underline-offset-4 hover:decoration-2"
                    >
                      {e.name}
                    </Link>
                    <span className="ml-2 text-xs text-muted">{RANK_LABEL[e.rank] ?? e.rank}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
