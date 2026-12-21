'use client'

import Link from 'next/link'
import { useSyncExternalStore } from 'react'
import { bookBySlug, chapterPath } from '@/lib/bible/books'
import { LAST_READ_KEY, parseLastRead } from '@/lib/bible/progress'

function subscribe(listener: () => void) {
  window.addEventListener('storage', listener)
  return () => window.removeEventListener('storage', listener)
}
function read(): string | null {
  try {
    return localStorage.getItem(LAST_READ_KEY)
  } catch {
    return null
  }
}

/** "Continue reading Lamentations 5", when this browser has opened a chapter before. */
export default function BibleContinue() {
  const last = parseLastRead(useSyncExternalStore(subscribe, read, () => null))
  const book = last && bookBySlug(last.book)
  if (!last || !book) return null
  return (
    <p className="rounded-lg border border-line bg-surface p-4">
      <Link
        href={chapterPath(book.slug, last.chapter)}
        className="text-link underline hover:no-underline"
      >
        Continue reading {book.name} {last.chapter}
      </Link>
    </p>
  )
}
