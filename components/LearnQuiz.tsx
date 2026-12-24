'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useSearchParams } from 'next/navigation'
import QuizQuestion, { checkAnswer } from '@/components/QuizQuestion'
import QuizRecap from '@/components/QuizRecap'
import SavedToStats from '@/components/SavedToStats'
import { useSaveQuiz, type SaveQuiz } from '@/lib/accounts/saveQuiz'
import type { Answered } from '@/lib/quiz/attempt'
import {
  CATEGORIES,
  CATEGORY_IDS,
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  LEARN_LENGTHS,
  categoryLabel,
  type CategoryId,
  type Difficulty,
  type LearnLength,
  type LearnSettings,
  type PublicQuestion,
  type QuizBook,
  isCategoryId,
  DEFAULT_SETTINGS,
  parseSettings,
} from '@/lib/quiz/meta'
import { percent, performance } from '@/lib/quiz/share'
import { createStoredValue } from '@/lib/storedValue'

const settingsStore = createStoredValue<LearnSettings>('learn:settings', DEFAULT_SETTINGS, {
  parse: (raw) => parseSettings(JSON.parse(raw)),
  stringify: (v) => JSON.stringify(v),
})

const DIFFICULTY_HINTS: Record<Difficulty, string> = {
  easy: 'Easy and easy-to-moderate questions',
  medium: 'Moderate questions',
  hard: 'Difficult and very difficult questions',
  mixed: 'All levels',
}

const noop = () => () => {}
const useHydrated = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  )

type Phase =
  | { kind: 'setup' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | {
      kind: 'playing'
      /** Tells one quiz from the next, so that each is counted once in a member's stats. */
      run: string
      questions: PublicQuestion[]
      answers: Answered[]
      step: number | null
      moved: boolean
    }

async function fetchQuestions(settings: LearnSettings): Promise<PublicQuestion[]> {
  const res = await fetch('/api/learn', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(settings),
  })
  if (!res.ok) throw new Error(`learn failed: ${res.status}`)
  const { questions } = (await res.json()) as { questions: PublicQuestion[] }
  if (!questions.length) throw new Error('no questions')
  return questions
}

/** "Genesis", or "Sirach (Ecclesiasticus)" where the Douay name differs. */
function bookLabel(b: QuizBook): string {
  return b.drName ? `${b.name} (${b.drName})` : b.name
}

/**
 * Unit 25: random quizzes from the Daily Quiz's bank, as many as you like. The settings are
 * remembered in localStorage; a quiz in progress is not.
 * Phase 6: or a quiz on one book of the Bible (`books` are those with enough questions).
 */
