'use client'

import { useEffect, useId, useState, useSyncExternalStore, type FormEvent } from 'react'
import type { Parish, ParishDetails, ParishSearchResult } from '@/lib/parishes/types'
import type { HolyDay } from '@/lib/utils/holyDays'

const STORAGE_KEY = 'myParish'
// The site's home page: its search link format could not be checked, so we don't build one.
const MASS_TIMES_DIRECTORY = 'https://masstimes.org/'
const RADII = [5, 10, 25, 50]

type DetailsResponse = ParishDetails & { holyDays: HolyDay[] }

// "My parish" lives only in this browser's localStorage. Read it as an external store so
// the server render (no storage) and the first client render agree.
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}
function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}
function setStored(parish: Parish | null) {
  try {
    if (parish) {
      const saved: Parish = { ...parish }
      delete saved.distanceMiles
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    } else localStorage.removeItem(STORAGE_KEY)
  } catch {}
  listeners.forEach(l => l())
}
function parseStored(raw: string | null): Parish | null {
  if (!raw) return null
  try {
    const p = JSON.parse(raw) as Parish
    return typeof p?.id === 'string' && typeof p?.name === 'string' ? p : null
  } catch {
    return null
  }
}

/** "17:30" → "5:30 PM" */
export function formatTime(t: string): string {
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const round = (n: number) => Math.round(n * 100) / 100

export default function ParishFinder() {
  const stored = useSyncExternalStore(subscribe, readStored, () => null)
  const myParish = parseStored(stored)
  const [query, setQuery] = useState('')
  const [radius, setRadius] = useState(10)
  const [result, setResult] = useState<ParishSearchResult | null>(null)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  async function search(body: Record<string, unknown>, label: string) {
    setBusy(true)
    setStatus(`Searching ${label}…`)
    try {
      const res = await fetch('/api/parishes/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, radius }),
      })
      const json = (await res.json()) as ParishSearchResult & { error?: string }
      if (json.error) {
        setResult(null)
        setStatus(json.error)
        return
      }
      setResult(json)
      const count = json.parishes.length
        ? `${json.parishes.length} ${json.parishes.length === 1 ? 'church' : 'churches'} within ${json.radiusMiles} miles${json.center.label ? ` of ${json.center.label}` : ''}.`
        : `No Catholic churches found within ${json.radiusMiles} miles. Try a larger radius.`
      // A message with results is a caveat (backup search); without results it is the error.
      setStatus(json.message ? (json.parishes.length ? `${count} ${json.message}` : json.message) : count)
    } catch {
      setStatus('Search failed. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (query.trim().length < 2) {
      setStatus('Enter a ZIP code or a city and state.')
      return
    }
    void search({ q: query.trim() }, `near ${query.trim()}`)
  }

  function useLocation() {
    if (!('geolocation' in navigator)) {
      setStatus('Your browser cannot share its location. Enter a ZIP code or city instead.')
      return
    }
    setStatus('Asking your browser for your location…')
    navigator.geolocation.getCurrentPosition(
      pos =>
        void search(
          { lat: round(pos.coords.latitude), lon: round(pos.coords.longitude) },
          'near you',
        ),
      () => setStatus('Location was not shared. Enter a ZIP code or city instead.'),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 600_000 },
    )
  }

  return (
    <div className="space-y-6">
      {myParish && (
        <section aria-labelledby="my-parish-heading" className="space-y-2">
          <h3 id="my-parish-heading" className="text-lg font-semibold">
            My parish
          </h3>
          <ParishCard parish={myParish} isMine headingLevel={4} initiallyOpen />
        </section>
      )}

      <section aria-labelledby="search-heading" className="card p-4 space-y-3">
        <h3 id="search-heading" className="text-lg font-semibold">
          {myParish ? 'Find another parish' : 'Find your parish'}
        </h3>
        <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col">
            <label htmlFor="parish-q" className="text-sm text-neutral-300">
              ZIP code or city
            </label>
            <input
              id="parish-q"
              name="q"
              type="text"
              inputMode="search"
              autoComplete="postal-code"
              placeholder="e.g. 10001 or Omaha, NE"
              value={query}
              onChange={e => setQuery(e.target.value)}
              maxLength={100}
              className="mt-1 w-56 rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2"
            />
          </div>
          <div className="flex flex-col">
            <label htmlFor="parish-radius" className="text-sm text-neutral-300">
              Within
            </label>
            <select
              id="parish-radius"
              value={radius}
              onChange={e => setRadius(Number(e.target.value))}
              className="mt-1 rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2"
            >
              {RADII.map(r => (
                <option key={r} value={r}>
                  {r} miles
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-600 disabled:opacity-60"
          >
            Search
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={useLocation}
            className="rounded-lg border border-neutral-600 px-4 py-2 hover:bg-neutral-800 disabled:opacity-60"
          >
            Use my location
          </button>
        </form>
        <p className="text-xs text-neutral-400">
          Your location is used once for this search, rounded to about a kilometre, and never
          stored.
        </p>
      </section>

      <p role="status" aria-live="polite" className="text-sm text-neutral-300">
        {status}
      </p>

      {result && result.parishes.length > 0 && (
        <section aria-labelledby="results-heading">
          <h3 id="results-heading" className="sr-only">
            Search results
          </h3>
          <ul className="space-y-3">
            {result.parishes.map(p => (
              <li key={p.id}>
                <ParishCard parish={p} isMine={myParish?.id === p.id} headingLevel={4} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function ParishCard({
  parish,
  isMine,
  headingLevel,
  initiallyOpen = false,
}: {
  parish: Parish
  isMine: boolean
  headingLevel: 3 | 4
  initiallyOpen?: boolean
}) {
  const panelId = useId()
  const [open, setOpen] = useState(initiallyOpen)
  const Heading = headingLevel === 3 ? 'h3' : 'h4'
  return (
    <article className="card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Heading className="font-semibold">{parish.name}</Heading>
        {typeof parish.distanceMiles === 'number' && (
          <span className="text-sm text-neutral-400">{parish.distanceMiles} mi</span>
        )}
      </div>
      {parish.address && <p className="text-sm text-neutral-300">{parish.address}</p>}
      <p className="text-sm">
        {parish.website && (
          <a
            className="text-emerald-400 underline hover:no-underline"
            href={parish.website}
            target="_blank"
            rel="noreferrer"
          >
            Parish website
          </a>
        )}
        {parish.website && parish.phone && <span className="text-neutral-500"> · </span>}
        {parish.phone && (
          <a
            className="text-emerald-400 underline hover:no-underline"
            href={`tel:${parish.phone.replace(/[^\d+]/g, '')}`}
          >
            {parish.phone}
          </a>
        )}
        {(parish.website || parish.phone) && <span className="text-neutral-500"> · </span>}
        {/* Link only: we never copy MassTimes.org's listings. */}
        <a
          className="text-emerald-400 underline hover:no-underline"
          href={MASS_TIMES_DIRECTORY}
          target="_blank"
          rel="noreferrer"
        >
          Search MassTimes.org
        </a>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(o => !o)}
          className="rounded-lg border border-neutral-600 px-3 py-1.5 text-sm hover:bg-neutral-800"
        >
          {open ? 'Hide times' : 'Mass & confession times'}
        </button>
        <button
          type="button"
          onClick={() => setStored(isMine ? null : parish)}
          aria-pressed={isMine}
          className="rounded-lg border border-neutral-600 px-3 py-1.5 text-sm hover:bg-neutral-800"
        >
          {isMine ? '★ My parish (remove)' : 'Set as my parish'}
        </button>
      </div>
      <div id={panelId} hidden={!open} className="mt-4">
        {open && <ParishDetailsPanel parish={parish} />}
      </div>
    </article>
  )
}

const detailsCache = new Map<string, Promise<DetailsResponse | { error: string }>>()

function loadDetails(id: string): Promise<DetailsResponse | { error: string }> {
  let p = detailsCache.get(id)
  if (!p) {
    p = fetch(`/api/parishes/${encodeURIComponent(id)}`)
      .then(r => r.json() as Promise<DetailsResponse | { error: string }>)
      .catch(() => ({ error: 'Could not load this parish. Check your connection and try again.' }))
    detailsCache.set(id, p)
    // Let a failed or not-yet-ready answer be fetched again next time.
    void p.then(d => {
      if ('error' in d || d.status !== 'ok') detailsCache.delete(id)
    })
  }
  return p
}

function useDetails(id: string) {
  const [state, setState] = useState<{
    id: string
    data: DetailsResponse | { error: string }
  } | null>(null)
  useEffect(() => {
    let live = true
    void loadDetails(id).then(data => {
      if (live) setState({ id, data })
    })
    return () => {
      live = false
    }
  }, [id])
  return state?.id === id ? state.data : null
}

const STATUS_TEXT: Record<Exclude<ParishDetails['status'], 'ok'>, string> = {
  'no-website':
    'OpenStreetMap lists no website for this church, so we could not look up its times.',
  unreachable:
    "We couldn't read this parish's website just now (it may be down, or it asks automated readers not to). Please check it directly.",
  unreadable:
    "We read this parish's website but couldn't find a weekly schedule. Please check the website or bulletin.",
  disabled: 'Reading Mass times from parish websites is not switched on for this site yet.',
  busy: 'Many parishes are being looked up right now. Please try again in a few minutes.',
}

function ParishDetailsPanel({ parish }: { parish: Parish }) {
  const data = useDetails(parish.id)
  if (!data) {
    return (
      <p role="status" className="text-sm text-neutral-300">
        Reading the parish website… (the first look can take up to half a minute)
      </p>
    )
  }
  if ('error' in data)
    return (
      <p role="status" className="text-sm text-neutral-300">
        {data.error}
      </p>
    )

  const s = data.schedule
  const weekend = s?.masses.filter(m => m.vigil || m.day === 'Sunday') ?? []
  const weekday = s?.masses.filter(m => !(m.vigil || m.day === 'Sunday')) ?? []
  const nextHolyDays = data.holyDays.filter(h => h.obligation).slice(0, 2)
  const labelOf = (m: { day: string; vigil?: boolean }) => (m.vigil ? 'Saturday (vigil)' : m.day)
  const mass = (m: { time: string; language?: string; note?: string }) =>
    formatTime(m.time) + (m.language || m.note ? ` (${[m.language, m.note].filter(Boolean).join(', ')})` : '')

  const byRules = data.method === 'rules'

  return (
    <div className="space-y-4 text-sm">
      {data.status !== 'ok' && <p className="text-neutral-300">{STATUS_TEXT[data.status]}</p>}
      {data.parish.serviceTimes && (
        <p className="text-neutral-300">
          <span className="font-medium">Listed in OpenStreetMap:</span> {data.parish.serviceTimes}
        </p>
      )}

      {s && (
        <>
          {(byRules || s.confidence === 'low') && (
            <p className="rounded-lg border border-amber-700 bg-amber-950/40 p-2 text-amber-200">
              {byRules
                ? 'These times were picked out of the website by simple pattern matching, so they may be incomplete or wrong.'
                : 'The website was unclear about its schedule, so these times may be incomplete.'}
            </p>
          )}
          {weekend.length > 0 && (
            <TimeList title="Weekend Masses" rows={weekend.map(m => [labelOf(m), mass(m)])} />
          )}
          {weekday.length > 0 && (
            <TimeList title="Weekday Masses" rows={weekday.map(m => [m.day, mass(m)])} />
          )}
          {(s.confessions.length > 0 || s.confessionNote) && (
            <TimeList
              title="Confession"
              rows={s.confessions.map(c => [
                c.day,
                `${formatTime(c.start)}${c.end ? `–${formatTime(c.end)}` : ''}${c.note ? ` (${c.note})` : ''}`,
              ])}
              note={s.confessionNote}
            />
          )}
          {s.adoration && (
            <p>
              <span className="font-medium">Adoration:</span> {s.adoration}
            </p>
          )}
          {s.officeHours && (
            <p>
              <span className="font-medium">Office hours:</span> {s.officeHours}
            </p>
          )}
        </>
      )}

      <div>
        <h5 className="font-medium">Holy days of obligation</h5>
        {s && (s.holyDayMasses.length > 0 || s.holyDayNote) && (
          <p className="text-neutral-300">
            This parish:{' '}
            {[
              s.holyDayMasses
                .map(h => [formatTime(h.time), h.note].filter(Boolean).join(' '))
                .join(', '),
              s.holyDayNote,
            ]
              .filter(Boolean)
              .join('. ')}
          </p>
        )}
        <ul className="mt-1 space-y-1">
          {nextHolyDays.map(h => (
            <li key={h.date}>
              <span className="text-neutral-300">{formatDate(h.date)}:</span> {h.name}
              {h.note && <span className="block text-xs text-neutral-400">{h.note}</span>}
            </li>
          ))}
        </ul>
      </div>

      {data.news.length > 0 && (
        <div>
          <h5 className="font-medium">Parish news</h5>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {data.news.map(n => (
              <li key={n.link}>
                <a
                  className="text-emerald-400 underline hover:no-underline"
                  href={n.link}
                  target="_blank"
                  rel="noreferrer"
                >
                  {n.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.bulletinUrl && (
        <p>
          <a
            className="text-emerald-400 underline hover:no-underline"
            href={data.bulletinUrl}
            target="_blank"
            rel="noreferrer"
          >
            Latest bulletin
          </a>
        </p>
      )}

      {data.status === 'ok' && (
        <p className="text-xs text-neutral-400">
          {byRules ? 'Found automatically on' : 'Read automatically by an AI model from'}{' '}
          {data.sources.map((u, i) => (
            <span key={u}>
              {i > 0 && ', '}
              <a className="underline hover:no-underline" href={u} target="_blank" rel="noreferrer">
                {new URL(u).pathname === '/' ? 'the home page' : new URL(u).pathname}
              </a>
            </span>
          ))}{' '}
          {byRules ? 'by pattern matching ' : ''}on{' '}
          {new Date(data.checkedAt).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
          . Schedules change and the reading can be wrong: please confirm with the parish.
        </p>
      )}
    </div>
  )
}

function TimeList({
  title,
  rows,
  note,
}: {
  title: string
  rows: [string, string][]
  note?: string
}) {
  // One line per day: "Sunday  8:00 AM, 10:30 AM, 1:00 PM (Spanish)". Rows arrive sorted by day.
  const days: [string, string[]][] = []
  for (const [day, text] of rows) {
    const last = days[days.length - 1]
    if (last && last[0] === day) last[1].push(text)
    else days.push([day, [text]])
  }
  return (
    <div>
      <h5 className="font-medium">{title}</h5>
      {rows.length > 0 && (
        <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
          {days.map(([day, texts]) => (
            <div key={day} className="contents">
              <dt className="text-neutral-400">{day}</dt>
              <dd>{texts.join(', ')}</dd>
            </div>
          ))}
        </dl>
      )}
      {note && <p className="text-neutral-300">{note}</p>}
    </div>
  )
}
