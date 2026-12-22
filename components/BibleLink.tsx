import Link from 'next/link'
import { bibleHref } from '@/lib/bible/cite'

/** " · Douay–Rheims": a link to the cited chapter in our Bible, when the citation can be read. */
export default function BibleLink({ citation }: { citation: string }) {
  const link = bibleHref(citation)
  if (!link) return null
  const where = `${link.book.name} ${link.chapter}`
  return (
    <>
      {' · '}
      <Link
        className="whitespace-nowrap text-link underline hover:no-underline"
        href={link.href}
        aria-label={`Read ${citation} in the Douay–Rheims Bible (${where})`}
      >
        Douay–Rheims
      </Link>
    </>
  )
}
