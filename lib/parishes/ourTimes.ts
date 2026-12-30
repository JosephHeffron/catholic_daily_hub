import data from '@/data/parishTimes.json'
import { approvedTimesFor } from '@/lib/contribute/times'
import { applySentTimes, hasOwnSite, type TimesChurch } from './timesTable'
import type { ParishDetails, ParishStatus } from './types'

// The times in data/parishTimes.json were read by hand, so the parish finder and My Parish show
// them instead of what they pick out of the parish's website. A church is found only by the
// OpenStreetMap ids saved with it (`osm`), never by a likely name. SERVER ONLY.

const BY_OSM = new Map(
  (data as TimesChurch[]).flatMap((c) => (c.osm ?? []).map((id) => [id, c] as const)),
)

/** What to say when we have no times and OpenStreetMap has no website to look at. */
const WHY: Record<NonNullable<TimesChurch['noTimes']>, ParishStatus> = {
  blocked: 'unreachable',
  unclear: 'unreadable',
  nosite: 'no-website',
}

/** Our church on OpenStreetMap as `osmId`, with the times a member sent in if those are newer. */
async function ourChurch(osmId: string): Promise<TimesChurch | null> {
  const church = BY_OSM.get(osmId)
  if (!church) return null
  // Our own times still stand when the database can't be read.
  const sent = await approvedTimesFor(church.id).catch(() => null)
  return sent ? applySentTimes([church], [sent])[0] : church
}

/** The details with our own times in place of the automatic ones, when we have any. */
export async function withOurTimes(details: ParishDetails): Promise<ParishDetails> {
  const church = await ourChurch(details.parish.id)
  if (!church) return details
  const { masses = [], confessions = [], source, confessionSource, checked } = church
  const website = details.parish.website ?? (hasOwnSite(church) ? church.website : undefined)
  const parish = website ? { ...details.parish, website } : details.parish

  if (!checked || !(masses.length || confessions.length)) {
    const status =
      details.status === 'no-website' && church.noTimes ? WHY[church.noTimes] : details.status
    return { ...details, parish, status }
  }
  return {
    parish,
    status: 'ok',
    schedule: {
      masses,
      confessions,
      confessionNote: church.confessionNote,
      holyDayMasses: [],
      confidence: 'high',
    },
    method: 'hand',
    ours: {
      checked,
      directory: church.directory,
      sentIn: church.sentIn,
      note: church.note,
    },
    sources: [source, confessionSource].filter((u): u is string => !!u),
    bulletinUrl: details.bulletinUrl,
    news: details.news,
    checkedAt: details.checkedAt,
  }
}
