import { redirect } from 'next/navigation'
import { todayInZone } from '@/lib/utils/date'
import { liturgicalDayOffline } from '@/lib/utils/liturgicalDay'
import { rosarySetForDate } from '@/lib/utils/rosary'

export const revalidate = 0

/** /rosary opens today's mysteries. */
export default function RosaryPage() {
  const date = todayInZone()
  redirect(`/rosary/${rosarySetForDate(date, liturgicalDayOffline(date).season).toLowerCase()}`)
}
