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

const FEAST_DATE = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })

const LONG_DATE = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

const NEWS_DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: siteTimeZone() })

// The Angelus, reminders and My Parish appear on Today only.
const ALL_CARDS: CardId[] = HIDEABLE_CARDS.map(c => c.id)
const DAY_CARDS = ALL_CARDS.filter(id => !['my-parish', 'angelus', 'reminders'].includes(id))

type Props = {
  bundle: TodayBundle
  date: Date
  /** Label sections as "today" (home page) rather than for a chosen date. */
  isToday?: boolean
}

/** The grid of daily cards, shared by the home page and the calendar date page. */
export default function DayCards({ bundle, date, isToday = false }: Props) {
  const { liturgical, readings, saint: saints, hours, history, quote, catechism, rosary, prayer } = bundle
  const novenas = bundle.devotions.novenas

  const [main, ...others] = liturgical.celebrations
  const fasting = fastingFor(date)
  const art = artForDate(date)
  const gospel = gospelRef(readings)
  const question = gospelQuestionFor(date, liturgical.season)
  const plan = planDayFor(date)
  const planRead = plan ? bibleHref(plan.day.entry.read) : null
  const when = LONG_DATE.format(new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())))

  return (
    // The day's colour sets the accents of every card below (lib/theme.ts).
    <div data-lit={liturgical.color} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <section className="card col-span-full overflow-hidden" aria-labelledby="day-title">
        <div className="h-2 bg-lit" aria-hidden="true" />
        <div className="p-5 md:p-7">
          <p className="text-sm text-muted">{isToday ? `Today, ${when}` : when}</p>
          <h2 id="day-title" className="mt-1 text-3xl md:text-5xl font-semibold leading-tight text-balance">
            {main?.title ?? liturgical.season}
          </h2>
          {others.length > 0 && (
            <p className="mt-2 text-soft">
              Or: {others.map(c => c.title).join('; ')}
            </p>
          )}
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-soft">
            <span className="rounded-full bg-lit px-3 py-1 font-medium text-lit-ink">{COLOR_LABEL[liturgical.color]}</span>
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
            <span aria-hidden="true">·</span>
            <Link className="text-link underline-offset-4 hover:underline" href={monthPath(date.getFullYear(), date.getMonth() + 1)}>
              Month view
            </Link>
          </p>
          {fasting && (
            <p className="mt-4 rounded-lg border border-line bg-inset p-3 text-sm">
              <strong className="font-semibold">{fasting.fast ? 'Day of fasting and abstinence.' : 'Day of abstinence.'}</strong>{' '}
              <span className="text-soft">{fasting.note}</span>
            </p>
          )}
        </div>
      </section>

      {isToday && (
        <div className="contents" data-card="my-parish">
          <MyParishCard />
        </div>
      )}

      <section className="card p-4" aria-labelledby="readings">
        <h2 id="readings" className="text-xl font-semibold">Mass Readings</h2>
        {readings.title && (
          <p className="text-sm text-muted">
            {readings.title}{readings.lectionary ? ` • Lectionary ${readings.lectionary}` : ''}
          </p>
        )}
        {readings.refs.length > 0 ? (
          <ul className="mt-2 space-y-2">
            {readings.refs.map((r, i) => (
              <li key={i} className={`text-sm${r.alternative ? ' pl-4 text-soft' : ''}`}>
                {r.alternative ? <span className="italic">or </span> : <span className="font-medium">{r.label}: </span>}
                {r.ref}
                <BibleLink citation={r.ref} />
                {r.blurb && (
                  <p className="mt-0.5 text-soft">
                    {r.blurb.text}
                    <span className="text-xs text-muted">
                      {r.blurb.source === 'challoner' ? ' (Challoner’s summary of the chapter, Douay–Rheims)' : ' (our summary)'}
                    </span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">The citations could not be loaded; the readings are on the USCCB site.</p>
        )}
        {readings.alternatives && readings.alternatives.length > 0 && (
          <p className="mt-2 text-sm">
            <span className="text-muted">Also today: </span>
            {readings.alternatives.map((a, i) => (
              <span key={a.link}>
                {i > 0 && ' · '}
                <a className="text-link underline hover:no-underline" href={a.link} target="_blank" rel="noreferrer">{a.title}</a>
              </span>
            ))}
          </p>
        )}
        <a className="mt-2 inline-block text-link hover:underline text-sm" href={readings.link} target="_blank" rel="noreferrer">Read the readings at USCCB</a>
        {(date.getDay() === 6 || date.getDay() === 0) && (
          <p className="mt-2 text-sm">
            <Link className="text-link underline hover:no-underline" href={sundayPath(toISODate(addDays(date, date.getDay() === 6 ? 1 : 0)))}>
              Get ready for Sunday as a family
            </Link>
            <span className="text-soft">: the readings, questions for adults and children, and something to do together.</span>
          </p>
        )}

        <h3 id="pray-gospel" className="mt-4 border-t border-line pt-3 text-lg font-semibold">Pray with {isToday ? 'today’s' : 'the'} Gospel</h3>
        <ol className="mt-2 space-y-2 text-sm" aria-labelledby="pray-gospel">
          <li>
            <span className="font-medium">Be still.</span>{' '}
            <span className="text-soft">Take a moment of quiet and ask the Holy Spirit to open your heart.</span>
          </li>
          <li>
            <span className="font-medium">Read.</span>{' '}
            <a className="text-link underline hover:no-underline" href={readings.link} target="_blank" rel="noreferrer">
              {gospel ? `${gospel.ref} at USCCB` : 'The Gospel at USCCB'}
            </a>
            {gospel && <BibleLink citation={gospel.ref} />}
            <span className="text-soft">, slowly, perhaps twice.</span>
          </li>
          <li>
            <span className="font-medium">Reflect.</span> <span className="text-soft">{readings.reflection}</span>
          </li>
          <li>
            <span className="font-medium">Ponder.</span> <span className="prayer italic">{question}</span>
          </li>
          <li>
            <span className="font-medium">Respond.</span>{' '}
            <span className="text-soft">Speak to the Lord in your own words, and end with an Our Father.</span>
          </li>
        </ol>
      </section>

      <section className="card p-4" aria-labelledby="saint">
        <h2 id="saint" className="text-xl font-semibold">Saint / Feast of the Day</h2>
        {saints.length === 0 ? (
          <p className="text-muted">No data.</p>
        ) : (
          <ul className="space-y-3 mt-2">
            {saints.map((s, i) => (
              <li key={i} className="border-t border-line pt-2 first:border-t-0 first:pt-0">
                <p className="font-medium">{s.name}</p>
                <p className="text-sm text-soft">{s.bio}</p>
                {s.attribution && (
                  <p className="text-xs text-muted mt-1">
                    From{' '}
                    <a className="underline hover:no-underline" href={s.attribution.url} target="_blank" rel="noreferrer">{s.attribution.source}: {s.attribution.title}</a>
                    , licensed under{' '}
                    <a className="underline hover:no-underline" href={s.attribution.licenseUrl} target="_blank" rel="license noreferrer">{s.attribution.license}</a>
                  </p>
                )}
                {s.prayer && <p className="text-sm italic mt-1">“{s.prayer}”</p>}
                {s.link && (
                  <a className="text-link hover:underline text-sm" href={s.link} target="_blank" rel="noreferrer">
                    {s.kind === 'day' ? 'Saints remembered today (Vatican News)' : 'Read more at Vatican News'}
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
        <Link href="/saints" className="mt-3 block text-sm text-link underline-offset-4 hover:underline">All saints and feasts of the year</Link>
      </section>

      {art && (
        <figure className="card overflow-hidden" aria-labelledby="art" data-card="art">
          <h2 id="art" className="px-4 pt-4 text-xl font-semibold">Sacred Art</h2>
          <Image
            src={art.src}
            width={art.width}
            height={art.height}
            alt={art.alt}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            loading="lazy"
            // Wikimedia serves the thumbnail itself; see next.config.mjs and lib/utils/art.ts.
            unoptimized
            className="mt-3 h-auto max-h-[32rem] w-full bg-inset object-contain"
          />
          <figcaption className="p-4 text-sm">
            <span className="font-medium">{art.title}</span>
            <span className="block text-soft">
              {art.artist}
              {art.year ? `, ${art.year}` : ''}
            </span>
            <span className="mt-1 block text-xs text-muted">
              {art.licence}, via{' '}
              <a className="underline hover:no-underline" href={art.page} target="_blank" rel="noreferrer">
                Wikimedia Commons
              </a>
            </span>
          </figcaption>
        </figure>
      )}

      <section className="card p-4" aria-labelledby="news" data-card="news">
        <h2 id="news" className="text-xl font-semibold">Latest Catholic News</h2>
        {bundle.news.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Headlines are unavailable right now.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {bundle.news.map(n => (
              <li key={n.link} className="text-sm">
                <a className="hover:underline" href={n.link} target="_blank" rel="noreferrer">{n.title}</a>
                <span className="block text-xs text-muted">
                  {n.source}
                  {n.published ? ` • ${NEWS_DATE.format(new Date(n.published))}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-4" aria-labelledby="prayer">
        <h2 id="prayer" className="text-xl font-semibold">Prayer of the Day</h2>
        <p className="mt-2 font-medium">{prayer.title}</p>
        <p className="prayer mt-1 whitespace-pre-line text-soft">{prayer.text}</p>
        {prayer.source && <p className="mt-1 text-xs text-muted">— {prayer.source}</p>}
      </section>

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

      <section className="card p-4" aria-labelledby="rosary">
        <h2 id="rosary" className="text-xl font-semibold">Rosary Mysteries{isToday ? ' Today' : ''} — {rosary.set}</h2>
        <ol className="mt-2 list-decimal pl-5 space-y-2">
          {rosary.items.map((m, i) => (
            <li key={i}>
              <span className="font-medium">{m.title}</span>
              {m.scriptureRef && <span className="text-xs text-muted"> ({m.scriptureRef})</span>}
              <span className="prayer block text-soft">{m.meditation}</span>
              {m.fruit && <span className="block text-xs text-muted">Fruit: {m.fruit}</span>}
            </li>
          ))}
        </ol>
        <Link className="mt-3 inline-block text-link hover:underline text-sm" href={`/rosary/${rosary.set.toLowerCase()}`}>
          Pray the Rosary step by step
        </Link>
      </section>

      {plan && (
        <section className="card p-4" aria-labelledby="plan" data-card="plan">
          <h2 id="plan" className="text-xl font-semibold">
            {plan.plan.title.split(':')[0]}, day {plan.day.day} of {plan.total}
          </h2>
          <p className="mt-2">{plan.day.entry.line}</p>
          <p className="mt-2 text-sm">
            <span className="font-medium">Read: </span>
            {planRead ? (
              <Link className="text-link underline hover:no-underline" href={planRead.href}>
                {plan.day.entry.read}
              </Link>
            ) : (
              plan.day.entry.read
            )}
          </p>
          <Link className="mt-3 inline-block text-link hover:underline text-sm" href={`/plans/${plan.plan.id}#day-${plan.day.day}`}>
            Open the day-by-day plan
          </Link>
        </section>
      )}

      <section className="card p-4" aria-labelledby="hours" data-card="hours">
        <h2 id="hours" className="text-xl font-semibold">Liturgy of the Hours</h2>
        {hours.hours.length > 0 ? (
          <ul className="mt-2 space-y-1 text-sm">
            {hours.hours.map(h => (
              <li key={h.name}>
                <a className="text-link hover:underline" href={h.link} target="_blank" rel="noreferrer">{h.name}</a>
              </li>
            ))}
          </ul>
        ) : (
          <>
            {hours.note && <p className="mt-2 text-sm text-muted">{hours.note}</p>}
            {hours.link && <a className="mt-2 inline-block text-link hover:underline text-sm" href={hours.link} target="_blank" rel="noreferrer">Today’s Office at Universalis</a>}
          </>
        )}
        <p className="mt-2 text-xs text-muted">Texts at Universalis (US calendar).</p>
      </section>

      <section className="card p-4" aria-labelledby="history" data-card="history">
        <h2 id="history" className="text-xl font-semibold">On This Day in Church History</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nothing recorded for this week yet.</p>
        ) : (
          <>
            {history[0].date !== monthDay(date) && (
              <p className="mt-1 text-xs text-muted">Nothing recorded for this date; here is the nearest.</p>
            )}
            <ul className="mt-2 space-y-1">
              {history.map((h, i) => (
                <li key={i} className="text-sm">
                  <span className="text-muted">{historyLabel(h, date)}:</span> {h.text}{' '}
                  {h.link && <a className="text-link underline hover:no-underline" href={h.link} target="_blank" rel="noreferrer">Learn more</a>}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="card p-4" aria-labelledby="quote" data-card="quote">
        <h2 id="quote" className="text-xl font-semibold">Quote of the Day</h2>
        <blockquote className="prayer mt-2 text-xl">“{quote.text}”</blockquote>
        <p className="text-sm text-muted">— {quote.author}{quote.source ? `, ${quote.source}` : ''}</p>
      </section>

      <section className="card p-4" aria-labelledby="catechism" data-card="catechism">
        <h2 id="catechism" className="text-xl font-semibold">Daily Catechism Insight</h2>
        {catechism.paragraph ? (
          <>
            <p className="mt-2 text-sm text-soft">{catechism.paragraph}</p>
            {catechism.number && <p className="text-xs text-muted mt-1">Our summary of CCC {catechism.number}</p>}
          </>
        ) : (
          <p className="mt-2 text-sm text-muted">Unavailable right now.</p>
        )}
        <a className="mt-2 inline-block text-link hover:underline text-sm" href={sources.catechism} target="_blank" rel="noreferrer">Read the Catechism (Vatican)</a>
      </section>

      <section className="card p-4" aria-labelledby="novenas" data-card="novenas">
        <h2 id="novenas" className="text-xl font-semibold">Novenas</h2>
        {novenas.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No novena is running{isToday ? ' today' : ' on this day'}.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {novenas.map(n => (
              <li key={n.name} className="text-sm">
                <span className="font-medium">{n.name}</span> — Day {n.day} of 9
                <span className="block text-xs text-muted">
                  For {n.feast}, {FEAST_DATE.format(new Date(`${n.feastDate}T00:00:00Z`))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <CustomiseCard cards={isToday ? ALL_CARDS : DAY_CARDS} />
    </div>
  )
}
