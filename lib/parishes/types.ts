import type { NewsItem } from '@/lib/types'
import type { ParishSchedule } from './schema'

/** A Catholic church from OpenStreetMap. `id` is the OSM element, e.g. "node-123". */
export type Parish = {
  id: string
  name: string
  /** Other names the parish goes by, from our hand-checked list (`confirmed.ts`). */
  aka?: string[]
  /** Set for a cathedral or basilica (from OSM's building tag or the name), shown as a badge. */
  title?: 'Cathedral' | 'Basilica' | 'Cathedral Basilica'
  lat: number
  lon: number
  address?: string
  /** The parish website as listed in OpenStreetMap, or else on our hand-checked list: the only site the server ever reads for it. */
  website?: string
  phone?: string
  /** OSM `service_times` tag, when a mapper filled it in. */
  serviceTimes?: string
  /** Miles from the search point. */
  distanceMiles?: number
}

export type ParishSearchResult = {
  center: { lat: number; lon: number; label?: string }
  radiusMiles: number
  parishes: Parish[]
  /** Set when the search could not be completed (shown to the visitor). */
  message?: string
}

/**
 * One line of the search route's NDJSON stream: churches found so far (while the backup search
 * runs), then the final result, or an error if no source answered.
 */
export type ParishSearchEvent =
  | ({ type: 'progress' } & ParishSearchResult)
  | ({ type: 'done' } & ParishSearchResult)
  | { type: 'error'; message: string }

export type ParishStatus =
  /** Times were read from the website. */
  | 'ok'
  /** OpenStreetMap lists no website for this church. */
  | 'no-website'
  /** The website could not be fetched, or robots.txt asks us not to. */
  | 'unreachable'
  /** The pages were fetched but no times could be read from them. */
  | 'unreadable'
  /** Reading times is switched off or not configured (no API key). */
  | 'disabled'
  /** Too many new parishes were read this hour; try again later. */
  | 'busy'

export type ParishDetails = {
  parish: Parish
  status: ParishStatus
  schedule?: ParishSchedule
  /** How `schedule` was read: by Claude, or by the pattern-matching fallback (less reliable). */
  method?: 'ai' | 'rules'
  /** Pages the times were read from. */
  sources: string[]
  bulletinUrl?: string
  /** Headlines and links only, from the parish's own RSS feed. */
  news: NewsItem[]
  /** ISO timestamp of when the site was read. */
  checkedAt: string
}
