import PageHeader from '@/components/PageHeader'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import PrintButton from '@/components/PrintButton'
import { COLOR_LABEL, RANK_LABEL } from '@/components/liturgicalColors'
import { savedReadingsFor } from '@/lib/adapters/readings'
import { bibleHref } from '@/lib/bible/cite'
import { qrSvg } from '@/lib/bulletin/qr'
import { bulletinPath, bulletinWeek, massGospel } from '@/lib/bulletin/week'
import { sources } from '@/lib/config/sources'
import { siteUrl } from '@/lib/config/site'
import { quizBooks } from '@/lib/quiz/bank'
import { addDays, inSiteRange, parseCalendarDate } from '@/lib/utils/date'
import { gospelQuestionFor } from '@/lib/utils/gospel'
import type { MonthDay } from '@/lib/utils/month'
import { sundayPath } from '@/lib/utils/sundayPrep'
import { usccbReadingsUrl } from '@/lib/utils/usccb'

// Unit 102: a printable bulletin insert for a Sunday. Citations and links only (never the
// readings' text), the week's celebrations from the calendar, our own Gospel question, and
// a QR code to the Sunday's page. Parishes may reproduce it freely.

type BulletinParams = { yyyy: string; mm: string; dd: string }

const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})
const SHORT_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`)

function parse(params: BulletinParams): Date {
  const d = parseCalendarDate(params.yyyy, params.mm, params.dd)
  if (!d || !inSiteRange(d)) notFound()
  return d
}

const celebration = (day: MonthDay) =>
  day.liturgical.celebrations
    .map((c) => c.title)
    .join(day.liturgical.rank === 'optional memorial' ? ' or ' : '; ') ||
  `Weekday in ${day.liturgical.season}`

export const revalidate = 86400

// Built on the first visit, then cached for `revalidate`: without this, Next renders every visit.
export function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: { params: Promise<BulletinParams> }) {
  const date = parse(await params)
  const { sunday } = bulletinWeek(date)
  return {
    title: `Bulletin insert for ${LONG_DATE.format(utc(sunday.date))} — Catholic Daily Hub`,
    description: `A free, printable bulletin insert for ${celebration(sunday)}: the readings, the week's feasts and fasts, and a question on the Gospel.`,
  }
}

