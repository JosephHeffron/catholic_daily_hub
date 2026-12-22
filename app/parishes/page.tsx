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
      <PageHeader eyebrow="Near you" title="Find a Parish">
        <p>
          Search near you or by ZIP code, then open a parish to see its Mass, confession and
          holy-day times. Save one as your parish and it stays at the top of this page, in this
          browser only.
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
        . Times are read automatically from each parish&apos;s own website by an AI model and can be
        wrong or out of date; always confirm with the parish. A church missing or wrong?{' '}
        <a
          className="underline hover:no-underline"
          href="https://www.openstreetmap.org/fixthemap"
          target="_blank"
          rel="noreferrer"
        >
          Fix it on OpenStreetMap
        </a>
        .
      </p>
    </section>
  )
}
