import Link from 'next/link'
import EmbedBuilder from '@/components/EmbedBuilder'
import { siteUrl } from '@/lib/config/site'

export const metadata = {
  title: 'For parishes — Catholic Daily Hub',
  description: 'Put today’s celebration, saint, Gospel and daily quiz on your parish website, free and without ads or tracking.',
}

export default function EmbedPage() {
  const base = siteUrl().replace(/\/$/, '')
  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-semibold">For parishes: put today on your website</h2>
        <p className="text-soft">
          Show your parishioners the day’s celebration, saint, Gospel and a question to ponder, with a link to our daily
          quiz. It updates itself every day. It is free, with no ads, no sign-up and nothing collected about your visitors.
        </p>
        <p className="text-sm text-muted">
          Choose what to show, copy the code, and paste it into an “HTML” or “embed” block on your website (WordPress,
          Squarespace, Wix, eCatholic and most others have one). The readings are linked at the USCCB, never copied. See{' '}
          <Link href="/about" className="text-link underline underline-offset-4 hover:no-underline">About</Link> for our sources.
        </p>
      </div>
      <EmbedBuilder base={base} />
    </section>
  )
}
