import Link from 'next/link'
import AngelusCountdown from '@/components/AngelusCountdown'
import { COLOR_LABEL } from '@/components/liturgicalColors'
import { getTodayBundle } from '@/lib/today'
import { todayInZone } from '@/lib/utils/date'
import { historyLabel } from '@/lib/utils/history'
import { angelusPrayer } from '@/lib/utils/prayers'
import { firstSentence } from '@/lib/utils/text'
import { gospelRef } from '@/lib/utils/gospel'

export const metadata = { title: 'Widgets — Catholic Daily Hub' }

// Same refresh as the home page: the daily cron warms the caches just after midnight.
export const revalidate = 900

const tile = 'card p-4'
const more = 'mt-2 inline-block text-link hover:underline text-sm'

export default async function WidgetsPage() {
  const date = todayInZone()
  const { bundle } = await getTodayBundle(date)
  const { liturgical, readings, saint: saints, rosary, history } = bundle
  // On a weekday the first entry is the day itself; show a saint Vatican News names instead.
  const saint = saints.find(s => s.kind !== 'day') ?? saints[0]
  const gospel = gospelRef(readings)
  const event = history[0]

  return (
    <section className="space-y-6" data-lit={liturgical.color}>
      <h2 className="text-2xl font-semibold">Mobile Widgets</h2>
      <p className="text-sm text-muted">Today at a glance, in compact tiles. The full cards are on the home page.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <section className={tile} aria-labelledby="w-saint">
          <h3 id="w-saint" className="font-medium mb-1">Saint of the Day</h3>
          {saint ? (
            <>
              <p className="font-semibold">{saint.name}</p>
              {saint.bio && <p className="text-sm text-soft">{firstSentence(saint.bio)}</p>}
            </>
          ) : (
            <p className="text-sm text-muted">Unavailable right now.</p>
          )}
          <Link className={more} href="/#saint">More</Link>
        </section>

        <section className={tile} aria-labelledby="w-gospel">
          <h3 id="w-gospel" className="font-medium mb-1">Daily Gospel</h3>
          <p className="font-semibold">{gospel ? gospel.ref : 'Citation unavailable'}</p>
          <p className="text-sm text-soft">{firstSentence(readings.reflection)}</p>
          <a className={more} href={readings.link} target="_blank" rel="noreferrer">Read at USCCB</a>
        </section>

        <section className={tile} aria-labelledby="w-rosary">
          <h3 id="w-rosary" className="font-medium mb-1">Rosary Today</h3>
          <p className="text-sm text-muted">{rosary.set} Mysteries</p>
          <ol className="mt-2 flex flex-wrap gap-2">
            {rosary.items.map(m => (
              <li key={m.title} className="rounded-full border border-line bg-inset px-2 py-0.5 text-xs">{m.title}</li>
            ))}
          </ol>
        </section>

        <section className={tile} aria-labelledby="w-color">
          <h3 id="w-color" className="font-medium mb-1">Liturgical Color</h3>
          <p className="mt-1 flex items-center gap-3">
            <span className="inline-block h-10 w-10 rounded-full bg-lit border border-line" aria-hidden="true" />
            <span>
              <span className="block font-semibold">{COLOR_LABEL[liturgical.color]}</span>
              <span className="block text-sm text-muted">{liturgical.celebrations[0]?.title ?? liturgical.season}</span>
            </span>
          </p>
        </section>

        <AngelusCountdown prayer={angelusPrayer(liturgical.season)} />

        <section className={tile} aria-labelledby="w-history">
          <h3 id="w-history" className="font-medium mb-1">On This Day</h3>
          {event ? (
            <p className="text-sm">
              <span className="font-semibold">{historyLabel(event, date)}</span>{' '}
              <span className="text-soft">{event.text}</span>
            </p>
          ) : (
            <p className="text-sm text-muted">Nothing recorded for this week yet.</p>
          )}
          <Link className={more} href="/#history">More</Link>
        </section>
      </div>
      <div className="card p-4">
        <h3 className="font-medium mb-2">Add to Home Screen</h3>
        <ol className="list-decimal list-inside text-sm text-soft space-y-1">
          <li>Open this site in your mobile browser.</li>
          <li>Use the browser menu to find &quot;Add to Home Screen&quot;.</li>
          <li>Follow prompts. On iOS Safari, use the share icon.</li>
        </ol>
      </div>
    </section>
  )
}
