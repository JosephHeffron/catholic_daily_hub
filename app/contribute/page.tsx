import { Suspense } from 'react'
import ContributePanel from '@/components/ContributePanel'
import PageHeader from '@/components/PageHeader'
import data from '@/data/parishTimes.json'
import type { TimesChurch } from '@/lib/parishes/timesTable'

export const metadata = {
  title: 'Contribute — Catholic Daily Hub',
  description: 'Send in Mass and confession times, or a correction to any page of the site.',
}

// Static: the browser asks who is signed in (components/AccountPanel.tsx).
export default function ContributePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Members" title="Contribute">
        <p>
          Help others find Mass and confession. Send in a church’s times, or tell us about a mistake
          on any page. Everything is checked before it goes on the site, and your name isn’t shown.
        </p>
      </PageHeader>
      {/* useSearchParams needs a Suspense boundary on a page built ahead of time. */}
      <Suspense fallback={<div className="card min-h-[24rem]" aria-busy="true" />}>
        <ContributePanel churches={data as TimesChurch[]} />
      </Suspense>
    </div>
  )
}
