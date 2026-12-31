import Link from 'next/link'
import PageHeader from '@/components/PageHeader'
import TimesNearMe from '@/components/TimesNearMe'
import areas from '@/data/times/areas.json'
import { diocesesOf, STATES } from '@/lib/parishes/timesTable'

const list = new Intl.ListFormat('en-US')

export const metadata = {
  title: 'Mass and Confession Times — Catholic Daily Hub',
  description: `Weekly Mass and confession times for Catholic churches in ${list.format(STATES.map((s) => s.name))}: a row for each time and a column for each day.`,
}

export default function TimesPage() {
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Find a Parish"
        title="Mass and Confession Times"
        aside={
          <Link className="btn-ghost" href="/parishes">
            Find a Parish anywhere
          </Link>
        }
      >
        <p>
          The regular weekly times of each church in one table, read from the parish’s own website
          or, where that gives none, its diocese’s directory. Look near you, or choose a state.
        </p>
      </PageHeader>
      <TimesNearMe />
      <section aria-labelledby="states-heading" className="space-y-4">
        <h2 id="states-heading" className="section-title">
          Choose a state
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {STATES.map((s) => {
            const dioceses = diocesesOf(s.slug)
            const count = (what: 'churches' | 'withTimes') =>
              dioceses.reduce((n, d) => n + areas[d.slug][what], 0)
            const cities = dioceses.map((d) =>
              d.name.replace(/^(Archd|D)iocese of /, '').replace(/ in \w+$/, ''),
            )
            return (
              <li key={s.slug} className="card p-5 sm:p-6">
                <h3 className="font-serif text-2xl font-semibold">
                  <Link
                    href={`/parishes/times/${s.slug}`}
                    className="text-link underline hover:no-underline"
                  >
                    {s.name}
                  </Link>
                </h3>
                <p className="mt-1 text-sm">
                  {count('churches')} churches, {count('withTimes')} with Mass times
                </p>
                <p className="mt-1 text-sm text-soft">
                  {dioceses.length === 1 ? 'Diocese' : 'Dioceses'} of {list.format(cities)}
                </p>
              </li>
            )
          })}
        </ul>
        <p className="text-sm text-soft">
          More states are on the way. Until yours is here,{' '}
          <Link href="/parishes" className="text-link underline hover:no-underline">
            Find a Parish
          </Link>{' '}
          looks up churches and their times anywhere in the country.
        </p>
      </section>
    </section>
  )
}
