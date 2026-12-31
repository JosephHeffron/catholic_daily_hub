'use client'

import Link from 'next/link'
import { useId, useState, useSyncExternalStore, type FormEvent } from 'react'
import { STATUS_TEXT, formatDate, formatMiles, formatTime } from '@/components/parishText'
import { countChurch } from '@/lib/analytics/client'
import { parseStored, readStored, setStored, subscribe, useDetails } from '@/lib/parishes/client'
import { viewParishes, type ParishSort } from '@/lib/parishes/listView'
import { osmPageUrl } from '@/lib/parishes/osmLink'
import { PAGE_SIZE, pageCount, readSearchStream } from '@/lib/parishes/searchStream'
import type { Parish, ParishSearchResult } from '@/lib/parishes/types'
import { toISODate } from '@/lib/utils/date'
import ChurchTitle from './ChurchTitle'
import OurTimesNote from './OurTimesNote'

// The site's home page: its search link format could not be checked, so we don't build one.
const MASS_TIMES_DIRECTORY = 'https://masstimes.org/'
const RADII = [5, 10, 25, 50]

const round = (n: number) => Math.round(n * 100) / 100

export default function ParishFinder() {
  const stored = useSyncExternalStore(subscribe, readStored, () => null)
  const myParish = parseStored(stored)
  const [query, setQuery] = useState('')
  const [radius, setRadius] = useState(10)
  const [result, setResult] = useState<ParishSearchResult | null>(null)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [page, setPage] = useState(0)
  const [nameFilter, setNameFilter] = useState('')
  const [sort, setSort] = useState<ParishSort>('distance')

  function finalStatus(json: ParishSearchResult): string {
    const count = json.parishes.length
      ? `${json.parishes.length} ${json.parishes.length === 1 ? 'church' : 'churches'} within ${json.radiusMiles} miles${json.center.label ? ` of ${json.center.label}` : ''}.`
      : `No Catholic churches found within ${json.radiusMiles} miles. Try a larger radius.`
    // A message with results is a caveat (backup search); without results it is the error.
    return json.message ? (json.parishes.length ? `${count} ${json.message}` : json.message) : count
  }

  async function search(body: Record<string, unknown>, label: string) {
    setBusy(true)
    setResult(null)
    setPage(0)
    setNameFilter('')
    setStatus(`Searching ${label}…`)
    try {
      const res = await fetch('/api/parishes/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, radius }),
      })
      // Errors (a bad request, a place not found) come as plain JSON; results as a stream.
      if (!res.body || !(res.headers.get('content-type') ?? '').includes('ndjson')) {
        const json = (await res.json()) as ParishSearchResult & { error?: string }
        if (json.error) {
          setStatus(json.error)
          return
        }
        setResult(json)
        setStatus(finalStatus(json))
        return
      }
      let announced = false
      let finished = false
      await readSearchStream(res.body, (event) => {
        if (event.type === 'error') {
          finished = true
          setResult(null)
          setStatus(event.message)
          return
        }
        setResult(event)
        if (event.type === 'done') {
          finished = true
          setStatus(finalStatus(event))
        } else if (!announced && event.parishes.length) {
          // Announced once, not on every update.
          announced = true
          setStatus('Showing the nearest churches found so far; still searching…')
        }
      })
      if (!finished) setStatus('The search stopped early. Please try again.')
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
      (pos) =>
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
          <h3 id="my-parish-heading" className="font-serif text-lg font-semibold">
            My parish
          </h3>
          <ParishCard parish={myParish} isMine headingLevel={4} initiallyOpen />
        </section>
      )}

      <section aria-labelledby="search-heading" className="card p-5 sm:p-6 space-y-3">
        <h3 id="search-heading" className="font-serif text-lg font-semibold">
          {myParish ? 'Find another parish' : 'Find your parish'}
        </h3>
        <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col">
            <label htmlFor="parish-q" className="text-sm text-soft">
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
              onChange={(e) => setQuery(e.target.value)}
              maxLength={100}
              className="field mt-1 w-56"
            />
          </div>
          <div className="flex flex-col">
            <label htmlFor="parish-radius" className="text-sm text-soft">
              Within
            </label>
            <select
              id="parish-radius"
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="field mt-1"
            >
              {RADII.map((r) => (
                <option key={r} value={r}>
                  {r} miles
                </option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={busy} className="btn-primary">
            Search
          </button>
          <button type="button" disabled={busy} onClick={useLocation} className="btn-ghost">
            Use my location
          </button>
        </form>
        <p className="text-xs text-muted">
          Your location is used once for this search, rounded to about a kilometre, and never
          stored.
        </p>
      </section>

      <p role="status" aria-live="polite" className="text-sm text-soft">
        {status}
      </p>

      {result && result.parishes.length > 0 && (
        <Results
          all={result.parishes}
          nameFilter={nameFilter}
          onNameFilter={(v) => {
            setNameFilter(v)
            setPage(0)
          }}
          sort={sort}
          onSort={(v) => {
            setSort(v)
            setPage(0)
          }}
          page={page}
          loading={busy}
          onPage={setPage}
          myParishId={myParish?.id}
        />
      )}
    </div>
  )
}

/** A name filter and sort, then one page of results with Previous / Next under it. */
function Results({
  all,
  nameFilter,
  onNameFilter,
  sort,
  onSort,
  page: requestedPage,
  loading,
  onPage,
  myParishId,
}: {
  all: Parish[]
  nameFilter: string
  onNameFilter: (value: string) => void
  sort: ParishSort
  onSort: (value: ParishSort) => void
  page: number
  loading: boolean
  onPage: (page: number) => void
  myParishId?: string
}) {
  const ids = useId()
  const parishes = viewParishes(all, nameFilter, sort)
  const filtered = parishes.length !== all.length
  const page = Math.max(0, Math.min(requestedPage, pageCount(parishes.length) - 1))
  const first = page * PAGE_SIZE
  const shown = parishes.slice(first, first + PAGE_SIZE)
  const hasNext = parishes.length > first + PAGE_SIZE
  // While the search runs, a full page means more may come.
  const waitingForNext = !hasNext && loading && shown.length === PAGE_SIZE
  const go = (to: number) => {
    onPage(to)
    document.getElementById('results-heading')?.scrollIntoView({ block: 'start' })
  }
  return (
    <section aria-labelledby="results-heading" className="space-y-3">
      <h3 id="results-heading" className="sr-only">
        Search results
      </h3>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col">
          <label htmlFor={`${ids}-name`} className="text-sm text-soft">
            Filter by name
          </label>
          <input
            id={`${ids}-name`}
            type="search"
            placeholder="e.g. St. Monica"
            value={nameFilter}
            onChange={(e) => onNameFilter(e.target.value)}
            maxLength={100}
            className="field mt-1 w-56"
          />
        </div>
        <div className="flex flex-col">
          <label htmlFor={`${ids}-sort`} className="text-sm text-soft">
            Sort by
          </label>
          <select
            id={`${ids}-sort`}
            value={sort}
            onChange={(e) => onSort(e.target.value as ParishSort)}
            className="field mt-1"
          >
            <option value="distance">Distance (nearest first)</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </div>
      </div>
      {parishes.length === 0 && (
        <p className="text-sm text-soft">
          No church {loading ? 'found so far ' : ''}has “{nameFilter.trim()}” in its name.
        </p>
      )}
      <ul className="grid items-start gap-4 lg:grid-cols-2">
        {shown.map((p) => (
          <li key={p.id}>
            <ParishCard parish={p} isMine={myParishId === p.id} headingLevel={4} />
          </li>
        ))}
      </ul>
      <nav aria-label="Result pages" className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-soft">
          {parishes.length > 0 && (
            <>
              Showing {first + 1}–{first + shown.length} of {parishes.length}
              {filtered ? ` matching (${all.length} in all)` : ''}
              {loading ? ' so far' : ''}
            </>
          )}
        </p>
        {(page > 0 || hasNext || waitingForNext) && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => go(page - 1)}
              disabled={page === 0}
              className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium hover:bg-inset disabled:opacity-60"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => go(page + 1)}
              disabled={!hasNext}
              className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium hover:bg-inset disabled:opacity-60"
            >
              {waitingForNext
                ? 'Loading more…'
                : hasNext
                  ? `Next ${Math.min(PAGE_SIZE, parishes.length - first - PAGE_SIZE)}`
                  : 'Next'}
            </button>
          </div>
        )}
      </nav>
    </section>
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
  const correctUrl = osmPageUrl(parish.id)
  return (
    <article className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Heading className="font-serif text-2xl font-semibold leading-snug">
          {parish.name}
          <ChurchTitle title={parish.title} />
        </Heading>
        {typeof parish.distanceMiles === 'number' && (
          <span className="rounded-full bg-inset px-3 py-1 text-xs font-semibold text-soft">
            {formatMiles(parish.distanceMiles)}
          </span>
        )}
      </div>
      {parish.aka?.length ? (
        <p className="text-sm text-muted">Also known as {parish.aka.join(', ')}</p>
      ) : null}
      {parish.address && <p className="text-sm text-soft">{parish.address}</p>}
      <p className="text-sm">
        {parish.website && (
          <a
            className="text-link underline hover:no-underline"
            href={parish.website}
            target="_blank"
            rel="noreferrer"
          >
            Parish website
          </a>
        )}
        {parish.website && parish.phone && <span className="text-muted"> · </span>}
        {parish.phone && (
          <a
            className="text-link underline hover:no-underline"
            href={`tel:${parish.phone.replace(/[^\d+]/g, '')}`}
          >
            {parish.phone}
          </a>
        )}
        {(parish.website || parish.phone) && <span className="text-muted"> · </span>}
        {/* Link only: we never copy MassTimes.org's listings. */}
        <a
          className="text-link underline hover:no-underline"
          href={MASS_TIMES_DIRECTORY}
          target="_blank"
          rel="noreferrer"
        >
          Search MassTimes.org
        </a>
      </p>
      {correctUrl && (
        <p className="mt-1 text-xs">
          <a
            className="text-muted underline hover:no-underline"
            href={correctUrl}
            target="_blank"
            rel="noreferrer"
          >
            Correct this church on OpenStreetMap
          </a>
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => {
            if (!open) countChurch(parish.id)
            setOpen(!open)
          }}
          className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium hover:bg-inset"
        >
          {open ? 'Hide times' : 'Mass & confession times'}
        </button>
        <button
          type="button"
          onClick={() => setStored(isMine ? null : parish)}
          aria-pressed={isMine}
          className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium hover:bg-inset"
        >
          {isMine ? '★ My parish (remove)' : 'Set as my parish'}
        </button>
      </div>
      <div
        id={panelId}
        hidden={!open}
        className="mt-5 rounded-lg border border-line bg-page p-4 sm:p-5"
      >
        {open && <ParishDetailsPanel parish={parish} />}
      </div>
    </article>
  )
}

function ParishDetailsPanel({ parish }: { parish: Parish }) {
  const data = useDetails(parish.id)
  if (!data) {
    return (
      <p role="status" className="text-sm text-soft">
        Reading the parish website… (the first look can take up to half a minute)
      </p>
    )
  }
  if ('error' in data)
    return (
      <p role="status" className="text-sm text-soft">
        {data.error}
      </p>
    )

  const s = data.schedule
  const weekend = s?.masses.filter((m) => m.vigil || m.day === 'Sunday') ?? []
  const weekday = s?.masses.filter((m) => !(m.vigil || m.day === 'Sunday')) ?? []
  const nextHolyDays = data.holyDays.filter((h) => h.obligation).slice(0, 2)
  const labelOf = (m: { day: string; vigil?: boolean }) => (m.vigil ? 'Saturday (vigil)' : m.day)
  const mass = (m: { time: string; language?: string; note?: string }) =>
    formatTime(m.time) +
    (m.language || m.note ? ` (${[m.language, m.note].filter(Boolean).join(', ')})` : '')

  const byRules = data.method === 'rules'

  return (
    <div className="space-y-4 text-sm">
      {data.status !== 'ok' && <p className="text-soft">{STATUS_TEXT[data.status]}</p>}
      {/* OpenStreetMap lists none, but we know it from reading the church's times. */}
      {!parish.website && data.parish.website && (
        <p>
          <a
            className="text-link underline hover:no-underline"
            href={data.parish.website}
            target="_blank"
            rel="noreferrer"
          >
            Parish website
          </a>
        </p>
      )}
      {data.parish.serviceTimes && !data.ours && (
        <p className="text-soft">
          <span className="font-medium">Listed in OpenStreetMap:</span> {data.parish.serviceTimes}
        </p>
      )}

      {s && (
        <>
          {(byRules || s.confidence === 'low') && (
            <p className="rounded-lg border border-gold bg-inset p-3 text-fg">
              {byRules
                ? 'These times were picked out of the website by simple pattern matching, so they may be incomplete or wrong.'
                : 'The website was unclear about its schedule, so these times may be incomplete.'}
            </p>
          )}
          {weekend.length > 0 && (
            <TimeList title="Weekend Masses" rows={weekend.map((m) => [labelOf(m), mass(m)])} />
          )}
          {weekday.length > 0 && (
            <TimeList title="Weekday Masses" rows={weekday.map((m) => [m.day, mass(m)])} />
          )}
          {(s.confessions.length > 0 || s.confessionNote) && (
            <TimeList
              title="Confession"
              rows={s.confessions.map((c) => [
                c.day,
                `${formatTime(c.start)}${c.end ? `–${formatTime(c.end)}` : ''}${c.note ? ` (${c.note})` : ''}`,
              ])}
              note={s.confessionNote}
            />
          )}
          {(s.confessions.length > 0 || s.confessionNote) && (
            <p>
              <Link
                href="/confession"
                className="text-link underline decoration-1 underline-offset-4 hover:decoration-2"
              >
                How to go to Confession
              </Link>
            </p>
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
        <h5 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
          Holy days of obligation
        </h5>
        {s && (s.holyDayMasses.length > 0 || s.holyDayNote) && (
          <p className="text-soft">
            This parish:{' '}
            {[
              s.holyDayMasses
                .map((h) => [formatTime(h.time), h.note].filter(Boolean).join(' '))
                .join(', '),
              s.holyDayNote,
            ]
              .filter(Boolean)
              .join('. ')}
          </p>
        )}
        <ul className="mt-1 space-y-1">
          {nextHolyDays.map((h) => (
            <li key={h.date}>
              <span className="text-soft">{formatDate(h.date)}:</span> {h.name}
              {h.note && <span className="block text-xs text-muted">{h.note}</span>}
            </li>
          ))}
        </ul>
      </div>

      {data.news.length > 0 && (
        <div>
          <h5 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            Parish news
          </h5>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {data.news.map((n) => (
              <li key={n.link}>
                <a
                  className="text-link underline hover:no-underline"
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
            className="text-link underline hover:no-underline"
            href={data.bulletinUrl}
            target="_blank"
            rel="noreferrer"
          >
            Latest bulletin
          </a>
        </p>
      )}

      <OurTimesNote data={data} today={toISODate(new Date())} />
      {data.status === 'ok' && !data.ours && (
        <p className="text-xs text-muted">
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
      <h5 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{title}</h5>
      {rows.length > 0 && (
        <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
          {days.map(([day, texts]) => (
            <div key={day} className="contents">
              <dt className="text-muted">{day}</dt>
              <dd>{texts.join(', ')}</dd>
            </div>
          ))}
        </dl>
      )}
      {note && <p className="text-soft">{note}</p>}
    </div>
  )
}
