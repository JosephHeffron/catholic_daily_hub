import DayCards from '@/components/DayCards'
import { getTodayBundle } from '@/lib/today'
import { todayInZone } from '@/lib/utils/date'

// Safety net: the daily cron also calls revalidatePath('/') just after midnight.
export const revalidate = 900

export default async function TodayPage() {
  const date = todayInZone()
  const { bundle } = await getTodayBundle(date)
  return <DayCards bundle={bundle} date={date} isToday showDate />
}
