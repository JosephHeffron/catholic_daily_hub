import art from '@/data/art.json'
import { calendarEntry } from './calendar'
import { pickForDate } from './daily'
import { liturgicalSeasonForDate } from './seasons'

// Sacred art for the day (Unit 19): a public-domain or CC-licensed painting from Wikimedia
// Commons, chosen by hand in data/art.json, for the major feasts (by romcal key) and, failing
// that, from the season's list, a different one each day (Unit 111). Offline: the page only links the image, which the visitor's browser
// loads from upload.wikimedia.org, and always shows its credit.

export type Artwork = {
  title: string
  artist: string
  year?: string
  /** As Commons states it, e.g. "Public domain" or "CC BY-SA 4.0". */
  licence: string
  /** A thumbnail on upload.wikimedia.org. */
  src: string
  width: number
  height: number
  /** The file's page on Wikimedia Commons. */
  page: string
  /** Our own short description, for screen readers. */
  alt: string
}

type ArtData = { feasts: Record<string, Artwork>; seasons: Record<string, Artwork[]> }
const data = art as unknown as ArtData

export const FEAST_ART = data.feasts
export const SEASON_ART = data.seasons

/** The feast's picture, else the season's for that day, else null. Never throws. */
export function artForDate(date: Date): Artwork | null {
  try {
    const feast = FEAST_ART[calendarEntry(date).key]
    if (feast) return feast
  } catch {}
  try {
    return pickForDate(SEASON_ART[liturgicalSeasonForDate(date).season], date)
  } catch {
    return null
  }
}
