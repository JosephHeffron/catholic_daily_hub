import Link from 'next/link'
import PageHeader from '@/components/PageHeader'
import { notFound } from 'next/navigation'
import RosaryStepper from '@/components/RosaryStepper'
import { ROSARY_SETS, rosarySetFromSlug, rosarySteps } from '@/lib/utils/rosary'

type Params = { set: string }

// Four static pages, so they work offline once opened.
export const dynamicParams = false
export function generateStaticParams(): Params[] {
  return ROSARY_SETS.map((s) => ({ set: s.toLowerCase() }))
}

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const set = rosarySetFromSlug((await params).set)
  if (!set) notFound()
  return {
    title: `Pray the Rosary: the ${set} Mysteries — Catholic Daily Hub`,
    description: `The ${set} Mysteries of the Rosary, one decade at a time, with a meditation, the scripture and a bead counter.`,
  }
}

export default async function RosarySetPage({ params }: { params: Promise<Params> }) {
  const set = rosarySetFromSlug((await params).set)
  if (!set) notFound()

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Prayer" title={`Pray the Rosary: the ${set} Mysteries`}>
        <p>
          One step at a time. Count each Hail Mary on the beads with a tap, a click, or Space or
          Enter on the counter.
        </p>
        <nav aria-label="Mysteries" className="flex flex-wrap gap-2 pt-2 text-sm">
          {ROSARY_SETS.map((s) =>
            s === set ? (
              <span
                key={s}
                aria-current="page"
                className="rounded-full bg-accent px-4 py-1.5 font-semibold text-accent-ink"
              >
                {s}
              </span>
            ) : (
              <Link
                key={s}
                className="rounded-full border border-line bg-surface px-4 py-1.5 font-medium text-fg hover:bg-inset"
                href={`/rosary/${s.toLowerCase()}`}
              >
                {s}
              </Link>
            ),
          )}
        </nav>
      </PageHeader>
      {/* key: a new set starts again at the first step */}
      <RosaryStepper key={set} steps={rosarySteps(set)} />
    </div>
  )
}
