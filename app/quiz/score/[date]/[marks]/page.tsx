import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PageHeader from '@/components/PageHeader'
import { SITE_NAME } from '@/lib/config/site'
import { longDate, parseScore, scorePath } from '@/lib/quiz/share'

type Params = Promise<{ date: string; marks: string }>

/** A shared Daily Quiz result: the link people send, so its preview can show the score. */
async function resultFor(params: Params) {
  const { date, marks } = await params
  const result = parseScore(date, marks)
  if (!result) notFound()
  return { ...result, got: result.marks.filter(Boolean).length, total: result.marks.length }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { date, marks, got, total } = await resultFor(params)
  const title = `${got}/${total} on the Daily Catholic Quiz`
  const description = `${longDate(date)} · Five questions a day on the faith.`
  return {
    title: `${title} — Catholic Daily Hub`,
    description,
    // A score someone shared, not a page to find in search.
    robots: { index: false, follow: true },
    // A page's openGraph replaces the layout's, so the site name and type are given again.
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title,
      description,
      url: scorePath(
        date,
        marks.map((correct) => ({ correct })),
      ),
    },
    twitter: { title, description },
  }
}

export default async function ScorePage({ params }: { params: Params }) {
  const { date, marks, got, total } = await resultFor(params)
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Daily Quiz" title={`${got}/${total}`}>
        <p>{longDate(date)}</p>
      </PageHeader>
      <ol className="flex gap-2" aria-label={`${got} of ${total} answers right`}>
        {marks.map((right, i) => (
          <li
            key={i}
            className={`h-6 w-6 rounded-md border-2 border-gold ${right ? 'bg-gold' : ''}`}
            title={right ? 'Right' : 'Wrong'}
            aria-label={`Question ${i + 1}: ${right ? 'right' : 'wrong'}`}
          />
        ))}
      </ol>
      <p className="mt-8">
        <Link href="/quiz" className="btn-primary">
          Take today’s quiz
        </Link>
      </p>
    </div>
  )
}
