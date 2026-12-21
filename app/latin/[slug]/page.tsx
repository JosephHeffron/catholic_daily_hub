import Link from 'next/link'
import { notFound } from 'next/navigation'
import LatinText from '@/components/LatinText'
import { LATIN_TEXTS, latinBySlug } from '@/lib/utils/latin'

type Params = { slug: string }

// Static pages, so they work offline once opened.
export const dynamicParams = false
export function generateStaticParams(): Params[] {
  return LATIN_TEXTS.map((t) => ({ slug: t.slug }))
}

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const text = latinBySlug((await params).slug)
  if (!text) notFound()
  return {
    title: `${text.title} (${text.english}) in Latin and English — Catholic Daily Hub`,
    description: `${text.title}: the Latin with the English side by side. ${text.note}`,
  }
}

export default async function LatinTextPage({ params }: { params: Promise<Params> }) {
  const text = latinBySlug((await params).slug)
  if (!text) notFound()
  return (
    <div className="space-y-4">
      <p className="text-sm">
        <Link href="/latin" className="text-link underline-offset-4 hover:underline">
          ← All Latin prayers and hymns
        </Link>
      </p>
      <div>
        <h1 className="page-title" lang="la">
          {text.title}
        </h1>
        <p className="mt-1 text-lg text-soft">
          {text.english}
          {text.season && <span className="text-muted"> · {text.season}</span>}
        </p>
        <p className="mt-2 max-w-prose text-sm text-soft">{text.note}</p>
        <p className="mt-1 text-xs text-muted">English: {text.translation}.</p>
      </div>
      <LatinText stanzas={text.stanzas} />
    </div>
  )
}
