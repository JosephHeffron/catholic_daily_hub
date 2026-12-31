'use client'

import { accountFlag } from '@/lib/accounts/client'
import type { Screen, Source } from './pages'

// The browser's side of the visit counter (app/api/count). It sends the page, and with the first
// one of a visit a rough source and screen size: no name, number or cookie tells visitors apart.

/** After this long without a new page, the next one starts another visit. */
const VISIT_ENDS_MS = 30 * 60_000
const LAST_PAGE = 'last-page'

/** Visitors who ask not to be counted aren't, nor is the owner looking at their own site. */
function maySend(): boolean {
  const { doNotTrack, globalPrivacyControl } = navigator as Navigator & {
    globalPrivacyControl?: boolean
  }
  return (
    doNotTrack !== '1' && !globalPrivacyControl && navigator.onLine && !accountFlag.read()?.owner
  )
}

function send(body: object) {
  // Counting must never get in anyone's way, so a failure is left alone.
  void fetch('/api/count', {
    method: 'POST',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => {})
}

/** Exported for tests. `referrer` is the page that linked here, or ''. */
export function sourceOf(referrer: string, ourHost: string): Source {
  let host = ''
  try {
    host = new URL(referrer).hostname
  } catch {}
  if (!host || host === ourHost) return 'direct'
  const is = (names: string) => new RegExp(`(^|\\.)(${names})(\\.|$)`).test(host)
  if (is('google')) return 'google'
  if (is('bing|duckduckgo|yahoo|ecosia|startpage|brave|yandex|baidu')) return 'search'
  if (is('facebook|instagram|threads|twitter|x|t|reddit|pinterest|youtube|linkedin|tiktok'))
    return 'social'
  return 'site'
}

/** Whether this page starts a visit. The time of the last one is forgotten with the tab. */
function startsVisit(): boolean {
  try {
    const last = Number(sessionStorage.getItem(LAST_PAGE))
    sessionStorage.setItem(LAST_PAGE, String(Date.now()))
    return Date.now() - last > VISIT_ENDS_MS
  } catch {
    // Without storage every page would look like a new visit, so none does.
    return false
  }
}

export function countPage(page: string) {
  if (!maySend()) return
  if (!startsVisit()) return send({ page })
  const installed = window.matchMedia('(display-mode: standalone)').matches
  const from = installed ? 'app' : sourceOf(document.referrer, window.location.hostname)
  const screen: Screen = window.matchMedia('(max-width: 767px)').matches ? 'phone' : 'large'
  send({ page, visit: { from, screen } })
}

/** Someone opened a church's times. `id` is ours, or OpenStreetMap's. */
export function countChurch(id: string) {
  if (maySend()) send({ church: id })
}
