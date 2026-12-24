'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore } from 'react'
import QuizQuestion, { checkAnswer } from '@/components/QuizQuestion'
import QuizRecap from '@/components/QuizRecap'
import SavedToStats from '@/components/SavedToStats'
import { useSaveQuiz, type SaveQuiz } from '@/lib/accounts/saveQuiz'
import { ATTEMPT_KEY, attemptFor, parseAttempt, score, type Attempt } from '@/lib/quiz/attempt'
import type { PublicQuestion } from '@/lib/quiz/meta'
import { longDate, percent, performance, scorePath } from '@/lib/quiz/share'
import { createStoredValue } from '@/lib/storedValue'
import { copyText } from '@/lib/clipboard'
import { toISODate, todayInZone } from '@/lib/utils/date'

const attemptStore = createStoredValue<Attempt | null>(ATTEMPT_KEY, null, {
  parse: (raw) => parseAttempt(JSON.parse(raw)),
  stringify: (v) => JSON.stringify(v),
})

const noop = () => () => {}
const useHydrated = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  )

/**
 * Loads the new day's quiz when the visitor comes back to a page left open since an earlier
 * day, so that everyone answers the same questions. Never while they are looking at it.
 */
function useTodaysQuiz(date: string, timeZone: string) {
  const router = useRouter()
  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      if (toISODate(todayInZone(timeZone)) !== date) router.refresh()
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    return () => {
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
    }
  }, [date, timeZone, router])
}

/**
 * Today's five questions (Unit 24). The attempt is saved after every answer, so a refresh
 * resumes it, an answered question stays answered, and the finished result stays for the day.
 */
/**
 * `shareUrl` is the site's origin; the shared link is its score page (`scorePath`). `timeZone`
 * is the site's, which decides the day. The page keys this by date, so a new day starts afresh.
 */
export default function DailyQuiz({
  date,
  timeZone,
  questions,
  shareUrl,
}: {
  date: string
  timeZone: string
  questions: PublicQuestion[]
  shareUrl: string
}) {
  useTodaysQuiz(date, timeZone)
  const hydrated = useHydrated()
  const stored = attemptStore.useValue()
  const ids = questions.map((q) => q.id)
  const attempt = attemptFor(stored, date, ids) ?? { date, ids, answers: [] }
  // The question on screen: the one just answered (until Next), else the first unanswered.
  const [step, setStep] = useState<number | null>(null)
  const [moved, setMoved] = useState(false)
  // Also when someone finishes it first and signs in later the same day.
  const finished = attempt.answers.length === attempt.ids.length
  const saved = useSaveQuiz(`daily:${date}`, finished ? attempt.answers : null, date)

  if (!hydrated) {
    return <div className="card min-h-[28rem] p-4 md:p-6" aria-busy="true" />
  }

  const shown = step ?? attempt.answers.length
  if (shown >= questions.length || shown >= attempt.ids.length) {
    return <QuizResult attempt={attempt} shareUrl={shareUrl} saved={saved} />
  }
  const q = questions[shown]
  const result = attempt.answers[shown] ?? null

  async function answer(choice: number) {
    const marked = await checkAnswer(q.id, choice)
    const answers = [
      ...attempt.answers,
      { ...marked, id: q.id, choice, question: q.question, options: q.options },
    ]
    attemptStore.write({ date, ids, answers })
    setStep(shown)
  }

  return (
    <div className="card p-5 sm:p-6 md:p-6">
      <QuizQuestion
        key={q.id}
        question={q}
        index={shown}
        total={questions.length}
        result={result}
        onAnswer={answer}
        onNext={() => {
          setStep(null)
          setMoved(true)
        }}
        nextLabel={shown === questions.length - 1 ? 'See my score' : 'Next question'}
        focusOnMount={moved}
      />
    </div>
  )
}

function QuizResult({
  attempt,
  shareUrl,
  saved,
}: {
  attempt: Attempt
  shareUrl: string
  saved: SaveQuiz
}) {
  const total = attempt.answers.length
  const got = score(attempt.answers)
  return (
    <div className="quiz-fade space-y-4">
      <section className="card overflow-hidden text-center" aria-labelledby="quiz-result">
        <div className="bg-night px-4 py-4 text-night-fg">
          <p className="flex items-center justify-center gap-2 font-serif text-lg font-semibold">
            <Image
              src="/icons/icon.svg"
              alt=""
              width={28}
              height={28}
              unoptimized
              className="rounded-md"
            />
            Catholic Daily Hub
          </p>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-night-gold">
            Daily Quiz · {longDate(attempt.date)}
          </p>
        </div>
        <div className="space-y-2 px-4 py-6">
          <h2 id="quiz-result" className="sr-only">
            Your score
          </h2>
          <p className="font-serif text-7xl font-semibold">
            {got}/{total}
          </p>
          <p className="text-2xl tracking-widest" aria-hidden="true">
            {attempt.answers.map((a) => (a.correct ? '✅' : '❌')).join('')}
          </p>
          <p className="text-xl text-soft">{percent(got, total)}%</p>
          <p className="mx-auto max-w-prose text-lg">{performance(got, total)}</p>
          <ShareButtons url={`${shareUrl}${scorePath(attempt.date, attempt.answers)}`} />
          <SavedToStats saved={saved} />
        </div>
      </section>

      <section className="card p-5 sm:p-6 md:p-6" aria-labelledby="quiz-recap">
        <h2 id="quiz-recap" className="text-2xl font-semibold">
          Your answers
        </h2>
        <QuizRecap answers={attempt.answers} />
        <p className="mt-4 text-sm text-soft">
          Come back tomorrow for a new quiz, or{' '}
          <Link href="/learn" className="text-link underline hover:no-underline">
            practice with as many questions as you like in Learn
          </Link>
          .
        </p>
      </section>
    </div>
  )
}

const useCanShare = () =>
  useSyncExternalStore(
    noop,
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    () => false,
  )

/** Shares only the link: the score page's preview card shows the score, so no text goes with it. */
function ShareButtons({ url }: { url: string }) {
  const canShare = useCanShare()
  const [status, setStatus] = useState('')
  const [manual, setManual] = useState(false)

  async function copy() {
    if (await copyText(url)) {
      setStatus('Link copied! Paste it into a message.')
      setManual(false)
    } else {
      setStatus('Your browser blocked copying. Select the link below and copy it.')
      setManual(true)
    }
  }

  async function share() {
    try {
      await navigator.share({ url })
      setStatus('')
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      await copy()
    }
  }

  const button = 'rounded-xl px-5 py-3 font-semibold'
  return (
    <div className="pt-3">
      <div className="flex flex-wrap justify-center gap-3">
        {canShare ? (
          <button
            type="button"
            onClick={share}
            className={`${button} bg-accent text-accent-ink hover:opacity-90`}
          >
            Share my score
          </button>
        ) : null}
        <button
          type="button"
          onClick={copy}
          className={`${button} ${canShare ? 'border-2 border-line hover:bg-inset' : 'bg-accent text-accent-ink hover:opacity-90'}`}
        >
          Copy link
        </button>
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm text-soft">
        {status}
      </p>
      {manual ? (
        <textarea
          readOnly
          value={url}
          aria-label="Your result’s link, to copy"
          rows={2}
          className="mt-2 w-full rounded-xl border border-line bg-inset p-3 text-left text-sm"
          onFocus={(e) => e.currentTarget.select()}
        />
      ) : null}
    </div>
  )
}
