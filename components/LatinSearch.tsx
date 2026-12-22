'use client'

import Link from 'next/link'
import { useId, useMemo, useState } from 'react'
import { searchKey } from '@/lib/utils/searchKey'

export type LatinListItem = {
  slug: string
  title: string
  english: string
  season?: string
  kind: string
  search: string
}

/** The list of Latin texts, grouped, with a search box. Rendered on the server too. */
export default function LatinSearch({
  groups,
  items,
}: {
  groups: { kind: string; heading: string }[]
  items: LatinListItem[]
}) {
  const [query, setQuery] = useState('')
  const id = useId()
  const keyed = useMemo(() => items.map((i) => ({ i, key: searchKey(i.search) })), [items])
  const words = searchKey(query).split(/\s+/).filter(Boolean)
  const shown =
    words.length === 0
      ? items
      : keyed.filter(({ key }) => words.every((w) => key.includes(w))).map(({ i }) => i)

  return (
    <div className="space-y-4">
      <div className="card p-5 sm:p-6">
        <label htmlFor={id} className="font-medium">
          Search prayers and hymns
        </label>
        <input
          id={id}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. Ave, Christmas, Spirit"
          autoComplete="off"
          className="mt-1 block w-full rounded-lg border border-line bg-surface px-3 py-2 text-fg"
        />
        <p className="mt-1 text-sm text-muted" aria-live="polite">
          {words.length === 0
            ? `${items.length} texts`
            : shown.length === 1
              ? '1 match'
              : `${shown.length} matches`}
        </p>
      </div>

      {shown.length === 0 ? (
        <p className="card p-5 sm:p-6 text-soft">
          Nothing matches “{query.trim()}”. Try a word in Latin or English.
        </p>
      ) : (
        groups.map((g) => {
          const list = shown.filter((i) => i.kind === g.kind)
          if (list.length === 0) return null
          return (
            <section key={g.kind} className="card p-5 sm:p-6" aria-labelledby={`${id}-${g.kind}`}>
              <h2 id={`${id}-${g.kind}`} className="text-2xl font-semibold">
                {g.heading}
              </h2>
              <ul className="mt-2 divide-y divide-line">
                {list.map((i) => (
                  <li key={i.slug} className="py-2">
                    <Link
                      href={`/latin/${i.slug}`}
                      className="font-serif text-lg text-link underline decoration-1 underline-offset-4 hover:decoration-2"
                      lang="la"
                    >
                      {i.title}
                    </Link>
                    <span className="block text-sm text-soft">
                      {i.english}
                      {i.season && <span className="text-muted"> · {i.season}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )
        })
      )}
    </div>
  )
}
