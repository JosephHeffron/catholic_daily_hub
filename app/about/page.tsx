import PageHeader from '@/components/PageHeader'
import Link from 'next/link'
export const metadata = { title: 'About — Catholic Daily Hub' }

export default function AboutPage() {
  return (
    <div>
      <PageHeader eyebrow="About" title="About" />
      <div className="longform">
        <p>
          Catholic Daily Hub aggregates daily Catholic content with a focus on reverence,
          accessibility, and licensing compliance. When source content is restricted, we provide
          references and our own original reflections, always linking to the canonical sources.
        </p>
        <h2>Sources & Licensing</h2>
        <ul>
          <li>Liturgical calendar: compatible public feeds or computed fallback.</li>
          <li>
            Mass Readings: references and link to approved source; reflection is original. The short
            introduction under each reading and psalm is our own summary of the public-domain
            Douay–Rheims text, or Bishop Challoner’s chapter summary.
          </li>
          <li>
            Saints: on days with no saint in the US calendar, the names Vatican News lists for the
            date, linked to its page.
          </li>
          <li>Liturgy of the Hours: summaries when allowed, otherwise deep links.</li>
        </ul>
        <p>
          You can <a href="/install">add Catholic Daily Hub to your home screen</a> on iPhone, iPad
          and Android.
        </p>
        <h2>For parishes</h2>
        <p>
          Parishes can{' '}
          <a href="/embed">put today’s celebration, saint, Gospel and quiz on their own website</a>,
          free and with nothing collected about their visitors, and print{' '}
          <Link href="/bulletin">a bulletin insert for each Sunday</Link>.
        </p>
        <p>We welcome feedback and suggestions to improve this work.</p>
      </div>
    </div>
  )
}
