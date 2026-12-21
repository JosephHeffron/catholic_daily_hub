import SaintSearch from '@/components/SaintSearch'
import PageHeader from '@/components/PageHeader'
import { todayInZone } from '@/lib/utils/date'
import { saintIndex } from '@/lib/utils/saintIndex'

// Rebuilt daily so the year turns over on Jan 1.
export const revalidate = 86400

export const metadata = {
  title: 'Saints and feasts of the year — Catholic Daily Hub',
  description:
    'Every saint, feast and solemnity of the year in the US General Roman Calendar, with a link to each day.',
}

export default function SaintsPage() {
  const year = todayInZone().getFullYear()
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="The saints" title={`Saints and feasts of ${year}`}>
        <p>
          The solemnities, feasts and memorials of the General Roman Calendar for the United States.
          Each links to its day, with a short life of the saint and the readings. Optional memorials
          that fall on a Sunday, a solemnity or in Lent are not celebrated that year, so they are
          not listed.
        </p>
      </PageHeader>
      <SaintSearch entries={saintIndex(year)} />
    </div>
  )
}
