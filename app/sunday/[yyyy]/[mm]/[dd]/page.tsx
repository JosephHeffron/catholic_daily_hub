import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import BibleLink from '@/components/BibleLink'
import { COLOR_LABEL, RANK_LABEL } from '@/components/liturgicalColors'
import { bibleHref } from '@/lib/bible/cite'
import { bulletinPath } from '@/lib/bulletin/week'
import { quizBooks } from '@/lib/quiz/bank'
import { getTodayBundle } from '@/lib/today'
import { addDays, inSiteRange, parseCalendarDate, toISODate } from '@/lib/utils/date'
import { gospelQuestionFor, gospelRef } from '@/lib/utils/gospel'
import { childQuestionFor, familyActivityFor, sundayPath } from '@/lib/utils/sundayPrep'

// Unit 103: getting ready for Sunday as a family. The readings by citation, with links to
// USCCB and our Douay–Rheims chapters (never the Lectionary text), our reflection, a question
// for adults and one for children, and something to do together in the week.

type SundayParams = { yyyy: string; mm: string; dd: string }

const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

function parse(params: SundayParams): Date {
  const d = parseCalendarDate(params.yyyy, params.mm, params.dd)
  if (!d || !inSiteRange(d)) notFound()
  return d
}

const when = (d: Date) =>
  LONG_DATE.format(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())))

// Rendered on every visit: no generateStaticParams here, or Next answers 500 when the adapters
// read Redis, whose requests are never cached (tests/unit/cachedPages.test.ts).
export const revalidate = 900

export async function generateMetadata({ params }: { params: Promise<SundayParams> }) {
  const date = parse(await params)
  return {
    title: `Sunday prep for families, ${when(date)} — Catholic Daily Hub`,
    description:
      'Get ready for Sunday Mass together: the readings, a reflection, questions for adults and children, and something to do as a family.',
  }
}

