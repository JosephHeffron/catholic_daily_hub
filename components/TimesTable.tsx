'use client'

import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { formatDate, formatTime } from '@/components/parishText'
import { useSentTimes } from '@/components/useSentTimes'
import { DAYS } from '@/lib/parishes/days'
import {
  buildTable,
  DIOCESES,
  filterChurches,
  hasTimesFor,
  hasOwnSite,
  isStale,
  REGIONS,
  specialTimes,
  type Day,
  type Region,
  type TableEntry,
  type TimesChurch,
  type TimesKind,
} from '@/lib/parishes/timesTable'

const MILES = [5, 10, 25] as const
const PHONE = '(max-width: 767px)'

/** "2026-12-24|Thursday|phone" on the visitor's own clock and screen; "" on the server. */
function subscribe(onChange: () => void): () => void {
  const phone = window.matchMedia(PHONE)
  phone.addEventListener('change', onChange)
  document.addEventListener('visibilitychange', onChange)
  return () => {
    phone.removeEventListener('change', onChange)
    document.removeEventListener('visibilitychange', onChange)
  }
}
function snapshot(): string {
  const now = new Date()
  const iso = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-')
  return `${iso}|${DAYS[now.getDay()]}|${window.matchMedia(PHONE).matches ? 'phone' : 'wide'}`
}

const CONTROL = 'mt-1 rounded-lg border border-line bg-page px-3 py-2'

const sendHref = (c: TimesChurch) => `/contribute?church=${encodeURIComponent(c.id)}`

