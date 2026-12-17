import AngelusCountdown from '@/components/AngelusCountdown'
import { COLOR_SWATCH } from '@/components/liturgicalColors'
import { siteTimeZone, toISODate } from '@/lib/utils/date'
import { angelusPrayer } from '@/lib/utils/prayers'
import { historyLabel, monthDay } from '@/lib/utils/history'
import { sources } from '@/lib/config/sources'
import type { TodayBundle } from '@/lib/types'

const FEAST_DATE = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })

const NEWS_DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: siteTimeZone() })

type Props = {
  bundle: TodayBundle
  date: Date
  /** Label sections as "today" (home page) rather than for a chosen date. */
  isToday?: boolean
  /** Show the date in the liturgical card (when the page has no date heading). */
  showDate?: boolean
}

/** The grid of daily cards, shared by the home page and the calendar date page. */
export default function DayCards({ bundle, date, isToday = false, showDate = false }: Props) {
  const { liturgical, readings, saint: saints, hours, history, quote, catechism, rosary, prayer } = bundle
  const novenas = bundle.devotions.novenas

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <section className="card p-4" aria-labelledby="liturgical">
        <h2 id="liturgical" className="text-xl font-semibold">
          {liturgical.season}{liturgical.week ? ` · Week ${liturgical.week}` : ''}
        </h2>
        <p className="text-sm text-neutral-400">
          {showDate ? `${toISODate(date)} • ` : ''}
          <span className={`inline-block h-3 w-3 rounded-full align-middle mr-1 ${COLOR_SWATCH[liturgical.color]}`} aria-hidden="true" />
          Color: {liturgical.color}
          {liturgical.cycle ? ` • Sunday readings: ${liturgical.cycle}` : ''}
        </p>
        <ul className="mt-2 list-disc pl-5">
          {liturgical.celebrations.map((c, i) => (
            <li key={i}>{c.title}{c.type ? <span className="text-sm text-neutral-400"> — {c.type}</span> : null}</li>
          ))}
        </ul>
      </section>

      <section className="card p-4" aria-labelledby="saint">
        <h2 id="saint" className="text-xl font-semibold">Saint / Feast of the Day</h2>
        {saints.length === 0 ? (
          <p className="text-neutral-400">No data.</p>
        ) : (
          <ul className="space-y-3 mt-2">
            {saints.map((s, i) => (
              <li key={i} className="border-t border-neutral-800 pt-2 first:border-t-0 first:pt-0">
                <p className="font-medium">{s.name}</p>
                <p className="text-sm text-neutral-300">{s.bio}</p>
                {s.attribution && (
                  <p className="text-xs text-neutral-400 mt-1">
                    From{' '}
                    <a className="underline hover:no-underline" href={s.attribution.url} target="_blank" rel="noreferrer">{s.attribution.source}: {s.attribution.title}</a>
                    , licensed under{' '}
                    <a className="underline hover:no-underline" href={s.attribution.licenseUrl} target="_blank" rel="license noreferrer">{s.attribution.license}</a>
                  </p>
                )}
                {s.prayer && <p className="text-sm italic mt-1">“{s.prayer}”</p>}
                {s.link && (
                  <a className="text-emerald-400 hover:underline text-sm" href={s.link} target="_blank" rel="noreferrer">
                    {s.kind === 'day' ? 'Saints remembered today (Vatican News)' : 'Read more at Vatican News'}
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-4" aria-labelledby="readings">
        <h2 id="readings" className="text-xl font-semibold">Mass Readings</h2>
        {readings.title && (
          <p className="text-sm text-neutral-400">
            {readings.title}{readings.lectionary ? ` • Lectionary ${readings.lectionary}` : ''}
          </p>
        )}
        {readings.refs.length > 0 ? (
          <ul className="mt-2 space-y-1">
            {readings.refs.map((r, i) => (
              <li key={i} className={`text-sm${r.alternative ? ' pl-4 text-neutral-300' : ''}`}>
                {r.alternative ? <span className="italic">or </span> : <span className="font-medium">{r.label}: </span>}
                {r.ref}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-neutral-400">The citations could not be loaded; the readings are on the USCCB site.</p>
        )}
        {readings.alternatives && readings.alternatives.length > 0 && (
          <p className="mt-2 text-sm">
            <span className="text-neutral-400">Also today: </span>
            {readings.alternatives.map((a, i) => (
              <span key={a.link}>
                {i > 0 && ' · '}
                <a className="text-emerald-400 underline hover:no-underline" href={a.link} target="_blank" rel="noreferrer">{a.title}</a>
              </span>
            ))}
          </p>
        )}
        <p className="mt-2 text-sm text-neutral-300">{readings.reflection}</p>
        <a className="mt-2 inline-block text-emerald-400 hover:underline text-sm" href={readings.link} target="_blank" rel="noreferrer">Read the readings at USCCB</a>
      </section>

      <section className="card p-4" aria-labelledby="news">
        <h2 id="news" className="text-xl font-semibold">Latest Catholic News</h2>
        {bundle.news.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-400">Headlines are unavailable right now.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {bundle.news.map(n => (
              <li key={n.link} className="text-sm">
                <a className="hover:underline" href={n.link} target="_blank" rel="noreferrer">{n.title}</a>
                <span className="block text-xs text-neutral-400">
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
        <p className="mt-1 whitespace-pre-line text-sm text-neutral-300">{prayer.text}</p>
        {prayer.source && <p className="mt-1 text-xs text-neutral-400">— {prayer.source}</p>}
      </section>

      {isToday && <AngelusCountdown prayer={angelusPrayer(liturgical.season)} />}

      <section className="card p-4" aria-labelledby="rosary">
        <h2 id="rosary" className="text-xl font-semibold">Rosary Mysteries{isToday ? ' Today' : ''} — {rosary.set}</h2>
        <ol className="mt-2 list-decimal pl-5 space-y-2">
          {rosary.items.map((m, i) => (
            <li key={i}>
              <span className="font-medium">{m.title}</span>
              {m.scriptureRef && <span className="text-xs text-neutral-400"> ({m.scriptureRef})</span>}
              <span className="block text-sm text-neutral-300">{m.meditation}</span>
              {m.fruit && <span className="block text-xs text-neutral-400">Fruit: {m.fruit}</span>}
            </li>
          ))}
        </ol>
      </section>

      <section className="card p-4" aria-labelledby="hours">
        <h2 id="hours" className="text-xl font-semibold">Liturgy of the Hours</h2>
        {hours.hours.length > 0 ? (
          <ul className="mt-2 space-y-1 text-sm">
            {hours.hours.map(h => (
              <li key={h.name}>
                <a className="text-emerald-400 hover:underline" href={h.link} target="_blank" rel="noreferrer">{h.name}</a>
              </li>
            ))}
          </ul>
        ) : (
          <>
            {hours.note && <p className="mt-2 text-sm text-neutral-400">{hours.note}</p>}
            {hours.link && <a className="mt-2 inline-block text-emerald-400 hover:underline text-sm" href={hours.link} target="_blank" rel="noreferrer">Today’s Office at Universalis</a>}
          </>
        )}
        <p className="mt-2 text-xs text-neutral-400">Texts at Universalis (US calendar).</p>
      </section>

      <section className="card p-4" aria-labelledby="history">
        <h2 id="history" className="text-xl font-semibold">On This Day in Church History</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-400">Nothing recorded for this week yet.</p>
        ) : (
          <>
            {history[0].date !== monthDay(date) && (
              <p className="mt-1 text-xs text-neutral-400">Nothing recorded for this date; here is the nearest.</p>
            )}
            <ul className="mt-2 space-y-1">
              {history.map((h, i) => (
                <li key={i} className="text-sm">
                  <span className="text-neutral-400">{historyLabel(h, date)}:</span> {h.text}{' '}
                  {h.link && <a className="text-emerald-400 underline hover:no-underline" href={h.link} target="_blank" rel="noreferrer">Learn more</a>}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="card p-4" aria-labelledby="quote">
        <h2 id="quote" className="text-xl font-semibold">Quote of the Day</h2>
        <blockquote className="mt-2 text-lg">“{quote.text}”</blockquote>
        <p className="text-sm text-neutral-400">— {quote.author}{quote.source ? `, ${quote.source}` : ''}</p>
      </section>

      <section className="card p-4" aria-labelledby="catechism">
        <h2 id="catechism" className="text-xl font-semibold">Daily Catechism Insight</h2>
        {catechism.paragraph ? (
          <>
            <p className="mt-2 text-sm text-neutral-300">{catechism.paragraph}</p>
            {catechism.number && <p className="text-xs text-neutral-400 mt-1">Our summary of CCC {catechism.number}</p>}
          </>
        ) : (
          <p className="mt-2 text-sm text-neutral-400">Unavailable right now.</p>
        )}
        <a className="mt-2 inline-block text-emerald-400 hover:underline text-sm" href={sources.catechism} target="_blank" rel="noreferrer">Read the Catechism (Vatican)</a>
      </section>

      <section className="card p-4" aria-labelledby="novenas">
        <h2 id="novenas" className="text-xl font-semibold">Novenas</h2>
        {novenas.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-400">No novena is running{isToday ? ' today' : ' on this day'}.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {novenas.map(n => (
              <li key={n.name} className="text-sm">
                <span className="font-medium">{n.name}</span> — Day {n.day} of 9
                <span className="block text-xs text-neutral-400">
                  For {n.feast}, {FEAST_DATE.format(new Date(`${n.feastDate}T00:00:00Z`))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