export default function LearnQuiz({ books }: { books: QuizBook[] }) {
  const hydrated = useHydrated()
  const settings = settingsStore.useValue()
  // /learn?book=genesis (the "Quiz on this book" link) preselects that book.
  const params = useSearchParams()
  const urlBook = params.get('book') ?? undefined
  // /learn?category=latin (a "Practice" link in a member's stats) preselects that category.
  const urlCategory = params.get('category') ?? undefined
  const [phase, setPhase] = useState<Phase>({ kind: 'setup' })
  const finished = phase.kind === 'playing' && phase.answers.length === phase.questions.length
  const saved = useSaveQuiz(
    phase.kind === 'playing' ? `learn:${phase.run}` : '',
    finished ? phase.answers : null,
  )

  if (!hydrated) return <div className="card min-h-[28rem] p-4 md:p-6" aria-busy="true" />

  async function start(next: LearnSettings) {
    settingsStore.write(next)
    setPhase({ kind: 'loading' })
    try {
      const questions = await fetchQuestions(next)
      const run = String(Date.now())
      setPhase({ kind: 'playing', run, questions, answers: [], step: null, moved: true })
    } catch {
      setPhase({ kind: 'error' })
    }
  }

  if (phase.kind === 'setup')
    return (
      <SetupForm
        initial={settings}
        urlBook={urlBook}
        urlCategory={isCategoryId(urlCategory) ? urlCategory : undefined}
        books={books}
        onStart={start}
      />
    )

  if (phase.kind === 'loading') {
    return (
      <div className="card p-5 sm:p-6 md:p-6" aria-busy="true">
        <p role="status">Choosing your questions…</p>
      </div>
    )
  }

  if (phase.kind === 'error') {
    return (
      <div className="card space-y-3 p-4 md:p-6">
        <p role="alert">Couldn’t load the questions. Check your connection and try again.</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => start(settings)}
            className="rounded-full bg-accent px-6 py-3 font-semibold text-accent-ink hover:opacity-90"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => setPhase({ kind: 'setup' })}
            className="rounded-full border border-line bg-surface px-6 py-3 font-semibold hover:bg-inset"
          >
            Change settings
          </button>
        </div>
      </div>
    )
  }

  const { questions, answers } = phase
  const shown = phase.step ?? answers.length
  if (shown >= questions.length) {
    return (
      <LearnSummary
        answers={answers}
        saved={saved}
        settings={settings}
        books={books}
        onAgain={() => start(settings)}
        onChange={() => setPhase({ kind: 'setup' })}
      />
    )
  }
  const q = questions[shown]

  async function answer(choice: number) {
    const marked = await checkAnswer(q.id, choice)
    setPhase((p) =>
      p.kind === 'playing'
        ? {
            ...p,
            answers: [
              ...p.answers,
              { ...marked, id: q.id, choice, question: q.question, options: q.options },
            ],
            step: shown,
          }
        : p,
    )
  }

  return (
    <div className="card space-y-4 p-4 md:p-6">
      {questions.length < settings.length ? (
        <p className="rounded-xl border border-line bg-inset p-3 text-sm">
          Only {questions.length} questions match your choices, so this quiz is shorter.{' '}
          {settings.book ? 'Choose Mixed for more.' : 'Add categories or choose Mixed for more.'}
        </p>
      ) : null}
      <QuizQuestion
        key={q.id}
        question={q}
        index={shown}
        total={questions.length}
        result={answers[shown] ?? null}
        onAnswer={answer}
        onNext={() =>
          setPhase((p) => (p.kind === 'playing' ? { ...p, step: null, moved: true } : p))
        }
        nextLabel={shown === questions.length - 1 ? 'See my score' : 'Next question'}
        focusOnMount={phase.moved}
      />
    </div>
  )
}

