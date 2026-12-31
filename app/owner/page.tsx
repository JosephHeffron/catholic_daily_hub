import OwnerPanel from '@/components/OwnerPanel'
import PageHeader from '@/components/PageHeader'
import Link from 'next/link'

export const metadata = {
  title: 'Owner — Catholic Daily Hub',
  robots: { index: false },
}

// Static and empty: /api/owner answers only the owner (OWNER_USERNAME), who sees the rest.
export default function OwnerPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="For the owner"
        title="Owner Page"
        aside={
          <Link href="/owner/analytics" className="btn-ghost">
            Site statistics
          </Link>
        }
      >
        <p>Answer forgotten passwords, and check what members write and send in.</p>
      </PageHeader>
      <OwnerPanel />
    </div>
  )
}
