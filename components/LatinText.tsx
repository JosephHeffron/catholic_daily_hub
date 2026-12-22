'use client'

import { useState } from 'react'
import type { LatinStanza } from '@/lib/utils/latin'

/**
 * A text's verses, Latin beside English (stacked on phones). "Hide English" turns each
 * English verse into a button that reveals it, to test yourself. Nothing is stored.
 */
export default function LatinText({ stanzas }: { stanzas: LatinStanza[] }) {
  const [hidden, setHidden] = useState(false)
  const [shown, setShown] = useState<Set<number>>(new Set())

  function toggleHidden() {
    setHidden((h) => !h)
    setShown(new Set())
  }

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex justify-end">
        <button
          type="button"
          aria-pressed={hidden}
          onClick={toggleHidden}
          className="rounded-lg border border-line px-3 py-1 text-sm hover:bg-inset"
        >
          {hidden ? 'Show all English' : 'Hide English'}
        </button>
      </div>
      <div
        className="mt-3 hidden gap-x-6 text-sm font-medium text-muted sm:grid sm:grid-cols-2"
        aria-hidden="true"
      >
        <span>Latin</span>
        <span>English</span>
      </div>
      <ol className="mt-3 divide-y divide-line">
        {stanzas.map((s, i) => {
          const open = !hidden || shown.has(i)
          return (
            <li key={i} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-2">
              <p lang="la" className={`prayer ${s.refrain ? 'italic' : ''}`}>
                {s.la.map((line, j) => (
                  <span key={j} className="block">
                    {line}
                  </span>
                ))}
              </p>
              {open ? (
                <p className={`pl-4 text-soft sm:pl-0 ${s.refrain ? 'italic' : ''}`}>
                  {s.en.map((line, j) => (
                    <span key={j} className="block">
                      {line}
                    </span>
                  ))}
                </p>
              ) : (
                <div className="pl-4 sm:pl-0">
                  <button
                    type="button"
                    aria-label={`Show English of verse ${i + 1}`}
                    onClick={() => setShown((prev) => new Set(prev).add(i))}
                    className="rounded-lg border border-dashed border-line px-3 py-1 text-sm text-link hover:bg-inset"
                  >
                    Show English
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
