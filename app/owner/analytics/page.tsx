import Link from 'next/link'
import OwnerAnalytics from '@/components/OwnerAnalytics'
import PageHeader from '@/components/PageHeader'

export const metadata = {
  title: 'Site statistics — Catholic Daily Hub',
  robots: { index: false },
}

// Static and empty: /api/owner/analytics answers only the owner (OWNER_USERNAME).
export default function OwnerAnalyticsPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="For the owner"
        title="Site Statistics"
        aside={
          <Link href="/owner" className="btn-ghost">
            Owner page
          </Link>
        }
      >
        <p>Visits, accounts and parishes. Only you can see this page.</p>
      </PageHeader>
      <OwnerAnalytics />
    </div>
  )
}
