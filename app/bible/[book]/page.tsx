import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BOOKS, bookBySlug, bookTitle, chapterPath } from '@/lib/bible/books'
import { quizBooks } from '@/lib/quiz/bank'

type Params = { book: string }

// Static pages, so they work offline once opened.
export const dynamicParams = false
export function generateStaticParams(): Params[] {
  return BOOKS.map(b => ({ book: b.slug }))
}

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const book = bookBySlug((await params).book)
  if (!book) notFound()
  return {
    title: `${bookTitle(book)} — Douay–Rheims Bible — Catholic Daily Hub`,
    description: `The ${book.chapters === 1 ? 'chapter' : `${book.chapters} chapters`} of ${book.name} in the Douay–Rheims Bible.`,
  }
}

export default async function BookPage({ params }: { params: Promise<Params> }) {
  const book = bookBySlug((await params).book)
  if (!book) notFound()
  const chapters = Array.from({ length: book.chapters }, (_, i) => i + 1)
  const quiz = quizBooks().find(b => b.slug === book.slug)
  return (
    <div className="space-y-4">
      <p className="text-sm">
        <Link href="/bible" className="text-link underline-offset-4 hover:underline">← All books</Link>
      </p>
      <div>
        <h1 className="text-3xl md:text-4xl font-semibold">{book.name}</h1>
        {book.drName && <p className="mt-1 text-lg text-soft">{book.drName} in the Douay–Rheims</p>}
        <p className="mt-1 text-sm text-muted">{book.group}{` · ${book.chapters} ${book.chapters === 1 ? 'chapter' : 'chapters'}`}</p>
      </div>
      {quiz ? (
        <p>
          <Link
            href={`/learn?book=${book.slug}`}
            className="inline-block rounded-xl border-2 border-line px-4 py-2 font-semibold hover:bg-inset"
          >
            Quiz on this book <span className="font-normal text-soft">· {quiz.count} questions</span>
          </Link>
        </p>
      ) : null}
      <nav aria-label={`Chapters of ${book.name}`} className="rounded-lg border border-line bg-surface p-4">
        <ul className="grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
          {chapters.map(n => (
            <li key={n}>
              <Link
                href={chapterPath(book.slug, n)}
                aria-label={`${book.name} ${n}`}
                className="flex h-12 items-center justify-center rounded-md border border-line bg-inset text-lg text-fg hover:border-fg"
              >
                {n}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
