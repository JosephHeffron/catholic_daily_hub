import type { ParishDetails } from '@/lib/parishes/types'

/** "17:30" → "5:30 PM" */
export function formatTime(t: string): string {
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`
}

/** Distance with one decimal place every time: 2 → "2.0 mi", 1.94 → "1.9 mi". */
export function formatMiles(miles: number): string {
  return `${miles.toFixed(1)} mi`
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export const STATUS_TEXT: Record<Exclude<ParishDetails['status'], 'ok'>, string> = {
  'no-website':
    'OpenStreetMap lists no website for this church, so we could not look up its times.',
  unreachable:
    "We couldn't read this parish's website just now (it may be down, or it asks automated readers not to). Please check it directly.",
  unreadable:
    "We read this parish's website but couldn't find a weekly schedule. Please check the website or bulletin.",
  disabled:
    "We couldn't pick out a weekly schedule from this parish's website. Please check the website or bulletin.",
  busy: 'Many parishes are being looked up right now. Please try again in a few minutes.',
}