export default async function SundayPrepPage({ params }: { params: Promise<SundayParams> }) {
  const date = parse(await params)
  if (date.getDay() !== 0) redirect(sundayPath(toISODate(addDays(date, 7 - date.getDay()))))

  const { bundle } = await getTodayBundle(date)
  const { liturgical, readings } = bundle
  const gospel = gospelRef(readings)
  const book = gospel ? bibleHref(gospel.ref)?.book : undefined
  const bookQuiz = book ? quizBooks().find((b) => b.slug === book.slug) : undefined
  const title = liturgical.celebrations.map((c) => c.title).join('; ') || liturgical.season

  return (
    <div data-lit={liturgical.color} className="mx-auto max-w-3xl space-y-6">
      <section
        className="overflow-hidden rounded-2xl bg-night text-night-fg"
        aria-labelledby="sunday-title"
      >
        <div className="h-1 bg-lit" aria-hidden="true" />
        <div className="p-7 sm:p-10">
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-night-gold">
            Sunday prep for families · {when(date)}
          </p>
          <h1 id="sunday-title" className="mt-3 page-title">
            {title}
          </h1>
          <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-night-soft">
            <span className="rounded-full bg-lit px-3 py-1 font-semibold text-lit-ink ring-1 ring-white/20">
              {COLOR_LABEL[liturgical.color]}
            </span>
            <span>{RANK_LABEL[liturgical.rank]}</span>
            <span aria-hidden="true">·</span>
            <span>{liturgical.season}</span>
            {liturgical.cycle && (
              <>
                <span aria-hidden="true">·</span>
                <span>{liturgical.cycle}</span>
              </>
            )}
          </p>
          <p className="mt-5 max-w-prose text-night-soft">
            Read the readings together before Mass, talk about the Gospel, and choose something to
            do as a family in the week. Ten quiet minutes on Saturday evening is enough.
          </p>
        </div>
      </section>

      <section className="card p-6 sm:p-7" aria-labelledby="sunday-readings">
        <h2 id="sunday-readings" className="text-2xl font-semibold">
          1. Read together
        </h2>
        {readings.refs.length > 0 ? (
          <ul className="mt-2 space-y-2">
            {readings.refs.map((r, i) => (
              <li key={i} className={`text-sm${r.alternative ? ' pl-4 text-soft' : ''}`}>
                {r.alternative ? (
                  <span className="italic">or </span>
                ) : (
                  <span className="font-medium">{r.label}: </span>
                )}
                {r.ref}
                <BibleLink citation={r.ref} />
                {r.blurb && (
                  <p className="mt-0.5 text-soft">
                    {r.blurb.text}
                    <span className="text-xs text-muted">
                      {r.blurb.source === 'challoner'
                        ? ' (Challoner’s summary of the chapter, Douay–Rheims)'
                        : ' (our summary)'}
                    </span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">
            The citations could not be loaded; the readings are on the USCCB site.
          </p>
        )}
        <a
          className="mt-2 inline-block text-sm text-link underline hover:no-underline"
          href={readings.link}
          target="_blank"
          rel="noreferrer"
        >
          Read the readings at USCCB
        </a>
        <p className="mt-3 text-sm text-soft">
          With young children, read just the Gospel{gospel ? ` (${gospel.ref})` : ''}, or tell it in
          your own words from a children&rsquo;s Bible.
        </p>
      </section>

      <section className="card p-6 sm:p-7" aria-labelledby="sunday-reflect">
        <h2 id="sunday-reflect" className="text-2xl font-semibold">
          2. Reflect
        </h2>
        <p className="mt-2 text-soft">{readings.reflection}</p>
      </section>

      <section className="card p-6 sm:p-7" aria-labelledby="sunday-talk">
        <h2 id="sunday-talk" className="text-2xl font-semibold">
          3. Talk about it
        </h2>
        <dl className="mt-2 space-y-3">
          <div>
            <dt className="text-sm font-medium">For adults and older children</dt>
            <dd className="prayer italic">
              {gospelQuestionFor(date, liturgical.season, gospel?.ref)}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium">For younger children</dt>
            <dd className="prayer italic">{childQuestionFor(date, liturgical.season)}</dd>
          </div>
        </dl>
      </section>

      <section className="card p-6 sm:p-7" aria-labelledby="sunday-do">
        <h2 id="sunday-do" className="text-2xl font-semibold">
          4. This week, together
        </h2>
        <p className="mt-2">{familyActivityFor(date, liturgical.season)}</p>
        <p className="mt-3 text-sm text-soft">
          Then end with an Our Father, each person adding one thing to pray for.
        </p>
      </section>

      <section className="card p-6 sm:p-7" aria-labelledby="sunday-more">
        <h2 id="sunday-more" className="text-2xl font-semibold">
          Keep going
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {bookQuiz && (
            <li>
              <Link
                className="text-link underline hover:no-underline"
                href={`/learn?book=${bookQuiz.slug}`}
              >
                A quiz on {bookQuiz.name}
              </Link>
              , the book of this Sunday&rsquo;s Gospel
            </li>
          )}
          <li>
            <Link className="text-link underline hover:no-underline" href="/quiz">
              Today&rsquo;s quiz
            </Link>{' '}
            and the{' '}
            <Link className="text-link underline hover:no-underline" href="/rosary">
              rosary, step by step
            </Link>
          </li>
          <li>
            <Link
              className="text-link underline hover:no-underline"
              href={`/calendar/${toISODate(date).replaceAll('-', '/')}`}
            >
              The Sunday&rsquo;s saints, prayers and more
            </Link>
          </li>
          <li>
            For parishes: the{' '}
            <Link className="text-link underline hover:no-underline" href={bulletinPath(date)}>
              bulletin insert for this Sunday
            </Link>
          </li>
        </ul>
        <nav aria-label="Sundays" className="mt-4 flex flex-wrap gap-4 text-sm">
          <Link
            className="text-link underline-offset-4 hover:underline"
            href={sundayPath(toISODate(addDays(date, -7)))}
          >
            ← Previous Sunday
          </Link>
          <Link
            className="text-link underline-offset-4 hover:underline"
            href={sundayPath(toISODate(addDays(date, 7)))}
          >
            Next Sunday →
          </Link>
        </nav>
      </section>
    </div>
  )
}
