import AngelusCountdown from '@/components/AngelusCountdown'
import BibleLink from '@/components/BibleLink'
import CustomiseCard from '@/components/CustomiseCard'
import MyParishCard from '@/components/MyParishCard'
import RemindersCard from '@/components/RemindersCard'
import { COLOR_LABEL, RANK_LABEL } from '@/components/liturgicalColors'
import Image from 'next/image'
import Link from 'next/link'
import { artForDate } from '@/lib/utils/art'
import { addDays, siteTimeZone, toISODate } from '@/lib/utils/date'
import { fastingFor } from '@/lib/utils/fasting'
import { gospelQuestionFor, gospelRef } from '@/lib/utils/gospel'
import { monthPath } from '@/lib/utils/month'
import { planDayFor } from '@/lib/utils/plans'
import { bibleHref } from '@/lib/bible/cite'
import { sundayPath } from '@/lib/utils/sundayPrep'
import { angelusPrayer } from '@/lib/utils/prayers'
import { historyLabel, monthDay } from '@/lib/utils/history'
import { sources } from '@/lib/config/sources'
import type { TodayBundle } from '@/lib/types'
import { HIDEABLE_CARDS, type CardId } from '@/lib/layout/cards'

const FEAST_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
})

const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

const NEWS_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: siteTimeZone(),
})

// The Angelus, reminders and My Parish appear on Today only.
const ALL_CARDS: CardId[] = HIDEABLE_CARDS.map((c) => c.id)
const DAY_CARDS = ALL_CARDS.filter((id) => !['my-parish', 'angelus', 'reminders'].includes(id))

type Props = {
  bundle: TodayBundle
  date: Date
  /** Label sections as "today" (home page) rather than for a chosen date. */
  isToday?: boolean
}

