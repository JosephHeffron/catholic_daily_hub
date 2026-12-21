'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  createStoredValue,
  useNotificationPermission,
  useScheduledNotification,
} from '@/lib/reminders/notify'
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

// The reminder setting lives in localStorage as the plain string "on" (kept as before).
const reminderSetting = createStoredValue<boolean>(STORAGE_KEY, false, {
  parse: (raw) => raw === 'on',
  stringify: () => 'on',
})

/**
 * Countdown to the next Angelus (6:00, 12:00 and 18:00 in the visitor's own time),
 * with an opt-in browser notification while the page is open. Times are worked out
 * after mount so the server-rendered HTML never depends on the server's clock.
 */
export default function AngelusCountdown({ prayer }: Props) {
  const [now, setNow] = useState<Date | null>(null)
  const { permission, request } = useNotificationPermission()
  const stored = reminderSetting.useValue()
  const reminders = stored && permission === 'granted'

  useEffect(() => {
    const tick = () => setNow(new Date())
    tick()
    const id = setInterval(tick, 30_000)
    return () => clearInterval(id)
  }, [])

  const nextReminder = useCallback(
    (from: Date) => {
      const { next } = nextAngelus(new Date(from.getTime() + 1000))
      return {
        at: next,
        title: prayer.title,
        body: prayer.text.split('\n')[0],
        tag: `angelus-${next.getTime()}`,
      }
    },
    [prayer],
  )
  useScheduledNotification(reminders, nextReminder)

  async function toggle() {
    if (reminders) {
      reminderSetting.write(null)
      return
    }
    if ((await request()) === 'granted') reminderSetting.write(true)
  }

  const next = now ? nextAngelus(now) : null

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="angelus">
      <h2 id="angelus" className="text-2xl font-semibold">
        {prayer.title}
      </h2>
      <p className="mt-2 text-sm text-soft" aria-live="polite">
        {next ? (
          <>
            Next at <span className="font-medium">{next.label}</span> — in{' '}
            {formatWait(next.msUntil)}
          </>
        ) : (
          'Prayed at 6:00, 12:00 and 18:00.'
        )}
      </p>
      {permission !== 'unsupported' &&
        (permission === 'denied' ? (
          <p className="mt-2 text-xs text-muted">
            Notifications are blocked for this site in your browser.
          </p>
        ) : (
          <button
            type="button"
            onClick={toggle}
            className="mt-2 rounded border border-line px-2 py-1 text-sm hover:bg-inset"
          >
            {reminders ? 'Stop reminders' : 'Remind me'}
          </button>
        ))}
      {reminders && (
        <p className="mt-1 text-xs text-muted">You’ll be reminded while this page is open.</p>
      )}
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-link">Show the prayer</summary>
        <p className="prayer mt-2 whitespace-pre-line text-soft">{prayer.text}</p>
      </details>
    </section>
  )
}
