import Link from 'next/link'
import PageHeader from '@/components/PageHeader'
import { COMMANDMENTS, CONFESSION_INTRO, CONFESSION_STEPS, PRECEPTS } from '@/lib/utils/confession'

export const metadata = {
  title: 'How to go to Confession — Catholic Daily Hub',
  description:
    'An examination of conscience by the Ten Commandments, and the Sacrament of Penance step by step.',
}

// Static, so it works offline once opened. Nothing on this page is stored.
export default function ConfessionPage() {
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Sacraments" title="How to go to Confession">
        <p>{CONFESSION_INTRO}</p>
        <p className="text-sm">
          <Link href="/parishes" className="more">
            Find confession times at a parish near you
          </Link>
        </p>
      </PageHeader>

      <section className="card p-5 sm:p-6" aria-labelledby="examination">
        <h2 id="examination" className="text-2xl font-semibold">
          Examination of conscience
        </h2>
        <p className="mt-1 text-sm text-soft">
          Open each commandment to read its questions. Nothing you open here is saved.
        </p>
        <div className="mt-3 divide-y divide-line">
          {COMMANDMENTS.map((c) => (
            <details key={c.number} className="py-2">
              <summary className="cursor-pointer font-medium">
                {c.number}. {c.text}
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-6 text-soft">
                {c.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </details>
          ))}
          <details className="py-2">
            <summary className="cursor-pointer font-medium">{PRECEPTS.title}</summary>
            <ul className="mt-2 list-disc space-y-1 pl-6 text-soft">
              {PRECEPTS.questions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          </details>
        </div>
      </section>

      <section className="card p-5 sm:p-6" aria-labelledby="rite">
        <h2 id="rite" className="text-2xl font-semibold">
          The confession, step by step
        </h2>
        <ol className="mt-3 space-y-4">
          {CONFESSION_STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-lit font-semibold text-lit-ink"
              >
                {i + 1}
              </span>
              <div>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-0.5 text-soft">{s.text}</p>
                {s.say && <p className="prayer mt-1 text-lg">{s.say}</p>}
                {s.prayer && (
                  <figure className="mt-2 rounded-lg bg-inset p-3">
                    <figcaption className="text-sm font-medium">{s.prayer.title}</figcaption>
                    <p className="prayer mt-1 text-lg">{s.prayer.text}</p>
                  </figure>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
