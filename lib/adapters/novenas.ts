import { features } from '@/lib/config/features'
import { activeNovenas } from '@/lib/utils/novenas'
import type { Novena } from '@/lib/types'

/** Novenas running on `date`, worked out from the calendar (no fetch, no cache). */
export async function getActive(date: Date): Promise<Novena[]> {
  if (!features.sources.novenas) return []
  return activeNovenas(date)
}
