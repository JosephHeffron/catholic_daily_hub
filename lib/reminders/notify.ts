'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

// Browser notifications shared by the Angelus card and the reminders card. They only
// arrive while the site (or the installed app) is open: there is no push server.

export type Permission = NotificationPermission | 'unsupported'

const noSubscribe = () => () => {}

/** Notification permission, read after mount so the server and first client render agree. */
export function useNotificationPermission(): { permission: Permission; request: () => Promise<Permission> } {
  const supported = useSyncExternalStore(noSubscribe, () => 'Notification' in window, () => false)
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

type Codec<T> = { parse: (raw: string) => T; stringify: (value: T) => string }
const JSON_CODEC = { parse: (raw: string) => JSON.parse(raw), stringify: (v: unknown) => JSON.stringify(v) }

/**
 * A value in localStorage (JSON unless a codec is given), read as an external store so
 * the server render (snapshot `fallback`) and the first client render agree.
 */
export function createStoredValue<T>(key: string, fallback: T, codec: Codec<T> = JSON_CODEC) {
  const listeners = new Set<() => void>()
  let lastRaw: string | null | undefined
  let lastValue = fallback
  function read(): T {
    let raw: string | null = null
    try {
      raw = localStorage.getItem(key)
    } catch {}
    if (raw !== lastRaw) {
      lastRaw = raw
      try {
        lastValue = raw === null ? fallback : codec.parse(raw)
      } catch {
        lastValue = fallback
      }
    }
    return lastValue
  }
  function subscribe(listener: () => void) {
    listeners.add(listener)
    window.addEventListener('storage', listener)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', listener)
    }
  }
  function write(value: T | null) {
    try {
      if (value === null) localStorage.removeItem(key)
      else localStorage.setItem(key, codec.stringify(value))
    } catch {}
    listeners.forEach(l => l())
  }
  function useValue(): T {
    return useSyncExternalStore(subscribe, read, () => fallback)
  }
  return { useValue, write }
}

export type ScheduledNotification = { at: Date; title: string; body: string; tag: string }

/** Longest single wait. Keeps far-off reminders under setTimeout's limit and survives throttled tabs. */
export const RECHECK_MS = 15 * 60_000

/**
 * While `enabled`, shows `next(now)` as a notification when its time comes, then moves on
 * to the following one. `next` must return a reminder strictly after `now`; keep it stable
 * (useCallback) so the schedule isn't restarted on every render.
 */
export function useScheduledNotification(enabled: boolean, next: (now: Date) => ScheduledNotification | null) {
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
      timer = setTimeout(wake, Math.min(Math.max(pending.at.getTime() - now.getTime(), 0), RECHECK_MS))
    }
    wake()
    return () => clearTimeout(timer)
  }, [enabled, next])
}
