import Link from 'next/link'
import { notFound } from 'next/navigation'
import RosaryStepper from '@/components/RosaryStepper'
import { ROSARY_SETS, rosarySetFromSlug, rosarySteps } from '@/lib/utils/rosary'

type Params = { set: string }

// Four static pages, so they work offline once opened.
export const dynamicParams = false
export function generateStaticParams(): Params[] {
  return ROSARY_SETS.map(s => ({ set: s.toLowerCase() }))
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
      <div>
        <h1 className="text-3xl md:text-4xl font-semibold">Pray the Rosary: the {set} Mysteries</h1>
        <p className="mt-1 text-sm text-soft">
          One step at a time. Count each Hail Mary on the beads with a tap, a click, or Space or Enter on the counter.
        </p>
        <nav aria-label="Mysteries" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {ROSARY_SETS.map(s =>
            s === set ? (
              <span key={s} aria-current="page" className="font-semibold">{s}</span>
            ) : (
              <Link key={s} className="text-link underline-offset-4 hover:underline" href={`/rosary/${s.toLowerCase()}`}>{s}</Link>
            ),
          )}
        </nav>
      </div>
      {/* key: a new set starts again at the first step */}
      <RosaryStepper key={set} steps={rosarySteps(set)} />
    </div>
  )
}
