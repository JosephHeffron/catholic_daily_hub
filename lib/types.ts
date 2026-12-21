export type LiturgicalDay = {
  date: string
  season: string
  week?: number
  rank:
    | 'feria'
    | 'commemoration'
    | 'optional memorial'
    | 'memorial'
    | 'feast'
    | 'sunday'
    | 'solemnity'
    | 'triduum'
  color: 'green' | 'white' | 'red' | 'violet' | 'rose' | 'black'
  celebrations: { title: string; type?: string }[]
  /** Sunday lectionary cycle, e.g. "Year B". */
  cycle?: string
  restricted?: boolean
}

export type ReadingRef = {
  kind: 'first' | 'psalm' | 'second' | 'alleluia' | 'gospel' | 'reading'
  /** The heading as the source prints it, e.g. "Reading 1", "Reading III", "Epistle". */
  label: string
  /** Citation only, e.g. "Genesis 49:2, 8-10". Never the text of the reading. */
  ref: string
  /** An alternative to the reading before it (the source's "Or"). */
  alternative?: boolean
  /** Our short introduction to a reading or the psalm (never the Gospel's row). */
  blurb?: ReadingBlurb
}

/**
 * ours: our own summary of the passage, from data/readingBlurbs.json.
 * ai: our own summary, written by Claude from the public-domain Douay–Rheims text.
 * challoner: Bishop Challoner's one-line summary of the chapter (public domain).
 */
export type ReadingBlurb = { text: string; source: 'ours' | 'ai' | 'challoner' }

export type MassReadings = {
  date: string
  /** The day as the lectionary names it, e.g. "Thursday of the Third Week of Advent". */
  title?: string
  /** Lectionary number, e.g. "193". */
  lectionary?: string
  refs: ReadingRef[]
  /** Other readings for the day: the Masses of Christmas, a memorial's proper readings. */
  alternatives?: { title: string; link: string }[]
  /** Our own short reflection, never the source's commentary. */
  reflection: string
  link: string
  canDisplayFullText: boolean
  restricted?: boolean
}

export type SaintDay = {
  date: string
  name: string
  /**
   * saint: a saint or blessed (or a title of Our Lady) is honoured.
   * feast: a feast of the Lord or another celebration.
   * day: no saint is celebrated (a weekday, Sunday or the Triduum).
   */
  kind?: 'saint' | 'feast' | 'day'
  bio: string
  patronage?: string[]
  prayer?: string
  /** Outbound link to a Catholic source for the day. */
  link?: string
  /** Set when `bio` is an excerpt from an openly licensed source, which must be credited. */
  attribution?: { source: string; title: string; url: string; license: string; licenseUrl: string }
  color?: LiturgicalDay['color']
  restricted?: boolean
}

export type HourLink = { name: string; link: string }

export type HoursSummary = {
  date: string
  /** Links to each Hour for the date (empty when the source does not serve the date yet). */
  hours: HourLink[]
  /** The main link: Morning Prayer for the date, or the source's page for today. */
  link?: string
  /** Shown when there are no per-date links. */
  note?: string
  restricted?: boolean
}

export type Novena = {
  name: string
  /** Day of the novena, 1–9. */
  day: number
  /** The feast it prepares for. */
  feast: string
  /** ISO date of the feast. */
  feastDate: string
}

export type Prayer = { id: string; title: string; text: string; source?: string }

export type HistoryEvent = {
  /** Month and day, "MM-DD". */
  date: string
  year: number
  /** Our own one-line summary. */
  text: string
  link?: string
}

export type NewsItem = {
  title: string
  /** Link to the article on the publisher's site. */
  link: string
  /** Publisher, e.g. "Vatican News". */
  source: string
  /** ISO timestamp. */
  published?: string
}

export type TodayBundle = {
  liturgical: LiturgicalDay
  readings: MassReadings
  saint: SaintDay[]
  rosary: {
    set: 'Joyful' | 'Sorrowful' | 'Glorious' | 'Luminous'
    items: { title: string; meditation: string; scriptureRef?: string; fruit?: string }[]
  }
  hours: HoursSummary
  history: HistoryEvent[]
  quote: { text: string; author: string; source?: string }
  catechism: { paragraph: string; number?: string; source?: string; restricted?: boolean }
  devotions: { novenas: Novena[] }
  /** Prayer of the day (public-domain text). */
  prayer: Prayer
  /** Latest headlines (not tied to the date). */
  news: NewsItem[]
}
