'use client'

import { useEffect } from 'react'
import { HIDDEN_KEY, HIDEABLE_CARDS, parseHidden, type CardId } from '@/lib/layout/cards'
import { createStoredValue } from '@/lib/storedValue'

const hiddenStore = createStoredValue<CardId[]>(HIDDEN_KEY, [], {
  parse: (raw) => parseHidden(raw),
  stringify: (ids) => JSON.stringify(ids),
})

/** Show or hide cards on the day pages. Saved in this browser only (lib/layout/cards.ts). */
export default function CustomiseCard({ cards }: { cards: readonly CardId[] }) {
  const hidden = hiddenStore.useValue()

  // The layout's inline script set data-hide before paint; keep it in step after changes
  // here or in another tab.
  useEffect(() => {
    const root = document.documentElement
    if (hidden.length) root.setAttribute('data-hide', hidden.join(' '))
    else root.removeAttribute('data-hide')
  }, [hidden])

  const toggle = (id: CardId, show: boolean) => {
    const next = HIDEABLE_CARDS.map((c) => c.id).filter((c) =>
      c === id ? !show : hidden.includes(c),
    )
    hiddenStore.write(next.length ? next : null)
  }

  const options = HIDEABLE_CARDS.filter((c) => cards.includes(c.id))
  const count = hidden.filter((id) => cards.includes(id)).length

  return (
    <details className="card col-span-full p-4">
      <summary className="cursor-pointer font-semibold">
        Customise this page{count > 0 ? ` (${count} hidden)` : ''}
      </summary>
      <fieldset className="mt-3">
        <legend className="text-sm text-soft">Show these cards:</legend>
        <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {options.map((c) => (
            <li key={c.id}>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={!hidden.includes(c.id)}
                  onChange={(e) => toggle(c.id, e.target.checked)}
                />
                {c.label}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="rounded-lg border border-line px-3 py-1.5 text-sm disabled:opacity-60"
          disabled={hidden.length === 0}
          onClick={() => hiddenStore.write(null)}
        >
          Reset layout
        </button>
        <p className="text-xs text-muted">
          Saved in this browser only. The readings, saint, prayer and rosary always show.
        </p>
      </div>
    </details>
  )
}
