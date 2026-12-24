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
        <h2>Accounts</h2>
        <p>
          Accounts are free and for people aged 13 or older. Use your own email address, keep your
          password to yourself, and don&apos;t pretend to be someone else. We may block or delete an
          account that is misused.
        </p>
        <p>The site may change or discontinue features at any time.</p>
      </div>
    </div>
  )
}
