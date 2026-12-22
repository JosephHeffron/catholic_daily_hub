import Link from 'next/link'
import PageHeader from '@/components/PageHeader'
import { notFound } from 'next/navigation'
import { BOOKS, bookBySlug, bookTitle, chapterPath } from '@/lib/bible/books'
import { quizBooks } from '@/lib/quiz/bank'

type Params = { book: string }

// Static pages, so they work offline once opened.
export const dynamicParams = false
export function generateStaticParams(): Params[] {
  return BOOKS.map((b) => ({ book: b.slug }))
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
  const quiz = quizBooks().find((b) => b.slug === book.slug)
  return (
    <div>
      <p className="mb-4 text-sm">
        <Link href="/bible" className="text-link underline-offset-4 hover:underline">
          ← All books
        </Link>
      </p>
      <PageHeader
        eyebrow={book.group}
        title={book.name}
        aside={
          quiz ? (
            <Link href={`/learn?book=${book.slug}`} className="btn-ghost">
              Quiz on this book{' '}
              <span className="font-normal text-soft">· {quiz.count} questions</span>
            </Link>
          ) : null
        }
      >
        {book.drName && <p>{book.drName} in the Douay–Rheims</p>}
        <p className="text-sm text-muted">{`${book.chapters} ${book.chapters === 1 ? 'chapter' : 'chapters'}`}</p>
      </PageHeader>
      <nav aria-label={`Chapters of ${book.name}`} className="card p-4 sm:p-6">
        <ul className="grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
          {chapters.map((n) => (
            <li key={n}>
              <Link
                href={chapterPath(book.slug, n)}
                aria-label={`${book.name} ${n}`}
                className="flex h-12 items-center justify-center rounded-lg border border-line bg-page font-serif text-xl font-semibold text-fg transition-colors hover:border-gold hover:bg-inset"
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
