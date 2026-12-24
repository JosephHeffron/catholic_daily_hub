import AccountPanel from '@/components/AccountPanel'
import PageHeader from '@/components/PageHeader'

export const metadata = {
  title: 'Your Account — Catholic Daily Hub',
  robots: { index: false },
}

// Static: who is signed in is asked by the browser (components/AccountPanel.tsx).
export default function AccountPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Members" title="Your Account">
        <p>
          See how you’re doing on the quizzes, ask questions, and send in Mass times. Accounts are
          free, and the rest of the site works without one.
        </p>
      </PageHeader>
      <AccountPanel />
    </div>
  )
}
