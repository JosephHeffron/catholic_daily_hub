import { redirect } from 'next/navigation'
import { sundayOnOrAfter } from '@/lib/bulletin/week'
import { todayInZone, toISODate } from '@/lib/utils/date'
import { sundayPath } from '@/lib/utils/sundayPrep'

export const revalidate = 0

/** /sunday opens the coming Sunday (today, on a Sunday). */
export default function SundayPage() {
  redirect(sundayPath(toISODate(sundayOnOrAfter(todayInZone()))))
}
