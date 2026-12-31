'use client'

import Link from 'next/link'
import TimesTable from '@/components/TimesTable'
import { useNearby } from '@/components/useNearby'

/** On the page that lists the states: the churches around the visitor, whichever state they are in. */
export default function TimesNearMe() {
  const nearby = useNearby([])
  if (nearby.near && !nearby.uncovered)
    return <TimesTable state={null} churches={[]} nearby={nearby} />
  return (
    <section aria-labelledby="near-heading" className="card space-y-4 p-5 sm:p-6">
      <h2 id="near-heading" className="section-title">
        Churches near you
      </h2>
      <button type="button" onClick={() => nearby.locate()} className="btn-primary">
        Near me
      </button>
      <p className="text-xs text-muted">
        This is worked out in your browser, which asks us only for the churches of the dioceses
        close by. Your location is not sent to us or stored.
      </p>
      <p role="status" className="text-sm text-soft">
        {nearby.message}
        {nearby.uncovered && (
          <>
            We don’t have a table for your area yet.{' '}
            <Link href="/parishes" className="text-link underline hover:no-underline">
              Find a Parish
            </Link>{' '}
            looks everywhere in the country.
          </>
        )}
      </p>
    </section>
  )
}
