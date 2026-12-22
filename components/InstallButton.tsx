'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

type InstallPrompt = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const noop = () => () => {}
const useStandalone = () =>
  useSyncExternalStore(
    noop,
    () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    () => false,
  )

/**
 * Chrome and Edge on Android (and desktop) offer their own install prompt; this shows a button
 * for it when the browser makes it available. Safari has none: the page's steps cover it.
 */
export default function InstallButton() {
  const standalone = useStandalone()
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setPrompt(e as InstallPrompt)
    }
    const onInstalled = () => setDone(true)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (standalone || done) {
    return (
      <p role="status" className="rounded-xl border border-line bg-inset p-3 text-sm">
        Catholic Daily Hub is installed on this device. Open it from your home screen.
      </p>
    )
  }
  if (!prompt) return null
  return (
    <button
      type="button"
      onClick={async () => {
        await prompt.prompt()
        const { outcome } = await prompt.userChoice
        setPrompt(null)
        if (outcome === 'accepted') setDone(true)
      }}
      className="rounded-full bg-accent px-6 py-3 font-semibold text-accent-ink hover:opacity-90"
    >
      Install the app
    </button>
  )
}
