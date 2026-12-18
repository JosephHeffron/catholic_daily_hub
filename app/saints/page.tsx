import SaintSearch from '@/components/SaintSearch'
import { todayInZone } from '@/lib/utils/date'
import { saintIndex } from '@/lib/utils/saintIndex'

// Rebuilt daily so the year turns over on Jan 1.
export const revalidate = 86400

export const metadata = {
  title: 'Saints and feasts of the year — Catholic Daily Hub',
  description: 'Every saint, feast and solemnity of the year in the US General Roman Calendar, with a link to each day.',
}

export default function SaintsPage() {
  const year = todayInZone().getFullYear()
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl md:text-4xl font-semibold">Saints and feasts of {year}</h1>
        <p className="mt-1 text-sm text-soft">
          The solemnities, feasts and memorials of the General Roman Calendar for the United States. Each links to its
          day, with a short life of the saint and the readings. Optional memorials that fall on a Sunday, a solemnity or
          in Lent are not celebrated that year, so they are not listed.
        </p>
      </div>
      <SaintSearch entries={saintIndex(year)} />
    </div>
  )
}
