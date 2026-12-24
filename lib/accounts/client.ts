'use client'

import { useSyncExternalStore } from 'react'
import { createStoredValue } from '@/lib/storedValue'
import type { Me } from './rules'

// The browser's side of accounts. Pages stay static: only someone who has signed in here (the
// localStorage flag) or who opens /account or /owner ever asks the server who they are.

type Flag = { name: string; owner: boolean }

/** Who signed in on this browser, for the header. Only a label: the server decides everything. */
export const accountFlag = createStoredValue<Flag | null>('account', null, {
  parse: (raw) => {
    const v = JSON.parse(raw) as Partial<Flag> | null
    return v && typeof v.name === 'string' ? { name: v.name, owner: v.owner === true } : null
  },
  stringify: (v) => JSON.stringify(v),
})

type State = { status: 'idle' | 'loading' | 'ready' | 'error'; me: Me | null; error?: string }
const IDLE: State = { status: 'idle', me: null }
let state = IDLE
const listeners = new Set<() => void>()

function set(next: State) {
  state = next
  if (next.status === 'ready')
    accountFlag.write(next.me && { name: next.me.username, owner: next.me.owner })
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** The signed-in account as this page knows it. Call `loadAccount` to ask the server. */
export const useAccount = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => IDLE,
  )

export const setAccount = (me: Me | null) => set({ status: 'ready', me })

export type Answer<T> =
  | { ok: true; data: T }
  /** `status` is 0 when the site couldn't be reached. */
  | { ok: false; status: number; error: string; field?: string }

/** Calls one of our routes. Never throws: a failure comes back as words to show. */
export async function send<T>(path: string, method = 'GET', body?: unknown): Promise<Answer<T>> {
  try {
    const res = await fetch(path, {
      method,
      cache: 'no-store',
      ...(body === undefined
        ? {}
        : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    })
    const data = (await res.json()) as T & { error?: string; field?: string }
    if (res.ok) return { ok: true, data }
    return {
      ok: false,
      status: res.status,
      error: data.error ?? 'Something went wrong. Please try again.',
      field: data.field,
    }
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Couldn’t reach the site. Check your connection and try again.',
    }
  }
}

/** Asks the server who is signed in, once per page load. */
export async function loadAccount({ again = false } = {}): Promise<void> {
  if (!again && state.status !== 'idle') return
  set({ ...state, status: 'loading' })
  const got = await send<{ account: Me | null }>('/api/account')
  if (got.ok) setAccount(got.data.account)
  else set({ status: 'error', me: null, error: got.error })
}
