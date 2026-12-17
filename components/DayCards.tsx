import { siteTimeZone, toISODate } from '@/lib/utils/date'
import type { TodayBundle } from '@/lib/types'

const COLOR_DOT: Record<TodayBundle['liturgical']['color'], string> = {
  green: 'bg-green-600',
  white: 'bg-white',
  red: 'bg-red-600',
  violet: 'bg-violet-600',
  rose: 'bg-pink-400',
  black: 'bg-black border border-neutral-600',
}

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
  const { liturgical, readings, saint: saints, hours, history, quote, catechism, rosary } = bundle
  const novenas = bundle.devotions.novenas

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <section className="card p-4" aria-labelledby="liturgical">
        <h2 id="liturgical" className="text-xl font-semibold">
          {liturgical.season}{liturgical.week ? ` · Week ${liturgical.week}` : ''}
        </h2>
        <p className="text-sm text-neutral-400">
          {showDate ? `${toISODate(date)} • ` : ''}
          <span className={`inline-block h-3 w-3 rounded-full align-middle mr-1 ${COLOR_DOT[liturgical.color]}`} aria-hidden="true" />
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
                    <a className="hover:underline" href={s.attribution.url} target="_blank" rel="noreferrer">{s.attribution.source}: {s.attribution.title}</a>
                    , licensed under{' '}
                    <a className="hover:underline" href={s.attribution.licenseUrl} target="_blank" rel="license noreferrer">{s.attribution.license}</a>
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
                <a className="text-emerald-400 hover:underline" href={a.link} target="_blank" rel="noreferrer">{a.title}</a>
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

      <section className="card p-4" aria-labelledby="rosary">
        <h2 id="rosary" className="text-xl font-semibold">Rosary Mystery{isToday ? ' Today' : ''} — {rosary.set}</h2>
        <ol className="mt-2 list-decimal pl-5 space-y-1">
          {rosary.items.map((m, i) => (
            <li key={i}>
              <span className="font-medium">{m.title}:</span> <span className="text-sm text-neutral-300">{m.meditation}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="card p-4" aria-labelledby="hours">
        <h2 id="hours" className="text-xl font-semibold">Liturgy of the Hours</h2>
        <div className="mt-2 grid grid-cols-1 gap-3">
          <div>
            <p className="font-medium">Lauds (Morning)</p>
            {hours.lauds ? (
              <ul className="text-sm text-neutral-300 list-disc pl-5">
                {hours.lauds.title && <li>{hours.lauds.title}</li>}
                {hours.lauds.antiphon && <li>Antiphon: {hours.lauds.antiphon}</li>}
                {hours.lauds.psalms?.map((p, i) => <li key={i}>Psalm: {p}</li>)}
              </ul>
            ) : <p className="text-sm text-neutral-400">Summary unavailable</p>}
          </div>
          <div>
            <p className="font-medium">Vespers (Evening)</p>
            {hours.vespers ? (
              <ul className="text-sm text-neutral-300 list-disc pl-5">
                {hours.vespers.title && <li>{hours.vespers.title}</li>}
                {hours.vespers.antiphon && <li>Antiphon: {hours.vespers.antiphon}</li>}
                {hours.vespers.psalms?.map((p, i) => <li key={i}>Psalm: {p}</li>)}
              </ul>
            ) : <p className="text-sm text-neutral-400">Summary unavailable</p>}
          </div>
        </div>
        {hours.link && <a className="mt-2 inline-block text-emerald-400 hover:underline text-sm" href={hours.link} target="_blank" rel="noreferrer">Pray now</a>}
      </section>

      <section className="card p-4" aria-labelledby="history">
        <h2 id="history" className="text-xl font-semibold">On This Day in Church History</h2>
        <ul className="mt-2 space-y-1">
          {history.map((h, i) => (
            <li key={i} className="text-sm"><span className="text-neutral-400">{h.year}:</span> {h.text} {h.link && <a className="text-emerald-400 hover:underline" href={h.link} target="_blank" rel="noreferrer">Learn more</a>}</li>
          ))}
        </ul>
      </section>

      <section className="card p-4" aria-labelledby="quote">
        <h2 id="quote" className="text-xl font-semibold">Quote of the Day</h2>
        <blockquote className="mt-2 text-lg">“{quote.text}”</blockquote>
        <p className="text-sm text-neutral-400">— {quote.author}{quote.source ? `, ${quote.source}` : ''}</p>
      </section>

      <section className="card p-4" aria-labelledby="catechism">
        <h2 id="catechism" className="text-xl font-semibold">Daily Catechism Insight</h2>
        <p className="mt-2 text-sm text-neutral-300">{catechism.paragraph}</p>
        {catechism.number && <p className="text-xs text-neutral-400 mt-1">CCC {catechism.number}{catechism.source ? ` — ${catechism.source}` : ''}</p>}
      </section>

      <section className="card p-4" aria-labelledby="novenas">
        <h2 id="novenas" className="text-xl font-semibold">Novenas & Devotions</h2>
        {novenas.length === 0 ? (
          <p className="text-neutral-400">No active novenas.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {novenas.map((n, i) => (
              <li key={i} className="text-sm">
                <span className="font-medium">{n.name}</span> — Day {n.day}
                {n.link && <a className="ml-2 text-emerald-400 hover:underline" href={n.link} target="_blank" rel="noreferrer">Open</a>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
