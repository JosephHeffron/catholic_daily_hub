'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { nextAngelus } from '@/lib/utils/notifications'
import type { Prayer } from '@/lib/types'

const STORAGE_KEY = 'angelusReminder'

type Props = { prayer: Prayer }

function formatWait(ms: number): string {
  const mins = Math.max(1, Math.ceil(ms / 60_000))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0 ? `${h} h ${m} min` : `${m} min`
}

type Permission = NotificationPermission | 'unsupported'

// The reminder setting lives in localStorage; read it as an external store so the
// server render (no storage) and the first client render agree.
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}
function setStoredReminder(on: boolean) {
  if (on) localStorage.setItem(STORAGE_KEY, 'on')
  else localStorage.removeItem(STORAGE_KEY)
  listeners.forEach(l => l())
}
const noSubscribe = () => () => {}

/**
 * Countdown to the next Angelus (6:00, 12:00 and 18:00 in the visitor's own time),
 * with an opt-in browser notification while the page is open. Times are worked out
 * after mount so the server-rendered HTML never depends on the server's clock.
 */
export default function AngelusCountdown({ prayer }: Props) {
  const [now, setNow] = useState<Date | null>(null)
  const supported = useSyncExternalStore(noSubscribe, () => 'Notification' in window, () => false)
  const [asked, setAsked] = useState<NotificationPermission | null>(null)
  const permission: Permission = asked ?? (supported ? Notification.permission : 'unsupported')
  const stored = useSyncExternalStore(subscribe, () => localStorage.getItem(STORAGE_KEY) === 'on', () => false)
  const reminders = stored && permission === 'granted'

  useEffect(() => {
    const tick = () => setNow(new Date())
    tick()
    const id = setInterval(tick, 30_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!reminders) return
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      const { msUntil } = nextAngelus(new Date())
      timer = setTimeout(() => {
        new Notification(prayer.title, { body: prayer.text.split('\n')[0], tag: 'angelus' })
        schedule()
      }, msUntil)
    }
    schedule()
    return () => clearTimeout(timer)
  }, [reminders, prayer])

  async function toggle() {
    if (reminders) {
      setStoredReminder(false)
      return
    }
    const result = await Notification.requestPermission()
    setAsked(result)
    if (result === 'granted') setStoredReminder(true)
  }

  const next = now ? nextAngelus(now) : null

  return (
    <section className="card p-4" aria-labelledby="angelus">
      <h2 id="angelus" className="text-xl font-semibold">{prayer.title}</h2>
      <p className="mt-2 text-sm text-neutral-300" aria-live="polite">
        {next ? (
          <>Next at <span className="font-medium">{next.label}</span> — in {formatWait(next.msUntil)}</>
        ) : (
          'Prayed at 6:00, 12:00 and 18:00.'
        )}
      </p>
      {permission !== 'unsupported' && (
        permission === 'denied' ? (
          <p className="mt-2 text-xs text-neutral-400">Notifications are blocked for this site in your browser.</p>
        ) : (
          <button type="button" onClick={toggle} className="mt-2 rounded border border-neutral-700 px-2 py-1 text-sm hover:bg-neutral-800">
            {reminders ? 'Stop reminders' : 'Remind me'}
          </button>
        )
      )}
      {reminders && <p className="mt-1 text-xs text-neutral-400">You’ll be reminded while this page is open.</p>}
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-emerald-400">Show the prayer</summary>
        <p className="mt-2 whitespace-pre-line text-neutral-300">{prayer.text}</p>
      </details>
    </section>
  )
}
