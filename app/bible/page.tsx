import Link from 'next/link'
import BibleContinue from '@/components/BibleContinue'
import { booksByGroup, type Testament } from '@/lib/bible/books'

export const metadata = {
  title: 'The Bible (Douay–Rheims) — Catholic Daily Hub',
  description: 'Read the whole Catholic Bible, all 73 books, in the Douay–Rheims translation.',
}

const TESTAMENTS: { id: Testament; title: string }[] = [
  { id: 'old', title: 'Old Testament' },
  { id: 'new', title: 'New Testament' },
]

export default function BiblePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl md:text-4xl font-semibold">The Bible</h1>
        <p className="mt-1 max-w-prose text-sm text-soft">
          All 73 books of the Catholic Bible in the Douay–Rheims translation (Challoner revision), which is in the public domain.
          Where its name for a book differs from today’s, it is shown beside it.
        </p>
      </div>
      <BibleContinue />
      {TESTAMENTS.map(t => (
        <section key={t.id} aria-labelledby={`t-${t.id}`} className="rounded-lg border border-line bg-surface">
          <h2 id={`t-${t.id}`} className="px-4 pt-4 text-2xl font-semibold">{t.title}</h2>
          {booksByGroup(t.id).map(g => (
            <div key={g.group}>
              <h3 className="px-4 pt-4 pb-1 text-xs font-semibold uppercase tracking-wide text-muted">{g.group}</h3>
              <ul>
                {g.books.map(b => (
                  <li key={b.slug} className="border-t border-line first:border-t-0">
                    <Link href={`/bible/${b.slug}`} className="flex items-baseline justify-between gap-3 px-4 py-3 text-lg hover:bg-inset focus-visible:bg-inset">
                      <span className="text-fg">{b.name}</span>
                      {b.drName && <span className="text-sm text-muted">{b.drName}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
