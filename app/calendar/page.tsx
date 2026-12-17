import { redirect } from 'next/navigation'
import { todayInZone } from '@/lib/utils/date'
import { monthPath } from '@/lib/utils/month'

export const revalidate = 0

/** /calendar opens this month. */
export default function CalendarPage() {
  const now = todayInZone()
  redirect(monthPath(now.getFullYear(), now.getMonth() + 1))
}
