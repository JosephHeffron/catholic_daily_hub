'use client'

import { useSyncExternalStore } from 'react'

type Codec<T> = { parse: (raw: string) => T; stringify: (value: T) => string }
const JSON_CODEC = {
  parse: (raw: string) => JSON.parse(raw),
  stringify: (v: unknown) => JSON.stringify(v),
}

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
    listeners.forEach((l) => l())
  }
  function useValue(): T {
    return useSyncExternalStore(subscribe, read, () => fallback)
  }
  return { useValue, read, write }
}