function SetupForm({
  initial,
  urlBook,
  urlCategory,
  books,
  onStart,
}: {
  initial: LearnSettings
  urlBook?: string
  urlCategory?: CategoryId
  books: QuizBook[]
  onStart: (s: LearnSettings) => void
}) {
  const [categories, setCategories] = useState<CategoryId[]>(
    urlCategory ? [urlCategory] : initial.categories,
  )
  const [length, setLength] = useState<LearnLength>(initial.length)
  const [difficulty, setDifficulty] = useState<Difficulty>(initial.difficulty)
  const [book, setBook] = useState<string | undefined>(() => {
    if (books.some((b) => b.slug === urlBook)) return urlBook
    if (urlCategory) return undefined
    return books.some((b) => b.slug === initial.book) ? initial.book : undefined
  })
  const [byBook, setByBook] = useState(book !== undefined)
  const none = byBook ? book === undefined : categories.length === 0

  function toggle(id: CategoryId) {
    setCategories((list) =>
      list.includes(id)
        ? list.filter((c) => c !== id)
        : CATEGORY_IDS.filter((c) => c === id || list.includes(c)),
    )
  }

  const choice =
    'flex cursor-pointer items-center gap-3 rounded-xl border-2 border-line px-4 py-3 hover:bg-inset has-[:checked]:border-accent'
  const small = 'rounded-lg border border-line px-3 py-1 text-sm hover:bg-inset'

  return (
    <form
      className="card space-y-6 p-4 md:p-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (!none) onStart({ categories, length, difficulty, ...(byBook && book ? { book } : {}) })
      }}
    >
      {books.length > 0 ? (
        <fieldset>
          <legend className="text-lg font-semibold">Questions from</legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className={choice}>
              <input
                type="radio"
                name="scope"
                className="h-5 w-5"
                checked={!byBook}
                onChange={() => setByBook(false)}
              />
              Categories
            </label>
            <label className={choice}>
              <input
                type="radio"
                name="scope"
                className="h-5 w-5"
                checked={byBook}
                onChange={() => {
                  setByBook(true)
                  setBook((b) => b ?? books[0].slug)
                }}
              />
              One book of the Bible
            </label>
          </div>
          {byBook ? (
            <div className="mt-3">
              <label htmlFor="learn-book" className="block font-medium">
                Book
              </label>
              <select
                id="learn-book"
                value={book ?? ''}
                onChange={(e) => setBook(e.target.value)}
                className="mt-1 w-full rounded-xl border-2 border-line bg-surface px-4 py-3 text-fg"
              >
                {books.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {bookLabel(b)} · {b.count} questions
                  </option>
                ))}
              </select>
              <p className="mt-1 text-sm text-soft">
                More books are added as their questions are written.
              </p>
            </div>
          ) : null}
        </fieldset>
      ) : null}

      <fieldset hidden={byBook}>
        <legend className="text-lg font-semibold">Categories</legend>
        <div className="mt-2 flex gap-2">
          <button type="button" className={small} onClick={() => setCategories([...CATEGORY_IDS])}>
            Select all
          </button>
          <button type="button" className={small} onClick={() => setCategories([])}>
            Clear
          </button>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {CATEGORIES.map((c) => (
            <label key={c.id} className={choice}>
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={categories.includes(c.id)}
                onChange={() => toggle(c.id)}
              />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-lg font-semibold">Number of questions</legend>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {LEARN_LENGTHS.map((n) => (
            <label key={n} className={`${choice} justify-center`}>
              <input
                type="radio"
                name="length"
                className="h-5 w-5"
                checked={length === n}
                onChange={() => setLength(n)}
              />
              {n}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-lg font-semibold">Difficulty</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {DIFFICULTIES.map((d) => (
            <label key={d} className={choice}>
              <input
                type="radio"
                name="difficulty"
                className="h-5 w-5"
                checked={difficulty === d}
                onChange={() => setDifficulty(d)}
              />
              <span>
                <span className="block font-medium">{DIFFICULTY_LABELS[d]}</span>
                <span className="block text-sm text-soft">{DIFFICULTY_HINTS[d]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {none ? (
          <p id="learn-hint" className="text-sm text-soft">
            {byBook ? 'Choose a book.' : 'Choose at least one category.'}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={none}
          aria-describedby={none ? 'learn-hint' : undefined}
          className="rounded-full bg-accent px-6 py-3 font-semibold text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Start quiz
        </button>
      </div>
    </form>
  )
}

function LearnSummary({
  answers,
  saved,
  settings,
  books,
  onAgain,
  onChange,
}: {
  answers: Answered[]
  saved: SaveQuiz
  settings: LearnSettings
  books: QuizBook[]
  onAgain: () => void
  onChange: () => void
}) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [])
  const total = answers.length
  const got = answers.filter((a) => a.correct).length
  const book = settings.book ? books.find((b) => b.slug === settings.book) : undefined
  const chosen = book
    ? bookLabel(book)
    : settings.categories.length === CATEGORY_IDS.length
      ? 'All categories'
      : settings.categories.map(categoryLabel).join(', ')

  return (
    <div className="quiz-fade space-y-4">
      <section className="card space-y-2 px-4 py-6 text-center" aria-labelledby="learn-result">
        <h2 id="learn-result" ref={headingRef} tabIndex={-1} className="eyebrow outline-none">
          Your score
        </h2>
        <p className="font-serif text-7xl font-semibold">
          {got}/{total}
        </p>
        <p className="text-2xl tracking-widest" aria-hidden="true">
          {answers.map((a) => (a.correct ? '✅' : '❌')).join('')}
        </p>
        <p className="text-xl text-soft">{percent(got, total)}%</p>
        <p className="mx-auto max-w-prose text-lg">{performance(got, total)}</p>
        <p className="text-sm text-soft">
          {chosen} · {DIFFICULTY_LABELS[settings.difficulty]}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-3">
          <button
            type="button"
            onClick={onAgain}
            className="rounded-full bg-accent px-6 py-3 font-semibold text-accent-ink hover:opacity-90"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={onChange}
            className="rounded-full border border-line bg-surface px-6 py-3 font-semibold hover:bg-inset"
          >
            Change settings
          </button>
        </div>
        <p className="text-sm text-soft">
          Try again asks new random questions with the same settings.
        </p>
        <SavedToStats saved={saved} />
      </section>

      <section className="card p-5 sm:p-6 md:p-6" aria-labelledby="learn-recap">
        <h2 id="learn-recap" className="text-2xl font-semibold">
          Your answers
        </h2>
        <QuizRecap answers={answers} />
      </section>
    </div>
  )
}
