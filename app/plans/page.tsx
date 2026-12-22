import Link from 'next/link'
import PageHeader from '@/components/PageHeader'
import { todayInZone } from '@/lib/utils/date'
import { dateLabel } from '@/lib/utils/planView'
import { PLAN_IDS, planById, planDays, planYearFor } from '@/lib/utils/plans'

export const metadata = {
  title: 'Seasonal plans — Catholic Daily Hub',
  description:
    'Day-by-day plans for the seasons of the Church: a passage of Scripture, a prayer and a thought each day, with your progress kept in your browser.',
}

export const revalidate = 900

export default function PlansPage() {
  const today = todayInZone()
  return (
    <section className="max-w-3xl space-y-4">
      <PageHeader eyebrow="Seasons" title="Seasonal plans">
        <p>
          A few minutes a day through the seasons of the Church: a passage of the Douay–Rheims
          Bible, a prayer and a thought of our own, with a quiz to go further. Tick each day off as
          you go; your progress stays in this browser.
        </p>
      </PageHeader>
      <ul className="space-y-3">
        {PLAN_IDS.map((id) => {
          const plan = planById(id)!
          const year = planYearFor(id, today)
          const days = planDays(id, year)
          return (
            <li key={id} className="card p-5 sm:p-6">
              <h3 className="font-serif text-xl font-semibold">
                <Link
                  className="text-link underline decoration-1 underline-offset-4 hover:decoration-2"
                  href={`/plans/${id}`}
                >
                  {plan.title}
                </Link>
              </h3>
              <p className="text-sm text-muted">
                {days.length} days, {dateLabel(days[0].date)} to {dateLabel(days.at(-1)!.date)},{' '}
                {year}
              </p>
              <p className="mt-1 text-soft">{plan.summary}</p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
