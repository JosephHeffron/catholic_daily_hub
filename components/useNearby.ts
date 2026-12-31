import { useState } from 'react'
import { diocesesNear, fetchDiocese } from '@/lib/parishes/timesLists'
import type { Diocese, DioceseSlug, TimesChurch } from '@/lib/parishes/timesTable'

/** How far “Near me” can look. */
export const MILES = [5, 10, 25] as const

export type Nearby = {
  near: { lat: number; lon: number } | null
  /** The nearby dioceses' churches, less those in `have`. */
  churches: TimesChurch[]
  /** No diocese in the tables is within reach. */
  uncovered: boolean
  /** Dioceses close by whose list didn't arrive. */
  missed: string[]
  /** What is being waited for, or why there is no location; else ''. */
  message: string
  /** Asks for the location; `onFound` runs once there is one. */
  locate: (onFound?: () => void) => void
  clear: () => void
}

const NONE = { near: null, churches: [], uncovered: false, missed: [], message: '' }

/**
 * “Near me” across state lines: the browser works out which dioceses are close and asks only for
 * their lists. The location itself never leaves the browser.
 */
export function useNearby(have: readonly DioceseSlug[]): Nearby {
  const [found, setFound] = useState<Omit<Nearby, 'locate' | 'clear'>>(NONE)

  async function lookAround(near: { lat: number; lon: number }) {
    const close = diocesesNear(near, Math.max(...MILES))
    const wanted = close.filter((d) => !have.includes(d.slug))
    const uncovered = close.length === 0
    setFound({
      ...NONE,
      near,
      uncovered,
      message: wanted.length ? 'Looking at churches near you…' : '',
    })
    if (!wanted.length) return
    const lists = await Promise.all(wanted.map((d) => fetchDiocese(d.slug).catch((): Diocese => d)))
    const churches = lists.flatMap((l) => (Array.isArray(l) ? l : []))
    const missed = lists.flatMap((l) => (Array.isArray(l) ? [] : [(l as Diocese).name]))
    setFound((now) => (now.near === near ? { ...now, churches, missed, message: '' } : now))
  }

  function locate(onFound?: () => void) {
    if (!('geolocation' in navigator)) {
      setFound({ ...NONE, message: 'Your browser cannot share its location.' })
      return
    }
    setFound({ ...NONE, message: 'Asking your browser for your location…' })
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onFound?.()
        void lookAround({ lat: pos.coords.latitude, lon: pos.coords.longitude })
      },
      () =>
        setFound({ ...NONE, message: 'Location was not shared. Please choose a place instead.' }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 600_000 },
    )
  }

  return { ...found, locate, clear: () => setFound(NONE) }
}
