'use client'

import { useEffect, useMemo, useState } from 'react'
import { applySentTimes, type SentTimes, type TimesChurch } from '@/lib/parishes/timesTable'

/**
 * The table's churches with the times members sent in and the owner approved
 * (app/api/parishes/times). `ready` once those have arrived, or can't be had: the table then shows
 * its own times.
 */
export function useSentTimes(churches: TimesChurch[]) {
  const [sent, setSent] = useState<SentTimes[] | null>(null)
  useEffect(() => {
    let shown = true
    fetch('/api/parishes/times')
      .then(async (res) => (res.ok ? ((await res.json()) as { churches: SentTimes[] }) : null))
      .catch(() => null)
      .then((got) => shown && setSent(got?.churches ?? []))
    return () => {
      shown = false
    }
  }, [])
  const all = useMemo(() => applySentTimes(churches, sent ?? []), [churches, sent])
  return { churches: all, ready: sent !== null }
}
