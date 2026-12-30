'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { STATUS_TEXT, formatTime } from '@/components/parishText'
import { parseStored, readStored, subscribe, useDetails } from '@/lib/parishes/client'
import { nextConfession, nextHolyDay, nextMass } from '@/lib/parishes/next'
import type { Parish } from '@/lib/parishes/types'
import { toISODate } from '@/lib/utils/date'
import ChurchTitle from './ChurchTitle'
import OurTimesNote from './OurTimesNote'

const SHORT_DATE = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

/**
 * The parish saved on /parishes, on Today: next Mass, next confession and the next
 * holy day, worked out on the visitor's clock after mount. The saved parish never
 * leaves the browser except as the OSM id in GET /api/parishes/[id].
 */
export default function MyParishCard() {
  const stored = useSyncExternalStore(subscribe, readStored, () => null)
  const parish = parseStored(stored)

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="my-parish-card">
      <h2 id="my-parish-card" className="text-2xl font-semibold">
        My Parish
      </h2>
      {parish ? (
        <ParishSummary parish={parish} />
      ) : (
        <p className="mt-2 text-sm text-soft">
          Save your parish to see its next Mass and confession here.{' '}
          <Link className="text-link underline hover:no-underline" href="/parishes">
            Find your parish
          </Link>
        </p>
      )}
    </section>
  )
}

function ParishSummary({ parish }: { parish: Parish }) {
  const data = useDetails(parish.id)
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    const tick = () => setNow(new Date())
    tick()
    const id = setInterval(tick, 60_000)
    return () => clearInterval(id)
  }, [])

  const website = parish.website ?? (data && 'parish' in data ? data.parish.website : undefined)
  const links = (
    <p className="mt-3 text-sm">
      {website && (
        <>
          <a
            className="text-link underline hover:no-underline"
            href={website}
            target="_blank"
            rel="noreferrer"
          >
            Parish website
          </a>
          <span className="text-muted"> · </span>
        </>
      )}
      <Link className="text-link underline hover:no-underline" href="/parishes">
        All times
      </Link>
    </p>
  )

  const name = (
    <>
      <p className="mt-1 font-medium">
        {parish.name}
        <ChurchTitle title={parish.title} />
      </p>
      {parish.aka?.length ? (
        <p className="text-sm text-muted">Also known as {parish.aka.join(', ')}</p>
      ) : null}
    </>
  )

  if (!data || !now) {
    return (
      <>
        {name}
        <p role="status" className="mt-2 text-sm text-soft">
          Looking up this week’s times…
        </p>
        {links}
      </>
    )
  }
  const problem =
    'error' in data ? data.error : data.status === 'ok' ? null : STATUS_TEXT[data.status]
  if (problem || 'error' in data) {
    return (
      <>
        {name}
        <p role="status" className="mt-2 text-sm text-soft">
          {problem}
        </p>
        {links}
      </>
    )
  }

  const s = data.schedule
  const mass = nextMass(s, now)
  const confession = nextConfession(s, now)
  const holy = nextHolyDay(data.holyDays, toISODate(now), s)
  const extras = (x: { language?: string; note?: string; vigil?: boolean }) => {
    const parts = [x.vigil ? 'vigil' : '', x.language, x.note].filter(Boolean)
    return parts.length ? ` (${parts.join(', ')})` : ''
  }
  const holyTimes = holy
    ? [
        holy.masses.map((h) => formatTime(h.time) + (h.note ? ` ${h.note}` : '')).join(', '),
        holy.parishNote,
      ]
        .filter(Boolean)
        .join('. ')
    : ''

  return (
    <>
      {name}
      {(data.method === 'rules' || s?.confidence === 'low') && (
        <p className="mt-2 rounded-lg border border-gold bg-inset p-3 text-sm text-fg">
          {data.method === 'rules'
            ? 'These times were picked out of the website by simple pattern matching, so they may be incomplete or wrong.'
            : 'The website was unclear about its schedule, so these times may be incomplete.'}
        </p>
      )}
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted">Next Mass</dt>
        <dd>{mass ? `${mass.dayLabel}, ${formatTime(mass.time)}${extras(mass)}` : 'Not listed'}</dd>
        <dt className="text-muted">Confession</dt>
        <dd>
          {confession
            ? confession.inProgress
              ? `Now, until ${formatTime(confession.end!)}`
              : `${confession.dayLabel}, ${formatTime(confession.start)}${confession.end ? `–${formatTime(confession.end)}` : ''}${extras(confession)}`
            : (s?.confessionNote ?? 'Not listed')}
        </dd>
        {holy && (
          <>
            <dt className="text-muted">Holy day</dt>
            <dd>
              {holy.name.replace(/^The /, '')}, {SHORT_DATE(holy.date)}
              <span className="block text-soft">
                {holyTimes ? `Masses: ${holyTimes}` : 'Check the parish for its times.'}
              </span>
            </dd>
          </>
        )}
      </dl>
      {(confession || s?.confessionNote) && (
        <p className="mt-2 text-sm">
          <Link
            href="/confession"
            className="text-link underline decoration-1 underline-offset-4 hover:decoration-2"
          >
            How to go to Confession
          </Link>
        </p>
      )}
      {data.ours && (
        <div className="mt-3">
          <OurTimesNote data={data} today={toISODate(now)} />
        </div>
      )}
      {links}
    </>
  )
}
