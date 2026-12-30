import Link from 'next/link'
import ParishFinder from '@/components/ParishFinder'
import PageHeader from '@/components/PageHeader'

export const metadata = {
  title: 'Find a Parish — Catholic Daily Hub',
  description:
    'Find Catholic parishes near you, with Mass and confession times read from each parish website.',
}

export default function ParishesPage() {
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Near you"
        title="Find a Parish"
        aside={
          <Link className="btn-ghost" href="/parishes/times">
            Mass & confession times table
          </Link>
        }
      >
        <p>
          Search near you or by ZIP code, then open a parish to see its Mass, confession and
          holy-day times. Save one as your parish and it stays at the top of this page, in this
          browser only.
        </p>
        <p className="mt-2 text-sm">
          Something wrong with a church? Use “Correct this church” on its card. Corrections are made
          on OpenStreetMap, the free public map our list comes from, with a free account there.
          Adding the church’s denomination and website helps most. A change can take up to a week to
          show here.
        </p>
      </PageHeader>
      <ParishFinder />
      <p className="text-xs text-muted">
        Parish directory ©{' '}
        <a
          className="underline hover:no-underline"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap contributors
        </a>
        . For churches in our{' '}
        <Link className="underline hover:no-underline" href="/parishes/times">
          times table
        </Link>
        , you see the times we read by hand. Others are read automatically from the parish&apos;s
        own website and can be wrong. Always confirm with the parish. A church missing?{' '}
        <a
          className="underline hover:no-underline"
          href="https://www.openstreetmap.org/fixthemap"
          target="_blank"
          rel="noreferrer"
        >
          Add it on OpenStreetMap
        </a>
        .
      </p>
    </section>
  )
}
