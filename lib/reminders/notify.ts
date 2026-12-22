'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

// Browser notifications shared by the Angelus card and the reminders card. They only
// arrive while the site (or the installed app) is open: there is no push server.

export type Permission = NotificationPermission | 'unsupported'

const noSubscribe = () => () => {}

/** Notification permission, read after mount so the server and first client render agree. */
export function useNotificationPermission(): {
  permission: Permission
  request: () => Promise<Permission>
} {
  const supported = useSyncExternalStore(
    noSubscribe,
    () => 'Notification' in window,
    () => false,
  )
  const [asked, setAsked] = useState<NotificationPermission | null>(null)
  const permission: Permission = asked ?? (supported ? Notification.permission : 'unsupported')
  async function request(): Promise<Permission> {
    if (!supported) return 'unsupported'
    if (Notification.permission === 'granted') return 'granted'
    const result = await Notification.requestPermission()
    setAsked(result)
    return result
  }
  return { permission, request }
}

export { createStoredValue } from '@/lib/storedValue'

export type ScheduledNotification = { at: Date; title: string; body: string; tag: string }

/** Longest single wait. Keeps far-off reminders under setTimeout's limit and survives throttled tabs. */
export const RECHECK_MS = 15 * 60_000

/**
 * While `enabled`, shows `next(now)` as a notification when its time comes, then moves on
 * to the following one. `next` must return a reminder strictly after `now`; keep it stable
 * (useCallback) so the schedule isn't restarted on every render.
 */
export function useScheduledNotification(
  enabled: boolean,
  next: (now: Date) => ScheduledNotification | null,
) {
  useEffect(() => {
    if (!enabled) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let pending = next(new Date())
    let fired: string | null = null
    const wake = () => {
      const now = new Date()
      if (pending && now >= pending.at) {
        if (pending.tag !== fired) {
          fired = pending.tag
          try {
            new Notification(pending.title, { body: pending.body, tag: pending.tag })
          } catch {}
        }
        pending = next(now)
      }
      if (!pending) return
      timer = setTimeout(
        wake,
        Math.min(Math.max(pending.at.getTime() - now.getTime(), 0), RECHECK_MS),
      )
    }
    wake()
    return () => clearTimeout(timer)
  }, [enabled, next])
}
