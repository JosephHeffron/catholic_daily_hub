import Link from 'next/link'
import { notFound } from 'next/navigation'
import BibleProgress from '@/components/BibleProgress'
import { BOOKS, adjacentChapter, bookBySlug, chapterPath, type ChapterRef } from '@/lib/bible/books'
import { chapterText } from '@/lib/bible/text'

type Params = { book: string; chapter: string }

// About 1,330 static pages, built once, so every chapter works offline once opened.
export const dynamicParams = false
export function generateStaticParams(): Params[] {
  return BOOKS.flatMap((b) =>
    Array.from({ length: b.chapters }, (_, i) => ({ book: b.slug, chapter: String(i + 1) })),
  )
}

async function load(params: Promise<Params>) {
  const p = await params
  const book = bookBySlug(p.book)
  const n = Number(p.chapter)
  const text = book && Number.isInteger(n) ? chapterText(book.slug, n) : null
  if (!book || !text) notFound()
  return { book, n, text }
}

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { book, n, text } = await load(params)
  return {
    title: `${book.name} ${n} — Douay–Rheims Bible — Catholic Daily Hub`,
    description: text.summary ?? `${book.name} chapter ${n} in the Douay–Rheims Bible.`,
  }
}

function Arrow({ to, dir }: { to: ChapterRef | null; dir: 'prev' | 'next' }) {
  if (!to) return null
  const label = `${dir === 'prev' ? 'Previous' : 'Next'}: ${to.book.name} ${to.chapter}`
  return (
    <Link
      href={chapterPath(to.book.slug, to.chapter)}
      aria-label={label}
      title={label}
      className={`fixed bottom-4 ${dir === 'prev' ? 'left-4' : 'right-4'} z-10 flex h-14 w-14 items-center justify-center rounded-full border border-line bg-surface text-fg shadow-lg hover:bg-inset`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={dir === 'prev' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
      </svg>
    </Link>
  )
}

export default async function ChapterPage({ params }: { params: Promise<Params> }) {
  const { book, n, text } = await load(params)
  const prev = adjacentChapter(book.slug, n, -1)
  const next = adjacentChapter(book.slug, n, 1)
  return (
    <div className="pb-24">
      <div className="sticky top-16 z-30 -mx-4 flex flex-wrap items-center gap-2 border-b border-line bg-page px-4 py-3 sm:-mx-6 sm:px-6">
        <Link
          href={`/bible/${book.slug}`}
          className="rounded-full bg-inset px-3 py-1.5 text-sm font-semibold text-fg hover:underline sm:px-4 sm:py-2 sm:text-base"
          aria-label={`${book.name} ${n}: all chapters of ${book.name}`}
        >
          {book.name} {n}
        </Link>
        <span className="rounded-full bg-inset px-3 py-1.5 text-sm font-semibold text-soft sm:px-4 sm:py-2">
          Douay–Rheims
        </span>
        <Link
          href="/bible"
          className="ml-auto text-sm text-link underline-offset-4 hover:underline"
        >
          All books
        </Link>
      </div>
      <BibleProgress book={book.slug} chapter={n} />
      <article className="mx-auto mt-8 max-w-prose" aria-labelledby="chapter-title">
        <h1 id="chapter-title" className="page-title">
          {book.name} {n}
          {book.drName && (
            <span className="ml-2 align-middle text-base font-normal text-muted">
              ({book.drName} {n})
            </span>
          )}
        </h1>
        {text.summary && (
          <p className="mt-4 border-l-2 border-gold pl-4 italic text-soft">{text.summary}</p>
        )}
        <div className="prayer mt-8 space-y-3 text-[1.3rem] leading-[1.7]">
          {text.verses.map((v, i) => (
            <div key={i}>
              {text.headings?.[i + 1] && (
                <h2 className="mt-8 font-sans text-xs font-semibold uppercase tracking-[0.16em] text-muted">
                  {text.headings[i + 1]}
                </h2>
              )}
              <p id={`v${i + 1}`} className="scroll-mt-36">
                <sup className="mr-1 text-xs text-muted">{i + 1}</sup>
                {v}
              </p>
            </div>
          ))}
        </div>
      </article>
      <p className="mx-auto mt-10 max-w-prose border-t border-line pt-4 text-xs text-muted">
        Douay–Rheims Bible, Challoner revision (public domain). Cross-references and notes are not
        included.
      </p>
      <Arrow to={prev} dir="prev" />
      <Arrow to={next} dir="next" />
    </div>
  )
}
