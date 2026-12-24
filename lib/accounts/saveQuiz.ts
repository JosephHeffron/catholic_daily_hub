'use client'

import { useEffect, useState } from 'react'
import { createStoredValue } from '@/lib/storedValue'
import { accountFlag, send } from './client'

// Unit 123: counts a finished quiz in the member's stats. Someone who isn't signed in on this
// browser sends nothing.

export type SaveQuiz = {
  /** `other`: this browser's Daily Quiz was already counted for someone else. */
  state: 'signed-out' | 'saving' | 'saved' | 'other' | 'failed'
  /** What went wrong, after `failed`. */
  error?: string
  retry: () => void
}
type Outcome = { state: 'signed-out' | 'saved' | 'failed'; error?: string }

/**
 * The last Daily Quiz counted, as `<username>:daily:<date>`, so that opening /quiz again doesn't
 * send it again, nor count it for the next person who signs in on a shared computer.
 */
const lastDaily = createStoredValue<string | null>('dailyQuizCounted', null)

/** One request per quiz, however often the page renders. */
const sent = new Map<string, Promise<Outcome>>()

async function post(answers: Choices, date?: string): Promise<Outcome> {
  const got = await send<{ ok: true }>('/api/account/stats', 'POST', {
    ...(date ? { date } : {}),
    answers: answers.map(({ id, choice }) => ({ id, choice })),
  })
  if (got.ok) return { state: 'saved' }
  if (got.status !== 401) return { state: 'failed', error: got.error }
  // Signed out elsewhere, or the sign-in ran out: the header shouldn't say otherwise.
  accountFlag.write(null)
  return { state: 'signed-out' }
}

type Choices = readonly { id: string; choice: number }[]

/**
 * `answers` is null until the quiz is finished. `key` tells this quiz from any other. `date` is
 * the day, for the Daily Quiz.
 */
export function useSaveQuiz(key: string, answers: Choices | null, date?: string): SaveQuiz {
  const name = accountFlag.useValue()?.name
  const counted = lastDaily.useValue()
  const [outcome, setOutcome] = useState<(Outcome & { id: string }) | null>(null)
  const [tries, setTries] = useState(0)
  const id = answers && name ? `${name}:${key}` : null
  const before = date !== undefined && id !== null && !!counted?.endsWith(`:${key}`)

  useEffect(() => {
    if (!id || !answers || before) return
    let shown = true
    const job = sent.get(id) ?? post(answers, date)
    sent.set(id, job)
    void job.then((o) => {
      if (o.state !== 'saved') sent.delete(id)
      else if (date !== undefined) lastDaily.write(id)
      if (shown) setOutcome({ ...o, id })
    })
    return () => {
      shown = false
    }
  }, [id, before, answers, date, tries])

  const retry = () => {
    setOutcome(null)
    setTries((n) => n + 1)
  }
  if (!id) return { state: 'signed-out', retry }
  if (before) return { state: counted === id ? 'saved' : 'other', retry }
  if (outcome?.id !== id) return { state: 'saving', retry }
  return { state: outcome.state, error: outcome.error, retry }
}
