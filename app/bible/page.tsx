import Link from 'next/link'
import BibleContinue from '@/components/BibleContinue'
import PageHeader from '@/components/PageHeader'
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
    <div>
      <PageHeader eyebrow="Scripture" title="The Bible">
        <p>
          All 73 books of the Catholic Bible in the Douay–Rheims translation (Challoner revision),
          which is in the public domain. Where its name for a book differs from today’s, it is shown
          beside it.
        </p>
      </PageHeader>
      <BibleContinue />
      <div className="mt-8 space-y-14">
        {TESTAMENTS.map((t) => (
          <section key={t.id} aria-labelledby={`t-${t.id}`}>
            <h2 id={`t-${t.id}`} className="section-title">
              {t.title}
            </h2>
            <div className="mt-6 space-y-8">
              {booksByGroup(t.id).map((g) => (
                <div key={g.group}>
                  <h3 className="eyebrow border-b border-line pb-2">{g.group}</h3>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {g.books.map((b) => (
                      <li key={b.slug}>
                        <Link
                          href={`/bible/${b.slug}`}
                          className="flex min-h-12 items-baseline justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3 transition-colors hover:border-gold hover:bg-inset"
                        >
                          <span className="font-serif text-xl font-semibold text-fg">{b.name}</span>
                          {b.drName && <span className="text-sm text-muted">{b.drName}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
