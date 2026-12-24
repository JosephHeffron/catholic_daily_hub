import PageHeader from '@/components/PageHeader'
export const metadata = { title: 'Terms — Catholic Daily Hub' }

export default function TermsPage() {
  return (
    <div>
      <PageHeader eyebrow="About" title="Terms of Service" />
      <div className="longform">
        <p>
          Catholic Daily Hub is provided “as is.” By using the site you agree not to reproduce
          restricted content from upstream sources. We link to canonical sources and provide
          original reflections to respect licensing.
        </p>
        <p>The site may change or discontinue features at any time.</p>
        <h2>Accounts</h2>
        <p>
          Accounts are free and for people aged 13 or older. Use your own email address, keep your
          password to yourself, and don&apos;t pretend to be someone else. We may block or delete an
          account that is misused.
        </p>
        <h2>What you send in</h2>
        <p>
          When you send in Mass times or a correction, you let us use it on this site, change it, or
          leave it out. Send only what you wrote or read yourself, and don&apos;t paste someone
          else&apos;s copyrighted text.
        </p>
        <h2>The question board</h2>
        <p>
          Be kind, tell the truth as well as you can, and use your own words. No advertising, no
          insults, nothing unlawful, and no private details about you or anyone else. What members
          write is their own view, not the Church&apos;s teaching or this site&apos;s. You let us
          show it here, and we may hide it.
        </p>
      </div>
    </div>
  )
}
