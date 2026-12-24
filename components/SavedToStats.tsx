'use client'

import Link from 'next/link'
import type { SaveQuiz } from '@/lib/accounts/saveQuiz'

const link = 'text-link underline hover:no-underline'

/** Under a quiz's score: whether it was counted in the member's stats, or how to start them. */
export default function SavedToStats({ saved }: { saved: SaveQuiz }) {
  return (
    <p role="status" className="pt-2 text-sm text-soft">
      {saved.state === 'signed-out' ? (
        <>
          <Link href="/account" className={link}>
            Sign in or create a free account
          </Link>{' '}
          to see which subjects you know best.
        </>
      ) : saved.state === 'saving' ? (
        'Adding this to your stats…'
      ) : saved.state === 'saved' ? (
        <>
          Added to your stats.{' '}
          <Link href="/account#quiz-stats" className={link}>
            See how you’re doing
          </Link>
        </>
      ) : saved.state === 'other' ? (
        'This quiz is already in another account’s stats.'
      ) : (
        <>
          This wasn’t added to your stats. {saved.error}{' '}
          <button type="button" className={link} onClick={saved.retry}>
            Add it again
          </button>
        </>
      )}
    </p>
  )
}