export default async function BulletinSundayPage({ params }: { params: Promise<BulletinParams> }) {
  const date = parse(await params)
  if (date.getDay() !== 0) redirect(bulletinPath(addDays(date, 7 - date.getDay())))

  const { sunday, week } = bulletinWeek(date)
  const day = sunday.liturgical
  const readings = savedReadingsFor(sunday.date)
  const gospel = readings ? massGospel(readings.refs) : undefined
  const book = gospel ? bibleHref(gospel.ref)?.book : undefined
  const bookQuiz = book ? quizBooks().find((b) => b.slug === book.slug) : undefined
  const base = siteUrl().replace(/\/+$/, '')
  const dayUrl = `${base}${sundayPath(sunday.date)}`
  const qr = await qrSvg(dayUrl)
  const usccb = usccbReadingsUrl(sources.readingsBase, date)

  return (
    <div>
      <div className="print:hidden">
        <PageHeader
          eyebrow="For parishes"
          title="Bulletin insert"
          aside={
            <>
              <Link className="btn-ghost" href={bulletinPath(addDays(date, -7))}>
                ← Previous Sunday
              </Link>
              <Link className="btn-ghost" href={bulletinPath(addDays(date, 7))}>
                Next Sunday →
              </Link>
            </>
          }
        >
          <p>
            A half page for your parish bulletin, free to copy and reproduce. Print it, or save it
            as a PDF from the print dialog. It has the readings&rsquo; citations (never their text),
            the week&rsquo;s feasts and fasts, a question on the Gospel and a QR code to the
            Sunday&rsquo;s page.
          </p>
          <p>
            <PrintButton label="Print this insert" />
          </p>
        </PageHeader>
      </div>

      <article
        className="bulletin card mx-auto max-w-2xl p-6 shadow-lg sm:p-10"
        data-lit={day.color}
        aria-labelledby="bulletin-title"
      >
        <header className="border-b border-line pb-3">
          <p className="text-sm text-soft">{LONG_DATE.format(utc(sunday.date))}</p>
          <h3 id="bulletin-title" className="font-serif text-2xl font-semibold">
            {celebration(sunday)}
          </h3>
          <p className="text-sm text-soft">
            {RANK_LABEL[day.rank]} · {day.season}
            {day.cycle ? ` · ${day.cycle}` : ''} · Colour: {COLOR_LABEL[day.color]}
          </p>
        </header>

        <section className="mt-4" aria-labelledby="bulletin-readings">
          <h4 id="bulletin-readings" className="font-semibold">
            The readings
          </h4>
          {readings ? (
            <ul className="mt-1 text-sm">
              {readings.refs.map((r, i) => (
                <li key={i}>
                  {r.alternative ? 'or ' : `${r.label}: `}
                  {r.ref}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm">The readings for this Sunday are at bible.usccb.org.</p>
          )}
          <p className="mt-1 text-sm print:hidden">
            <a
              className="text-link underline hover:no-underline"
              href={usccb}
              target="_blank"
              rel="noopener"
            >
              Read them at USCCB
            </a>
          </p>
        </section>

        <section className="mt-4" aria-labelledby="bulletin-ponder">
          <h4 id="bulletin-ponder" className="font-semibold">
            To ponder this week
          </h4>
          <p className="prayer mt-1">{gospelQuestionFor(date, day.season, gospel?.ref)}</p>
          {gospel && <p className="text-sm text-soft">On the Gospel, {gospel.ref}.</p>}
        </section>

        <section className="mt-4" aria-labelledby="bulletin-week">
          <h4 id="bulletin-week" className="font-semibold">
            This week
          </h4>
          {week.length ? (
            <ul className="mt-1 space-y-0.5 text-sm">
              {week.map((d) => (
                <li key={d.date}>
                  <span className="font-medium">{SHORT_DATE.format(utc(d.date))}:</span>{' '}
                  {celebration(d)}
                  {d.liturgical.rank !== 'feria' &&
                    ` (${RANK_LABEL[d.liturgical.rank].toLowerCase()})`}
                  {d.holyDay && <strong>. Holy day of obligation</strong>}
                  {d.fasting && <strong>. {d.fasting.label}</strong>}
                  {d.seasonStart &&
                    !d.liturgical.celebrations.length &&
                    `. ${d.seasonStart} begins`}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm">
              No feasts or memorials this week: weekdays in {day.season}.
            </p>
          )}
        </section>

        <footer className="mt-5 flex items-center gap-4 border-t border-line pt-4">
          <div
            role="img"
            aria-label={`QR code for ${dayUrl}`}
            className="h-24 w-24 shrink-0 bg-white [&>svg]:h-full [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: qr }}
          />
          <div className="text-sm">
            <p className="font-medium">Get ready for Sunday as a family</p>
            <p>
              The readings, questions for adults and children, and something to do together in the
              week.
            </p>
            <p className="mt-1">
              Every day: the readings, saints, the rosary, the Bible and a daily quiz
              {bookQuiz ? `, and a quiz on ${bookQuiz.name}, this Sunday’s Gospel` : ''}.
            </p>
            <p className="mt-1">
              Scan the code, or visit{' '}
              <span className="font-medium">{base.replace(/^https?:\/\//, '')}</span>. Free, with no
              ads or tracking.
            </p>
            <p className="mt-1 print:hidden">
              <Link
                className="text-link underline hover:no-underline"
                href={sundayPath(sunday.date)}
              >
                Sunday prep for families
              </Link>
            </p>
            {bookQuiz && (
              <p className="mt-1 print:hidden">
                <Link
                  className="text-link underline hover:no-underline"
                  href={`/learn?book=${bookQuiz.slug}`}
                >
                  Take the quiz on {bookQuiz.name}
                </Link>
              </p>
            )}
          </div>
        </footer>
      </article>
      <p className="mt-3 max-w-2xl text-xs text-muted print:hidden">
        The insert&rsquo;s text is ours and may be reproduced freely. The readings are listed by
        citation; their text belongs to the USCCB.
      </p>
    </div>
  )
}
