import Link from 'next/link'
import { notFound } from 'next/navigation'
import PlanChecklist from '@/components/PlanChecklist'
import { dayNumber, todayInZone } from '@/lib/utils/date'
import { fastingFor } from '@/lib/utils/fasting'
import { checklistDay } from '@/lib/utils/planView'
import { PLAN_IDS, planById, planDays, planYearFor } from '@/lib/utils/plans'

type PlanParams = { id: string }

function load(id: string) {
  const plan = planById(id)
  if (!plan) notFound()
  return plan
}

export const revalidate = 900

/** The day's fast or abstinence, as a line on the plan (US rules, lib/utils/fasting.ts). */
function fastNote(date: Date): string | undefined {
  const f = fastingFor(date)
  return f ? `${f.label} today. ${f.note}` : undefined
}
export const dynamicParams = false

export function generateStaticParams(): PlanParams[] {
  return PLAN_IDS.map(id => ({ id }))
}

export async function generateMetadata({ params }: { params: Promise<PlanParams> }) {
  const plan = load((await params).id)
  return { title: `${plan.title} — Catholic Daily Hub`, description: plan.summary }
}

export default async function PlanPage({ params }: { params: Promise<PlanParams> }) {
  const plan = load((await params).id)
  const now = todayInZone()
  const year = planYearFor(plan.id, now)
  const days = planDays(plan.id, year)
  const today = days.find(d => dayNumber(d.date) === dayNumber(now))?.day

  return (
    <section className="max-w-3xl space-y-4" data-lit="violet">
      <div>
        <p className="text-sm text-muted">
          <Link className="text-link underline-offset-4 hover:underline" href="/plans">
            Seasonal plans
          </Link>{' '}
          · {year}
        </p>
        <h2 className="text-2xl md:text-3xl font-semibold">{plan.title}</h2>
        <p className="mt-1 text-soft">{plan.summary}</p>
        {today ? (
          <p className="mt-2">
            <a className="text-link underline hover:no-underline" href={`#day-${today}`}>
              Go to today, day {today}
            </a>
          </p>
        ) : (
          <p className="mt-2 text-sm text-soft">It begins on day 1 below. Come back then, or read ahead.</p>
        )}
      </div>
      <PlanChecklist id={plan.id} year={year} today={today} days={days.map(d => checklistDay(d, fastNote(d.date)))} />
    </section>
  )
}
