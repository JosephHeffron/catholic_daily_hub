'use client'

import { useEffect } from 'react'
import { LAST_READ_KEY } from '@/lib/bible/progress'

/** Remembers this chapter as the last one read, in this browser only. Renders nothing. */
export default function BibleProgress({ book, chapter }: { book: string; chapter: number }) {
  useEffect(() => {
    try {
      localStorage.setItem(LAST_READ_KEY, JSON.stringify({ book, chapter }))
    } catch {}
  }, [book, chapter])
  return null
}
