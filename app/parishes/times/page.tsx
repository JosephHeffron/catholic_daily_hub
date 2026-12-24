import Link from 'next/link'
import PageHeader from '@/components/PageHeader'
import TimesTable from '@/components/TimesTable'
import data from '@/data/parishTimes.json'
import type { TimesChurch } from '@/lib/parishes/timesTable'

export const metadata = {
  title: 'Mass and Confession Times — Catholic Daily Hub',
  description:
    'Weekly Mass and confession times in the Archdiocese of Cincinnati: a row for each time and a column for each day.',
}

export default function ParishTimesPage() {
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Archdiocese of Cincinnati"
        title="Mass and Confession Times"
        aside={
          <Link className="btn-ghost" href="/parishes">
            Find a Parish anywhere
          </Link>
        }
      >
        <p>
          The regular weekly times, read from each parish’s own website. We are adding the
          archdiocese region by region. So far: South (Cincinnati and its suburbs), Central
          (Middletown, Hamilton and Mason), Southeast (Clermont, Brown and nearby counties),
          Southwest (Cincinnati’s West Side and Harrison) and Northeast (Dayton, Springfield and
          nearby counties).
        </p>
        <p className="mt-2 text-sm">
          Times change, above all around holy days, Christmas and Easter. Always confirm with the
          parish.
        </p>
      </PageHeader>
      <TimesTable churches={data as TimesChurch[]} />
    </section>
  )
}