export default function TimesTable({ churches: ours }: { churches: TimesChurch[] }) {
  const { churches } = useSentTimes(ours)
  const [today, weekday, screen] = useSyncExternalStore(subscribe, snapshot, () => '').split('|')
  const [kind, setKind] = useState<TimesKind>('mass')
  const regions = REGIONS.filter((r) => churches.some((c) => c.region === r))
  const [region, setRegion] = useState<Region | 'all'>(regions[0] ?? 'all')
  const [chosenDay, setChosenDay] = useState<Day | 'all' | null>(null)
  const [query, setQuery] = useState('')
  const [near, setNear] = useState<{ lat: number; lon: number } | null>(null)
  const [miles, setMiles] = useState<number>(10)
  const [locating, setLocating] = useState('')
  const [open, setOpen] = useState<TimesChurch | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  // A phone opens on today's column; a wide screen shows the whole week.
  const day = chosenDay ?? (screen === 'phone' ? (weekday as Day) : 'all')
  const shown = useMemo(
    () => filterChurches(churches, { region, query, ...(near ? { near, miles } : {}) }),
    [churches, region, query, near, miles],
  )
  const rows = useMemo(() => buildTable(shown, kind, day), [shown, kind, day])
  const days: readonly Day[] = day === 'all' ? DAYS : [day]
  const listed = shown.filter((c) => hasTimesFor(c, kind))
  const missing = shown.filter((c) => !hasTimesFor(c, kind))
  const what = kind === 'mass' ? 'Mass' : 'Confession'

  function show(church: TimesChurch) {
    setOpen(church)
    dialog.current?.showModal()
  }

  function useLocation() {
    if (!('geolocation' in navigator)) {
      setLocating('Your browser cannot share its location.')
      return
    }
    setLocating('Asking your browser for your location…')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNear({ lat: pos.coords.latitude, lon: pos.coords.longitude })
        setRegion('all')
        setLocating('')
      },
      () => setLocating('Location was not shared. Choose a region or type a town instead.'),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 600_000 },
    )
  }

  return (
    <div className="space-y-6">
      <section aria-label="Filters" className="card space-y-4 p-5 sm:p-6">
        <fieldset>
          <legend className="sr-only">Show</legend>
          <div className="inline-flex rounded-full border border-line bg-page p-1">
            {(['mass', 'confession'] as const).map((k) => (
              <label
                key={k}
                className={`cursor-pointer rounded-full px-5 py-2 font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-current ${
                  kind === k ? 'bg-accent text-accent-ink' : 'text-soft hover:bg-inset'
                }`}
              >
                <input
                  type="radio"
                  name="times-kind"
                  value={k}
                  checked={kind === k}
                  onChange={() => setKind(k)}
                  className="sr-only"
                />
                {k === 'mass' ? 'Mass' : 'Confession'}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col text-sm text-soft">
            Day
            <select
              value={day}
              onChange={(e) => setChosenDay(e.target.value as Day | 'all')}
              className={`${CONTROL} text-base text-fg`}
            >
              <option value="all">Whole week</option>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d === weekday ? `${d} (today)` : d}
                </option>
              ))}
            </select>
          </label>
          {regions.length > 1 && (
            <label className="flex flex-col text-sm text-soft">
              Region
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as Region | 'all')}
                className={`${CONTROL} text-base text-fg`}
              >
                <option value="all">All regions</option>
                {DIOCESES.map((d) => (
                  <optgroup key={d.name} label={d.name}>
                    {regions
                      .filter((r) => (d.regions as readonly Region[]).includes(r))
                      .map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
          )}
          <label className="flex flex-col text-sm text-soft">
            Church or town
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              maxLength={60}
              placeholder="e.g. St. Mary or Norwood"
              className={`${CONTROL} w-60 max-w-full text-base text-fg`}
            />
          </label>
          {near ? (
            <>
              <label className="flex flex-col text-sm text-soft">
                Within
                <select
                  value={miles}
                  onChange={(e) => setMiles(Number(e.target.value))}
                  className={`${CONTROL} text-base text-fg`}
                >
                  {MILES.map((m) => (
                    <option key={m} value={m}>
                      {m} miles of me
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => setNear(null)}
                className="rounded-lg border border-line px-4 py-2 hover:bg-inset"
              >
                Any distance
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={useLocation}
              className="rounded-lg border border-line px-4 py-2 hover:bg-inset"
            >
              Near me
            </button>
          )}
        </div>
        <p className="text-xs text-muted">
          “Near me” is worked out in your browser. Your location is not sent to us or stored.
        </p>
        <p role="status" className="text-sm text-soft">
          {locating ||
            `${what} times at ${listed.length} ${listed.length === 1 ? 'church' : 'churches'}${
              day === 'all' ? '' : `, ${day} shown`
            }.`}
        </p>
      </section>

      <SpecialTimesNotice today={today} />

      {rows.length > 0 ? (
        <div
          role="region"
          aria-label={`${what} times`}
          tabIndex={0}
          className={`overflow-auto rounded-xl border border-line bg-surface ${day === 'all' ? 'max-h-[85vh]' : ''}`}
        >
          <table
            className={`w-full border-collapse text-sm ${day === 'all' ? 'min-w-[68rem]' : ''}`}
          >
            <caption className="sr-only">
              {what} times: a row for each time, a column for each day
            </caption>
            <thead>
              <tr className="border-b border-line bg-inset text-left">
                <th
                  scope="col"
                  className="sticky left-0 top-0 z-20 w-24 border-r border-line bg-inset px-3 py-3"
                >
                  {kind === 'mass' ? 'Time' : 'Starts'}
                </th>
                {days.map((d) => (
                  <th
                    key={d}
                    scope="col"
                    className="sticky top-0 z-10 bg-inset px-3 py-3 font-semibold"
                  >
                    {d}
                    {d === weekday && <span className="font-normal text-muted"> (today)</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.time} className="border-b border-line last:border-b-0">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 whitespace-nowrap border-r border-line bg-surface px-3 py-3 text-left align-top font-semibold"
                  >
                    {formatTime(row.time)}
                  </th>
                  {days.map((d) => (
                    <td key={d} className="px-3 py-2 align-top">
                      {row.cells[d].length > 0 && (
                        <ul className="space-y-1">
                          {row.cells[d].map((e, i) => (
                            <li key={`${e.church.id}-${i}`}>
                              <Entry entry={e} onOpen={() => show(e.church)} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="card p-5 text-soft">
          No {kind === 'mass' ? 'Mass' : 'confession'} times to show for these choices. Try another
          day or a wider area.
        </p>
      )}

      {missing.length > 0 && (
        <section aria-labelledby="missing-heading" className="space-y-3">
          <h2 id="missing-heading" className="section-title">
            {kind === 'mass' ? 'Churches without times here' : 'No confession times found'}
          </h2>
          <p className="text-sm text-soft">
            {kind === 'mass'
              ? missing.some((c) => c.noTimes !== 'blocked')
                ? 'Some of these parishes’ websites don’t allow automated reading, and for others we found no weekly schedule to go by. Please check with the parish.'
                : 'These parishes’ websites don’t allow automated reading, so we have no times for them. Please check with the parish.'
              : 'We couldn’t find a weekly confession time for these churches. Please check with the parish.'}
            {missing.some((c) => !hasOwnSite(c)) &&
              ' A few have no working website of their own, so their links go to their diocese’s parish directory.'}{' '}
            If you know a church’s times, you can send them in with a free account.
          </p>
          <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {missing.map((c) => (
              <li key={c.id}>
                <a
                  className="text-link underline hover:no-underline"
                  href={c.website}
                  target="_blank"
                  rel="noreferrer"
                >
                  {c.name}
                </a>{' '}
                <span className="text-muted">{c.town}</span>{' '}
                <Link
                  href={sendHref(c)}
                  className="whitespace-nowrap text-xs text-link underline hover:no-underline"
                >
                  Send its times
                  <span className="sr-only">
                    {' '}
                    for {c.name}, {c.town}
                  </span>
                </Link>
                {c.confessionNote && kind === 'confession' && (
                  <span className="block text-muted">{c.confessionNote}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <dialog
        ref={dialog}
        aria-labelledby="church-heading"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close()
        }}
        onClose={() => setOpen(null)}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-0 text-fg backdrop:bg-black/50"
      >
        {open && (
          <ChurchDetails church={open} today={today} onClose={() => dialog.current?.close()} />
        )}
      </dialog>
    </div>
  )
}

/** On days when parishes leave their weekly times, says so above the table. */
function SpecialTimesNotice({ today }: { today: string }) {
  const special = specialTimes(today)
  if (!special) return null
  return (
    <p role="note" className="card border-l-4 border-l-gold p-4">
      <strong>{special}:</strong> parishes often keep different times. This table shows an ordinary
      week, so check the parish’s website before you go.
    </p>
  )
}

function Entry({ entry, onOpen }: { entry: TableEntry; onOpen: () => void }) {
  const { church, end, vigil, language, note } = entry
  const marks = [end && `to ${formatTime(end)}`, vigil && 'Sunday vigil', language, note]
  return (
    <button
      type="button"
      onClick={onOpen}
      className="block w-full rounded px-1 py-1 text-left hover:bg-inset"
    >
      <span className="font-medium text-link underline decoration-line underline-offset-2">
        {church.name}
      </span>
      <span className="block text-muted">{church.town}</span>
      {marks.some(Boolean) && (
        <span className="block text-xs text-soft">{marks.filter(Boolean).join(' · ')}</span>
      )}
      {church.directory && (
        <span className="block text-xs text-soft">from the diocese’s directory</span>
      )}
      {church.sentIn && <span className="block text-xs text-soft">sent in by a visitor</span>}
    </button>
  )
}

/** "9:00 AM, 11:00 AM (Spanish)" under each day that has any. */
function WeekList({ title, lines }: { title: string; lines: [Day, string][] }) {
  if (!lines.length) return null
  return (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <dl className="mt-1 space-y-1 text-sm">
        {DAYS.filter((d) => lines.some(([x]) => x === d)).map((d) => (
          <div key={d} className="flex gap-3">
            <dt className="w-24 shrink-0 text-muted">{d}</dt>
            <dd>
              {lines
                .filter(([x]) => x === d)
                .map(([, text]) => text)
                .join(', ')}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function ChurchDetails({
  church,
  today,
  onClose,
}: {
  church: TimesChurch
  today: string
  onClose: () => void
}) {
  const inBrackets = (...parts: (string | false | undefined)[]) =>
    parts.some(Boolean) ? ` (${parts.filter(Boolean).join(', ')})` : ''
  return (
    <div className="space-y-4 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="church-heading" className="font-serif text-2xl font-semibold">
            {church.name}
          </h2>
          <p className="text-sm text-soft">{church.address}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-inset"
        >
          Close
        </button>
      </div>
      <WeekList
        title="Mass"
        lines={(church.masses ?? []).map((m) => [
          m.day,
          formatTime(m.time) + inBrackets(m.vigil && 'Sunday vigil', m.language, m.note),
        ])}
      />
      <WeekList
        title="Confession"
        lines={(church.confessions ?? []).map((c) => [
          c.day,
          formatTime(c.start) + (c.end ? `–${formatTime(c.end)}` : '') + inBrackets(c.note),
        ])}
      />
      {church.confessionNote && <p className="text-sm">{church.confessionNote}</p>}
      {church.note && <p className="text-sm">{church.note}</p>}
      {church.directory && (
        <p className="text-sm">
          These times come from the {church.directory}, not the parish’s website, so they may be out
          of date.
        </p>
      )}
      <p className="text-sm">
        {hasOwnSite(church) && (
          <>
            <a
              className="text-link underline hover:no-underline"
              href={church.website}
              target="_blank"
              rel="noreferrer"
            >
              Parish website
            </a>{' '}
            ·{' '}
          </>
        )}
        <a
          className="text-link underline hover:no-underline"
          href={church.source}
          target="_blank"
          rel="noreferrer"
        >
          Where these times are from
        </a>
        {church.confessionSource && (
          <>
            {' '}
            ·{' '}
            <a
              className="text-link underline hover:no-underline"
              href={church.confessionSource}
              target="_blank"
              rel="noreferrer"
            >
              Confession times
            </a>
          </>
        )}
      </p>
      {church.checked && (
        <p className="text-xs text-muted">
          {church.sentIn
            ? `Sent in by a visitor on ${formatDate(church.checked)}.`
            : `Checked ${formatDate(church.checked)}.`}{' '}
          {today && isStale(church.checked, today) && (
            <strong>That is more than six months ago, so these times may be out of date. </strong>
          )}
          Confirm with the parish before you go.
        </p>
      )}
      <p className="text-sm">
        Something wrong?{' '}
        <Link href={sendHref(church)} className="text-link underline hover:no-underline">
          Correct these times
        </Link>
      </p>
    </div>
  )
}
