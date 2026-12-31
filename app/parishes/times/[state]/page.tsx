import Link from 'next/link'
import PageHeader from '@/components/PageHeader'
import StateTimes from '@/components/StateTimes'
import { COVERS } from '@/lib/parishes/covers'
import { churchesIn } from '@/lib/parishes/timesData'
import { diocesesOf, STATES, type State } from '@/lib/parishes/timesTable'

type Props = { params: Promise<{ state: string }> }

// One page per state in the list, built ahead of time; any other address is a 404.
export const dynamicParams = false
export const generateStaticParams = () => STATES.map(({ slug }) => ({ state: slug }))

const stateFrom = async (params: Props['params']): Promise<State> => {
  const { state } = await params
  return STATES.find((s) => s.slug === state)!
}

export async function generateMetadata({ params }: Props) {
  const { name } = await stateFrom(params)
  return {
    title: `Mass and Confession Times in ${name} — Catholic Daily Hub`,
    description: `Weekly Mass and confession times for Catholic churches in ${name}: a row for each time and a column for each day.`,
  }
}

export default async function StateTimesPage({ params }: Props) {
  const { slug, name } = await stateFrom(params)
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Find a Parish"
        title={`Mass and Confession Times in ${name}`}
        aside={
          <Link className="btn-ghost" href="/parishes/times">
            Other states
          </Link>
        }
      >
        <p>
          The regular weekly times, read from each parish’s own website or, where that gives none,
          its diocese’s directory. Choose a region, or use “Near me” to look across all of them.
        </p>
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer font-medium text-link">
            What each region covers
          </summary>
          <dl className="mt-2 space-y-3">
            {diocesesOf(slug).map((d) => (
              <div key={d.slug}>
                <dt className="font-semibold">{d.name}</dt>
                <dd>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {d.regions.map((r) => (
                      <li key={r}>
                        {r}: {COVERS[r]}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </details>
        <p className="mt-2 text-sm">
          Know a church’s times, or see one that’s wrong?{' '}
          <Link
            className="text-link underline hover:no-underline"
            href={`/contribute?state=${slug}`}
          >
            Send them in
          </Link>
          . Times change, above all around holy days, Christmas and Easter. Always confirm with the
          parish.
        </p>
      </PageHeader>
      <StateTimes state={slug} churches={await churchesIn(slug)} />
      <p className="text-xs text-muted">
        Some church locations ©{' '}
        <a
          className="underline hover:no-underline"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap contributors
        </a>
        .
      </p>
    </section>
  )
}
