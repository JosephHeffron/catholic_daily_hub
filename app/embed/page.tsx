import PageHeader from '@/components/PageHeader'
import Link from 'next/link'
import EmbedBuilder from '@/components/EmbedBuilder'
import { siteUrl } from '@/lib/config/site'

export const metadata = {
  title: 'For parishes — Catholic Daily Hub',
  description:
    'Put today’s celebration, saint, Gospel and daily quiz on your parish website, free and without ads or tracking.',
}

export default function EmbedPage() {
  const base = siteUrl().replace(/\/$/, '')
  return (
    <section className="space-y-6">
      <PageHeader eyebrow="For parishes" title="Put today on your website">
        <p>
          Show your parishioners the day’s celebration, saint, Gospel and a question to ponder, with
          a link to our daily quiz. It updates itself every day. It is free, with no ads, no sign-up
          and nothing collected about your visitors.
        </p>
        <p className="text-sm text-muted">
          Choose what to show, copy the code, and paste it into an “HTML” or “embed” block on your
          website (WordPress, Squarespace, Wix, eCatholic and most others have one). The readings
          are linked at the USCCB, never copied. See{' '}
          <Link href="/about" className="text-link underline underline-offset-4 hover:no-underline">
            About
          </Link>{' '}
          for our sources.
        </p>
      </PageHeader>
      <EmbedBuilder base={base} />
      <div className="card p-5 sm:p-6">
        <h2 className="text-2xl font-semibold">For your bulletin</h2>
        <p className="mt-1 text-sm text-soft">
          A{' '}
          <Link
            href="/bulletin"
            className="text-link underline underline-offset-4 hover:no-underline"
          >
            printable insert for next Sunday
          </Link>
          : the readings&rsquo; citations, the week&rsquo;s feasts and fasts, a question on the
          Gospel and a QR code to the site. Free to reproduce.
        </p>
      </div>
    </section>
  )
}