/** The grid of daily cards, shared by the home page and the calendar date page. */
export default function DayCards({ bundle, date, isToday = false }: Props) {
  const {
    liturgical,
    readings,
    saint: saints,
    hours,
    history,
    quote,
    catechism,
    rosary,
    prayer,
  } = bundle
  const novenas = bundle.devotions.novenas

  const [main, ...others] = liturgical.celebrations
  const fasting = fastingFor(date)
  const art = artForDate(date)
  const gospel = gospelRef(readings)
  const question = gospelQuestionFor(date, liturgical.season, gospel?.ref)
  const plan = planDayFor(date)
  const planRead = plan ? bibleHref(plan.day.entry.read) : null
  const when = LONG_DATE.format(
    new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())),
  )

  const firstSaint = saints.find((s) => s.kind !== 'day') ?? saints[0]
  const rosaryHref = `/rosary/${rosary.set.toLowerCase()}`
  const isWeekend = date.getDay() === 6 || date.getDay() === 0

  return (
    // The day's colour sets the liturgical accents below (lib/theme.ts); links use the accent.
    <div data-lit={liturgical.color} className="space-y-14 md:space-y-20">
      {/* 1. The day: a dark editorial hero, with the day's sacred art beside it. */}
      <section
        className="overflow-hidden rounded-2xl bg-night text-night-fg lg:flex"
        aria-labelledby="day-title"
      >
        <div className="flex flex-1 flex-col justify-center p-7 sm:p-10 lg:p-14">
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-night-gold">
            {isToday ? `Today · ${when}` : when}
          </p>
          <h1
            id="day-title"
            className="mt-4 text-4xl font-semibold leading-[1.05] text-balance sm:text-5xl lg:text-6xl"
          >
            {main?.title ?? liturgical.season}
          </h1>
          {others.length > 0 && (
            <p className="mt-3 text-night-soft">Or: {others.map((c) => c.title).join('; ')}</p>
          )}
          <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-night-soft">
            <span className="rounded-full bg-lit px-3 py-1 font-semibold text-lit-ink ring-1 ring-white/20">
              {COLOR_LABEL[liturgical.color]}
            </span>
            <span>{RANK_LABEL[liturgical.rank]}</span>
            <span aria-hidden="true">·</span>
            <span>
              {liturgical.season}
              {liturgical.week ? `, week ${liturgical.week}` : ''}
            </span>
            {liturgical.cycle && (
              <>
                <span aria-hidden="true">·</span>
                <span>Sunday readings: {liturgical.cycle}</span>
              </>
            )}
          </p>
          {fasting && (
            <p className="mt-6 max-w-xl rounded-lg border border-white/15 bg-white/5 p-4 text-sm">
              <strong className="font-semibold">
                {fasting.fast ? 'Day of fasting and abstinence.' : 'Day of abstinence.'}
              </strong>{' '}
              <span className="text-night-soft">{fasting.note}</span>
            </p>
          )}
          <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
            <a className="text-night-gold underline-offset-4 hover:underline" href="#readings">
              Today’s readings ↓
            </a>
            <Link
              className="text-night-gold underline-offset-4 hover:underline"
              href={monthPath(date.getFullYear(), date.getMonth() + 1)}
            >
              Month view
            </Link>
          </p>
        </div>
        {art && (
          <figure
            className="relative border-t border-white/10 bg-black/20 lg:w-[42%] lg:border-l lg:border-t-0"
            aria-labelledby="art"
            data-card="art"
          >
            <h2 id="art" className="sr-only">
              Sacred Art
            </h2>
            <Image
              src={art.src}
              width={art.width}
              height={art.height}
              alt={art.alt}
              sizes="(min-width: 1024px) 42vw, 100vw"
              // The hero image is above the fold on the home page.
              priority={isToday}
              // Wikimedia serves the thumbnail itself; see next.config.mjs and lib/utils/art.ts.
              unoptimized
              className="h-auto max-h-[20rem] w-full object-contain sm:max-h-[28rem] lg:h-full lg:max-h-none lg:object-cover"
            />
            <figcaption className="px-6 py-4 text-sm lg:absolute lg:inset-x-0 lg:bottom-0 lg:bg-gradient-to-t lg:from-black/85 lg:to-black/0 lg:pt-16">
              <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-night-gold">
                Sacred Art
              </span>
              <span className="mt-1 block font-serif text-lg font-semibold text-night-fg">
                {art.title}
              </span>
              <span className="block text-night-soft">
                {art.artist}
                {art.year ? `, ${art.year}` : ''}
                <span className="text-xs">
                  {' · '}
                  {art.licence}, via{' '}
                  <a
                    className="underline hover:no-underline"
                    href={art.page}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Wikimedia Commons
                  </a>
                </span>
              </span>
            </figcaption>
          </figure>
        )}
      </section>

      {/* 2. The daily essentials: the Word (the Gospel first among them), the saint, the prayer. */}
      <section aria-labelledby="daily-heading">
        <SectionHeading
          id="daily-heading"
          eyebrow={isToday ? 'The Daily' : 'The day'}
          title="The Word, the saints and prayer"
        />
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <section className="card p-6 sm:p-8 lg:col-span-7" aria-labelledby="readings">
            <p className="eyebrow">The Word</p>
            <h2 id="readings" className="mt-1 text-3xl font-semibold">
              Mass Readings
            </h2>
            {readings.title && (
              <p className="mt-1 text-sm text-muted">
                {readings.title}
                {readings.lectionary ? ` • Lectionary ${readings.lectionary}` : ''}
              </p>
            )}
            {readings.refs.length > 0 ? (
              <ul className="mt-6 divide-y divide-line border-y border-line">
                {readings.refs.map((r, i) => {
                  const isGospel = r === gospel
                  return (
                    <li
                      key={i}
                      className={
                        isGospel
                          ? '-mx-3 my-3 rounded-lg border-l-4 border-lit bg-inset px-5 py-5 sm:-mx-4'
                          : `py-4${r.alternative ? ' pl-5 text-soft' : ''}`
                      }
                    >
                      {r.alternative ? (
                        <span className="text-sm italic text-muted">or </span>
                      ) : (
                        <span
                          className={`block text-[0.72rem] font-semibold uppercase tracking-[0.16em] ${isGospel ? 'text-lit-text' : 'text-muted'}`}
                        >
                          {r.label}
                        </span>
                      )}
                      <span
                        className={`font-serif font-semibold ${isGospel ? 'text-2xl sm:text-[1.7rem]' : 'text-xl'}`}
                      >
                        {r.ref}
                      </span>
                      <span className="text-sm">
                        <BibleLink citation={r.ref} />
                      </span>
                      {r.blurb && (
                        <p className={`mt-1.5 text-soft ${isGospel ? 'text-base' : 'text-sm'}`}>
                          {r.blurb.text}
                          <span className="text-xs text-muted">
                            {r.blurb.source === 'challoner'
                              ? ' (Challoner’s summary of the chapter, Douay–Rheims)'
                              : ' (our summary)'}
                          </span>
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted">
                The citations could not be loaded; the readings are on the USCCB site.
              </p>
            )}
            {readings.alternatives && readings.alternatives.length > 0 && (
              <p className="mt-4 text-sm">
                <span className="text-muted">Also today: </span>
                {readings.alternatives.map((a, i) => (
                  <span key={a.link}>
                    {i > 0 && ' · '}
                    <a
                      className="text-link underline hover:no-underline"
                      href={a.link}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {a.title}
                    </a>
                  </span>
                ))}
              </p>
            )}
            <p className="mt-6 flex flex-wrap items-center gap-3">
              <a className="btn-primary" href={readings.link} target="_blank" rel="noreferrer">
                Read the readings at USCCB
              </a>
              {isWeekend && (
                <Link
                  className="btn-ghost"
                  href={sundayPath(toISODate(addDays(date, date.getDay() === 6 ? 1 : 0)))}
                >
                  Get ready for Sunday as a family
                </Link>
              )}
            </p>
            {isWeekend && (
              <p className="mt-2 text-xs text-muted">
                For families: the readings, questions for adults and children, and something to do
                together.
              </p>
            )}

            <div className="mt-8 rounded-xl border border-line bg-page p-5 sm:p-6">
              <h3 id="pray-gospel" className="font-serif text-2xl font-semibold">
                Pray with {isToday ? 'today’s' : 'the'} Gospel
              </h3>
              <ol
                className="mt-4 space-y-4 text-sm [counter-reset:step]"
                aria-labelledby="pray-gospel"
              >
                {[
                  [
                    'Be still.',
                    <span key="s" className="text-soft">
                      Take a moment of quiet and ask the Holy Spirit to open your heart.
                    </span>,
                  ],
                  [
                    'Read.',
                    <span key="r">
                      <a
                        className="text-link underline hover:no-underline"
                        href={readings.link}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {gospel ? `${gospel.ref} at USCCB` : 'The Gospel at USCCB'}
                      </a>
                      {gospel && <BibleLink citation={gospel.ref} />}
                      <span className="text-soft">, slowly, perhaps twice.</span>
                    </span>,
                  ],
                  [
                    'Reflect.',
                    <span key="f" className="text-soft">
                      {readings.reflection}
                    </span>,
                  ],
                  [
                    'Ponder.',
                    <span key="p" className="prayer italic text-fg">
                      {question}
                    </span>,
                  ],
                  [
                    'Respond.',
                    <span key="o" className="text-soft">
                      Speak to the Lord in your own words, and end with an Our Father.
                    </span>,
                  ],
                ].map(([label, text], i) => (
                  // The number is drawn by CSS (a counter), so it isn't part of the step's text.
                  <li
                    key={i}
                    className="grid grid-cols-[2rem_1fr] gap-x-3 [counter-increment:step] before:flex before:h-7 before:w-7 before:items-center before:justify-center before:rounded-full before:border before:border-gold before:font-serif before:text-sm before:font-semibold before:text-fg before:content-[counter(step)]"
                  >
                    <span>
                      <span className="font-semibold">{label}</span> {text}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <div className="space-y-6 lg:col-span-5">
            <section className="card p-6 sm:p-7" aria-labelledby="saint">
              <p className="eyebrow">The saints</p>
              <h2 id="saint" className="mt-1 text-2xl font-semibold">
                Saint / Feast of the Day
              </h2>
              {saints.length === 0 ? (
                <p className="mt-2 text-muted">No data.</p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {saints.map((s, i) => (
                    <li key={i} className="border-t border-line pt-4 first:border-t-0 first:pt-0">
                      <p
                        className={`font-serif font-semibold ${s === firstSaint ? 'text-2xl' : 'text-xl'}`}
                      >
                        {s.name}
                      </p>
                      <p className="mt-1 text-sm text-soft">{s.bio}</p>
                      {s.patronage?.length ? (
                        <p className="mt-1 text-xs text-muted">
                          Patron of{' '}
                          {new Intl.ListFormat('en', { type: 'conjunction' }).format(s.patronage)}
                        </p>
                      ) : null}
                      {s.attribution && (
                        <p className="mt-1 text-xs text-muted">
                          From{' '}
                          <a
                            className="underline hover:no-underline"
                            href={s.attribution.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {s.attribution.source}: {s.attribution.title}
                          </a>
                          , licensed under{' '}
                          <a
                            className="underline hover:no-underline"
                            href={s.attribution.licenseUrl}
                            target="_blank"
                            rel="license noreferrer"
                          >
                            {s.attribution.license}
                          </a>
                        </p>
                      )}
                      {s.prayer && <p className="prayer mt-2 italic">“{s.prayer}”</p>}
                      {s.link && (
                        <a className="more mt-2" href={s.link} target="_blank" rel="noreferrer">
                          {s.kind === 'day'
                            ? 'Saints remembered today (Vatican News)'
                            : 'Read more at Vatican News'}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/saints" className="more mt-5 border-t border-line pt-4 w-full">
                All saints and feasts of the year
              </Link>
            </section>

            <section className="card relative overflow-hidden p-6 sm:p-7" aria-labelledby="prayer">
              <span className="rule-gold" aria-hidden="true" />
              <p className="eyebrow mt-4">Prayer</p>
              <h2 id="prayer" className="mt-1 text-2xl font-semibold">
                Prayer of the Day
              </h2>
              <p className="mt-3 font-semibold">{prayer.title}</p>
              <p className="prayer mt-2 whitespace-pre-line text-soft">{prayer.text}</p>
              {prayer.source && <p className="mt-2 text-xs text-muted">— {prayer.source}</p>}
            </section>
          </div>
        </div>
      </section>

      {/* 3. Personal: the visitor's parish, the Angelus, reminders, and a seasonal plan. */}
      {(isToday || plan) && (
        <section aria-labelledby="yours-heading">
          <SectionHeading
            id="yours-heading"
            eyebrow="Your day"
            title={isToday ? 'Keep the hours of the day' : 'Seasonal plan'}
          />
          <div className="grid items-start gap-6 md:grid-cols-2 lg:grid-cols-3">
            {isToday && (
              <div className="contents" data-card="my-parish">
                <MyParishCard />
              </div>
            )}
            {isToday && (
              <div className="contents" data-card="angelus">
                <AngelusCountdown prayer={angelusPrayer(liturgical.season)} />
              </div>
            )}
            {isToday && (
              <div className="contents" data-card="reminders">
                <RemindersCard />
              </div>
            )}
            {plan && (
              <section className="card p-6" aria-labelledby="plan" data-card="plan">
                <p className="eyebrow">Seasonal plan</p>
                <h2 id="plan" className="mt-1 text-2xl font-semibold">
                  {plan.plan.title.split(':')[0]}, day {plan.day.day} of {plan.total}
                </h2>
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-inset" aria-hidden="true">
                  <div
                    className="h-full bg-lit"
                    style={{ width: `${Math.round((plan.day.day / plan.total) * 100)}%` }}
                  />
                </div>
                <p className="mt-4">{plan.day.entry.line}</p>
                <p className="mt-3 text-sm">
                  <span className="font-semibold">Read: </span>
                  {planRead ? (
                    <Link className="text-link underline hover:no-underline" href={planRead.href}>
                      {plan.day.entry.read}
                    </Link>
                  ) : (
                    plan.day.entry.read
                  )}
                </p>
                <Link className="more mt-4" href={`/plans/${plan.plan.id}#day-${plan.day.day}`}>
                  Open the day-by-day plan
                </Link>
              </section>
            )}
          </div>
        </section>
      )}

      {/* 4. Explore: the site's sections, each a real page. */}
      {isToday && (
        <section aria-labelledby="explore-heading">
          <SectionHeading id="explore-heading" eyebrow="Explore" title="Pray, read and learn" />
          <ul className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                href: '/bible',
                kicker: 'Scripture',
                title: 'The Bible',
                text: 'All 73 books of the Douay–Rheims, chapter by chapter.',
              },
              {
                href: rosaryHref,
                kicker: 'Prayer',
                title: 'The Rosary',
                text: `Today: the ${rosary.set} Mysteries, prayed bead by bead.`,
              },
              {
                href: '/saints',
                kicker: 'The saints',
                title: 'Saints and feasts',
                text: 'Every solemnity, feast and memorial of the year.',
              },
              {
                href: monthPath(date.getFullYear(), date.getMonth() + 1),
                kicker: 'Calendar',
                title: 'The liturgical year',
                text: 'The month’s feasts, seasons, holy days and fasts.',
              },
              {
                href: '/latin',
                kicker: 'Learn',
                title: 'Latin',
                text: 'The Mass, prayers, antiphons and hymns, line by line.',
              },
              {
                href: '/confession',
                kicker: 'Sacraments',
                title: 'Confession',
                text: 'An examination of conscience and the rite, step by step.',
              },
              {
                href: '/plans',
                kicker: 'Seasons',
                title: 'Advent & Lent plans',
                text: 'A passage, a prayer and a line for each day.',
              },
              {
                href: '/parishes',
                kicker: 'Near you',
                title: 'Find a Parish',
                text: 'Catholic churches nearby, with Mass and confession times.',
              },
            ].map((t) => (
              <li key={t.href} className="bg-surface">
                <Link
                  href={t.href}
                  className="group flex h-full flex-col p-6 transition-colors hover:bg-inset"
                >
                  <span className="eyebrow">{t.kicker}</span>
                  <span className="mt-2 font-serif text-2xl font-semibold">{t.title}</span>
                  <span className="mt-1 text-sm text-soft">{t.text}</span>
                  <span className="mt-4 text-sm font-semibold text-link" aria-hidden="true">
                    Open{' '}
                    <span className="inline-block transition-transform group-hover:translate-x-0.5">
                      →
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 5. Engagement: the daily quiz. */}
      {isToday && (
        <section
          className="relative overflow-hidden rounded-2xl bg-night px-7 py-10 text-night-fg sm:px-10 md:py-14"
          aria-labelledby="quiz-band"
        >
          <div className="max-w-2xl">
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-night-gold">
              Test your knowledge
            </p>
            <h2 id="quiz-band" className="mt-3 text-3xl font-semibold sm:text-4xl">
              Five questions a day on the faith
            </h2>
            <p className="mt-3 text-night-soft">
              Scripture, the saints, the sacraments, the liturgy and Church history: a new Daily
              Quiz every day, or a quiz on the topics and books you choose.
            </p>
            <p className="mt-7 flex flex-wrap gap-3">
              <Link href="/quiz" className="btn bg-night-gold text-night hover:opacity-90">
                Take today’s quiz
              </Link>
              <Link
                href="/learn"
                className="btn border border-white/25 text-night-fg hover:bg-white/10"
              >
                Learn by topic
              </Link>
            </p>
          </div>
        </section>
      )}

      {/* 6. More for the day, in columns so cards of different lengths pack together. */}
      <section aria-labelledby="more-heading">
        <SectionHeading
          id="more-heading"
          eyebrow="More for the day"
          title="Devotions, history and news"
        />
        <div className="columns-1 gap-6 md:columns-2 lg:columns-3 [&>*]:mb-6 [&>*]:break-inside-avoid">
          <section className="card p-6" aria-labelledby="rosary">
            <p className="eyebrow">Prayer</p>
            <h2 id="rosary" className="mt-1 text-2xl font-semibold">
              Rosary Mysteries{isToday ? ' Today' : ''} — {rosary.set}
            </h2>
            <ol className="mt-4 space-y-3">
              {rosary.items.map((m, i) => (
                <li key={i} className="grid grid-cols-[1.5rem_1fr] gap-x-2">
                  <span
                    aria-hidden="true"
                    className="font-serif text-lg font-semibold text-lit-text"
                  >
                    {i + 1}
                  </span>
                  <span>
                    <span className="font-semibold">{m.title}</span>
                    {m.scriptureRef && (
                      <span className="text-xs text-muted"> ({m.scriptureRef})</span>
                    )}
                    <span className="prayer block text-soft">{m.meditation}</span>
                    {m.fruit && <span className="block text-xs text-muted">Fruit: {m.fruit}</span>}
                  </span>
                </li>
              ))}
            </ol>
            <Link className="btn-primary mt-5" href={rosaryHref}>
              Pray the Rosary step by step
            </Link>
          </section>

          <section className="card p-6" aria-labelledby="hours" data-card="hours">
            <p className="eyebrow">The Divine Office</p>
            <h2 id="hours" className="mt-1 text-2xl font-semibold">
              Liturgy of the Hours
            </h2>
            {hours.hours.length > 0 ? (
              <ul className="mt-3 divide-y divide-line text-sm">
                {hours.hours.map((h) => (
                  <li key={h.name}>
                    <a
                      className="flex justify-between py-2 text-link hover:underline"
                      href={h.link}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {h.name}
                      <span aria-hidden="true">↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <>
                {hours.note && <p className="mt-2 text-sm text-muted">{hours.note}</p>}
                {hours.link && (
                  <a className="more mt-2" href={hours.link} target="_blank" rel="noreferrer">
                    Today’s Office at Universalis
                  </a>
                )}
              </>
            )}
            <p className="mt-2 text-xs text-muted">Texts at Universalis (US calendar).</p>
          </section>

          <section className="card p-6" aria-labelledby="quote" data-card="quote">
            <p className="eyebrow">Words of the saints</p>
            <h2 id="quote" className="mt-1 text-2xl font-semibold">
              Quote of the Day
            </h2>
            <blockquote className="prayer mt-3 text-2xl leading-snug">“{quote.text}”</blockquote>
            <p className="mt-2 text-sm text-muted">
              — {quote.author}
              {quote.source ? `, ${quote.source}` : ''}
            </p>
          </section>

          <section className="card p-6" aria-labelledby="history" data-card="history">
            <p className="eyebrow">Church history</p>
            <h2 id="history" className="mt-1 text-2xl font-semibold">
              On This Day in Church History
            </h2>
            {history.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Nothing recorded for this week yet.</p>
            ) : (
              <>
                {history[0].date !== monthDay(date) && (
                  <p className="mt-1 text-xs text-muted">
                    Nothing recorded for this date; here is the nearest.
                  </p>
                )}
                <ul className="mt-3 space-y-3">
                  {history.map((h, i) => (
                    <li key={i} className="text-sm">
                      <span className="block text-xs font-semibold uppercase tracking-wider text-muted">
                        {historyLabel(h, date)}
                      </span>{' '}
                      {h.text}{' '}
                      {h.link && (
                        <a
                          className="text-link underline hover:no-underline"
                          href={h.link}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Learn more
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="card p-6" aria-labelledby="catechism" data-card="catechism">
            <p className="eyebrow">Teaching</p>
            <h2 id="catechism" className="mt-1 text-2xl font-semibold">
              Daily Catechism Insight
            </h2>
            {catechism.paragraph ? (
              <>
                <p className="mt-3 text-soft">{catechism.paragraph}</p>
                {catechism.number && (
                  <p className="mt-1 text-xs text-muted">Our summary of CCC {catechism.number}</p>
                )}
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">Unavailable right now.</p>
            )}
            <a className="more mt-3" href={sources.catechism} target="_blank" rel="noreferrer">
              Read the Catechism (Vatican)
            </a>
          </section>

          <section className="card p-6" aria-labelledby="novenas" data-card="novenas">
            <p className="eyebrow">Devotions</p>
            <h2 id="novenas" className="mt-1 text-2xl font-semibold">
              Novenas
            </h2>
            {novenas.length === 0 ? (
              <p className="mt-2 text-sm text-muted">
                No novena is running{isToday ? ' today' : ' on this day'}.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {novenas.map((n) => (
                  <li key={n.name} className="text-sm">
                    <span className="font-semibold">{n.name}</span> — Day {n.day} of 9
                    <span
                      className="mt-1.5 block h-1 overflow-hidden rounded-full bg-inset"
                      aria-hidden="true"
                    >
                      <span
                        className="block h-full bg-lit"
                        style={{ width: `${Math.round((n.day / 9) * 100)}%` }}
                      />
                    </span>
                    <span className="mt-1 block text-xs text-muted">
                      For {n.feast}, {FEAST_DATE.format(new Date(`${n.feastDate}T00:00:00Z`))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-6" aria-labelledby="news" data-card="news">
            <p className="eyebrow">Headlines</p>
            <h2 id="news" className="mt-1 text-2xl font-semibold">
              Latest Catholic News
            </h2>
            {bundle.news.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Headlines are unavailable right now.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {bundle.news.map((n) => (
                  <li key={n.link} className="py-2.5 text-sm">
                    <a
                      className="font-medium hover:underline"
                      href={n.link}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {n.title}
                    </a>
                    <span className="block text-xs text-muted">
                      {n.source}
                      {n.published ? ` • ${NEWS_DATE.format(new Date(n.published))}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <CustomiseCard cards={isToday ? ALL_CARDS : DAY_CARDS} />
      </section>
    </div>
  )
}

/** A section's eyebrow and serif title, with a short gold rule. */
function SectionHeading({ id, eyebrow, title }: { id: string; eyebrow: string; title: string }) {
  return (
    <header className="mb-6 flex items-end justify-between gap-4 border-b border-line pb-4 md:mb-8">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 id={id} className="section-title mt-1">
          {title}
        </h2>
      </div>
      <span className="rule-gold mb-3 hidden sm:block" aria-hidden="true" />
    </header>
  )
}
