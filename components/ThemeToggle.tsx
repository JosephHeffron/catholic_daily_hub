'use client'

import { useEffect, useSyncExternalStore } from 'react'
import {
  applyChoice,
  nextChoice,
  parseChoice,
  savedChoice,
  THEME_KEY,
} from '@/lib/layout/themeChoice'
import type { ThemeChoice } from '@/lib/layout/themeChoice'
import { createStoredValue } from '@/lib/storedValue'

const store = createStoredValue<ThemeChoice | null>(THEME_KEY, null, {
  parse: parseChoice,
  stringify: String,
})

const device = () => window.matchMedia('(prefers-color-scheme: dark)')
function onDeviceChange(listener: () => void) {
  const query = device()
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

/**
 * Switches between light and dark: a moon while the site is light, a sun while it is dark (picked
 * in CSS, so the right one shows from the first paint). Saved in this browser only.
 */
export default function ThemeToggle() {
  const choice = store.useValue()
  const deviceTheme = useSyncExternalStore<ThemeChoice>(
    onDeviceChange,
    () => (device().matches ? 'dark' : 'light'),
    () => 'light',
  )
  const shown = choice ?? deviceTheme

  // The layout's inline script set it before paint; this follows the button and other tabs. It
  // reads the choice again, since `choice` is still null in the first render after a page load.
  useEffect(() => applyChoice(savedChoice()), [choice])

  return (
    <button
      type="button"
      aria-label="Dark mode"
      aria-pressed={shown === 'dark'}
      title="Dark mode"
      onClick={() => store.write(nextChoice(shown, deviceTheme))}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg hover:bg-inset lg:h-10 lg:w-10"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5 dark:hidden">
        <path
          d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 20 20" className="hidden h-5 w-5 dark:block">
        <circle cx="10" cy="10" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M10 2v1.8M10 16.2V18M2 10h1.8M16.2 10H18M4.3 4.3l1.3 1.3M14.4 14.4l1.3 1.3M4.3 15.7l1.3-1.3M14.4 5.6l1.3-1.3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </button>
  )
}
