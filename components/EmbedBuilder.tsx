'use client'

import { useState } from 'react'
import { copyText } from '@/lib/clipboard'
import { EMBED_TILES, embedSnippet, type EmbedTheme, type EmbedTile } from '@/lib/embed/today'

const TILE_LABEL: Record<EmbedTile, string> = {
  day: 'Date and celebration',
  saint: 'Saint of the day',
  gospel: 'Today’s Gospel (citation and link)',
  question: 'A question to ponder',
  quiz: 'Daily quiz link',
}

const THEME_LABEL: Record<EmbedTheme, string> = {
  auto: 'Follow the visitor’s setting',
  light: 'Light',
  dark: 'Dark',
}

/** Builds the <iframe> snippet for a parish website, with a live preview. Nothing is stored. */
export default function EmbedBuilder({ base }: { base: string }) {
  const [tiles, setTiles] = useState<EmbedTile[]>([...EMBED_TILES])
  const [theme, setTheme] = useState<EmbedTheme>('auto')
  const [status, setStatus] = useState('')
  const snippet = embedSnippet(base, { tiles, theme })
  const preview = snippet.match(/src="([^"]+)"/)?.[1]?.replace(base, '') ?? '/embed/today'
  const height = Number(snippet.match(/height="(\d+)"/)?.[1] ?? 400)

  function toggle(t: EmbedTile) {
    setStatus('')
    setTiles((cur) => {
      const next = cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]
      return next.length ? EMBED_TILES.filter((x) => next.includes(x)) : cur
    })
  }

  async function copy() {
    setStatus(
      (await copyText(snippet))
        ? 'Copied. Paste it into your website’s page editor (an “HTML” or “embed” block).'
        : 'Copy failed: select the code above and copy it.',
    )
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <fieldset className="card p-5 sm:p-6">
          <legend className="float-left mb-2 w-full font-serif text-2xl font-semibold">
            What to show
          </legend>
          <ul className="clear-both space-y-1">
            {EMBED_TILES.map((t) => (
              <li key={t}>
                <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-inset">
                  <input type="checkbox" checked={tiles.includes(t)} onChange={() => toggle(t)} />
                  {TILE_LABEL[t]}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <fieldset className="card p-5 sm:p-6">
          <legend className="float-left mb-2 w-full font-serif text-2xl font-semibold">
            Colours
          </legend>
          <ul className="clear-both space-y-1">
            {(Object.keys(THEME_LABEL) as EmbedTheme[]).map((t) => (
              <li key={t}>
                <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-inset">
                  <input
                    type="radio"
                    name="theme"
                    checked={theme === t}
                    onChange={() => {
                      setTheme(t)
                      setStatus('')
                    }}
                  />
                  {THEME_LABEL[t]}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <div className="card p-5 sm:p-6">
          <label htmlFor="snippet" className="block font-serif text-2xl font-semibold">
            Code for your website
          </label>
          <textarea
            id="snippet"
            readOnly
            value={snippet}
            rows={5}
            className="mt-3 w-full rounded-lg border border-line bg-inset p-3 font-mono text-xs text-fg"
            onFocus={(e) => e.currentTarget.select()}
          />
          <button type="button" onClick={copy} className="btn-primary mt-3">
            Copy the code
          </button>
          <p className="mt-2 text-sm text-soft" role="status">
            {status}
          </p>
        </div>
      </div>
      <div>
        <h2 className="mb-3 font-serif text-2xl font-semibold">Preview</h2>
        <iframe
          src={preview}
          title="Preview of the parish embed"
          width="100%"
          height={height}
          className="rounded-xl border border-line bg-surface shadow-sm"
          style={{ maxWidth: 420 }}
        />
      </div>
    </div>
  )
}
