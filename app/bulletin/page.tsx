import { redirect } from 'next/navigation'
import { bulletinPath, sundayOnOrAfter } from '@/lib/bulletin/week'
import { todayInZone } from '@/lib/utils/date'

export const revalidate = 0

/** /bulletin opens the coming Sunday's insert (today's, on a Sunday). */
export default function BulletinPage() {
  redirect(bulletinPath(sundayOnOrAfter(todayInZone())))
}
