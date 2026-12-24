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
      <PageHeader eyebrow="Members" title="Your Account" />
      <AccountPanel />
    </div>
  )
}
