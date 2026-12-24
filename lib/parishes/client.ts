'use client'

import { useEffect, useState } from 'react'
import { applyConfirmed } from '@/lib/parishes/confirmed'
import type { Parish, ParishDetails } from '@/lib/parishes/types'
import type { HolyDay } from '@/lib/utils/holyDays'

// Shared by the parish finder (/parishes) and the My Parish card on Today.

const STORAGE_KEY = 'myParish'

export type DetailsResponse = ParishDetails & { holyDays: HolyDay[] }

// "My parish" lives only in this browser's localStorage. Read it as an external store so
// the server render (no storage) and the first client render agree.
const listeners = new Set<() => void>()
export function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}
export function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}
export function setStored(parish: Parish | null) {
  try {
    if (parish) {
      const saved: Parish = { ...parish }
      delete saved.distanceMiles
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    } else localStorage.removeItem(STORAGE_KEY)
  } catch {}
  listeners.forEach((l) => l())
}
export function parseStored(raw: string | null): Parish | null {
  if (!raw) return null
  try {
    const p = JSON.parse(raw) as Parish
    return typeof p?.id === 'string' && typeof p?.name === 'string' ? applyConfirmed(p) : null
  } catch {
    return null
  }
}

const detailsCache = new Map<string, Promise<DetailsResponse | { error: string }>>()

export function loadDetails(id: string): Promise<DetailsResponse | { error: string }> {
  let p = detailsCache.get(id)
  if (!p) {
    p = fetch(`/api/parishes/${encodeURIComponent(id)}`)
      .then((r) => r.json() as Promise<DetailsResponse | { error: string }>)
      .catch(() => ({ error: 'Could not load this parish. Check your connection and try again.' }))
    detailsCache.set(id, p)
    // Let a failed or not-yet-ready answer be fetched again next time.
    void p.then((d) => {
      if ('error' in d || d.status !== 'ok') detailsCache.delete(id)
    })
  }
  return p
}

export function useDetails(id: string) {
  const [state, setState] = useState<{
    id: string
    data: DetailsResponse | { error: string }
  } | null>(null)
  useEffect(() => {
    let live = true
    void loadDetails(id).then((data) => {
      if (live) setState({ id, data })
    })
    return () => {
      live = false
    }
  }, [id])
  return state?.id === id ? state.data : null
}
