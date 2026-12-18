'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState, useSyncExternalStore } from 'react'
import QuizQuestion, { checkAnswer } from '@/components/QuizQuestion'
import { ATTEMPT_KEY, attemptFor, parseAttempt, score, type Attempt } from '@/lib/quiz/attempt'
import type { PublicQuestion } from '@/lib/quiz/meta'
import { longDate, percent, performance, shareMessage, shareText } from '@/lib/quiz/share'
import { createStoredValue } from '@/lib/storedValue'

const attemptStore = createStoredValue<Attempt | null>(ATTEMPT_KEY, null, {
  parse: raw => parseAttempt(JSON.parse(raw)),
  stringify: v => JSON.stringify(v),
})

const noop = () => () => {}
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false)

/**
 * Today's five questions (Unit 24). The attempt is saved after every answer, so a refresh
 * resumes it, an answered question stays answered, and the finished result stays for the day.
 */
export default function DailyQuiz({ date, questions, shareUrl }: { date: string; questions: PublicQuestion[]; shareUrl: string }) {
  const hydrated = useHydrated()
  const stored = attemptStore.useValue()
  const ids = questions.map(q => q.id)
  const attempt = attemptFor(stored, date, ids) ?? { date, ids, answers: [] }
  // The question on screen: the one just answered (until Next), else the first unanswered.
  const [step, setStep] = useState<number | null>(null)
  const [moved, setMoved] = useState(false)

  if (!hydrated) {
    return <div className="card min-h-[28rem] p-4 md:p-6" aria-busy="true" />
  }

  const shown = step ?? attempt.answers.length
  if (shown >= questions.length || shown >= attempt.ids.length) {
    return <QuizResult attempt={attempt} shareUrl={shareUrl} />
  }
  const q = questions[shown]
  const result = attempt.answers[shown] ?? null

  async function answer(choice: number) {
    const marked = await checkAnswer(q.id, choice)
    const answers = [...attempt.answers, { ...marked, id: q.id, choice, question: q.question, options: q.options }]
    attemptStore.write({ date, ids, answers })
    setStep(shown)
  }

  return (
    <div className="card p-4 md:p-6">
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

function QuizResult({ attempt, shareUrl }: { attempt: Attempt; shareUrl: string }) {
  const total = attempt.answers.length
  const got = score(attempt.answers)
  return (
    <div className="quiz-fade space-y-4">
      <section className="card overflow-hidden text-center" aria-labelledby="quiz-result">
        <div className="bg-lit px-4 py-3 text-lit-ink">
          <p className="flex items-center justify-center gap-2 font-serif text-lg font-semibold">
            <Image src="/icons/icon.svg" alt="" width={28} height={28} unoptimized className="rounded-md" />
            Catholic Daily Hub
          </p>
          <p className="text-sm">Daily Quiz · {longDate(attempt.date)}</p>
        </div>
        <div className="space-y-2 px-4 py-6">
          <h2 id="quiz-result" className="sr-only">
            Your score
          </h2>
          <p className="font-serif text-6xl font-semibold">
            {got}/{total}
          </p>
          <p className="text-2xl tracking-widest" aria-hidden="true">
            {attempt.answers.map(a => (a.correct ? '✅' : '❌')).join('')}
          </p>
          <p className="text-xl text-soft">{percent(got, total)}%</p>
          <p className="mx-auto max-w-prose text-lg">{performance(got, total)}</p>
          <ShareButtons score={got} total={total} date={attempt.date} url={shareUrl} />
        </div>
      </section>

      <section className="card p-4 md:p-6" aria-labelledby="quiz-recap">
        <h2 id="quiz-recap" className="text-lg font-semibold">
          Your answers
        </h2>
        <ol className="mt-3 space-y-4">
          {attempt.answers.map((a, i) => (
            <li key={a.id} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
              <p className="font-medium">
                <span aria-hidden="true">{a.correct ? '✅' : '❌'} </span>
                <span className="sr-only">{a.correct ? 'Correct: ' : 'Not correct: '}</span>
                {i + 1}. {a.question}
              </p>
              <p className="mt-1 text-sm">
                Answer: <strong>{a.options[a.answer]}</strong>
                {a.correct ? null : <span className="text-soft"> (you chose {a.options[a.choice]})</span>}
              </p>
              <p className="mt-1 text-sm text-soft">{a.explanation}</p>
              {a.link ? (
                <p className="mt-1 text-sm">
                  <Link href={a.link} className="text-link underline hover:no-underline">
                    Learn more: {a.source}
                  </Link>
                </p>
              ) : null}
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-soft">
          Come back tomorrow for a new quiz. Want more now?{' '}
          <Link href="/learn" className="text-link underline hover:no-underline">
            Practise in Learn
          </Link>
          .
        </p>
      </section>
    </div>
  )
}

const useCanShare = () =>
  useSyncExternalStore(noop, () => typeof navigator !== 'undefined' && typeof navigator.share === 'function', () => false)

/** Copies text, with the old execCommand way for browsers without the Clipboard API. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      return ok
    } catch {
      return false
    }
  }
}

function ShareButtons({ score, total, date, url }: { score: number; total: number; date: string; url: string }) {
  const canShare = useCanShare()
  const [status, setStatus] = useState('')
  const [manual, setManual] = useState(false)
  const message = shareMessage(score, total, date, url)

  async function copy() {
    if (await copyText(message)) {
      setStatus('Copied! Paste it into a message.')
      setManual(false)
    } else {
      setStatus('Your browser blocked copying. Select the text below and copy it.')
      setManual(true)
    }
  }

  async function share() {
    try {
      await navigator.share({ title: 'Catholic Daily Hub Quiz', text: shareText(score, total, date), url })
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
          <button type="button" onClick={share} className={`${button} bg-lit text-lit-ink hover:opacity-90`}>
            Share my score
          </button>
        ) : null}
        <button
          type="button"
          onClick={copy}
          className={`${button} ${canShare ? 'border-2 border-line hover:bg-inset' : 'bg-lit text-lit-ink hover:opacity-90'}`}
        >
          Copy results
        </button>
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm text-soft">
        {status}
      </p>
      {manual ? (
        <textarea
          readOnly
          value={message}
          aria-label="Your result, to copy"
          rows={7}
          className="mt-2 w-full rounded-xl border border-line bg-inset p-3 text-left text-sm"
          onFocus={e => e.currentTarget.select()}
        />
      ) : null}
    </div>
  )
}
