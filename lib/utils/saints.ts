// Helpers for turning calendar celebration names into saint names and source links.

const ROLE =
  '(?:Popes?|Priests?|Bishops?|Martyrs?|Virgins?|Doctors?(?: of the Church)?|Abbots?|Abbess|Religious|Deacons?|Apostles?|Evangelists?|Hermits?|Monks?|Nuns?|Founders?|Missionar(?:y|ies)|Archangels|Widow|Married Couple|Lay(?:man|woman|people)?|The First Martyr|Patron(?:ess)? of \\w+)'

// ", Bishop and Doctor", ", Pope, and" (when another name follows), ", Patron of Europe" …
const ROLE_SUFFIX = new RegExp(
  `,\\s*(?:and\\s+)?${ROLE}(?:,?\\s+(?:and\\s+)?${ROLE})*(?=,|$|\\s+and\\s)`,
  'i',
)

/**
 * The short name of a celebration, without the roles the calendar appends:
 * "Saint John of the Cross, Priest and Doctor" → "Saint John of the Cross",
 * "Saints Cyril, Monk and Methodius, Bishop" → "Saints Cyril and Methodius".
 */
export function shortCelebrationName(name: string): string {
  let s = name.replace(/^The\s+/i, '').trim()
  for (let prev = ''; prev !== s;) {
    prev = s
    s = s.replace(ROLE_SUFFIX, '')
  }
  return s
    .replace(/,\s+and\s+/g, ' and ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** Saints, the blessed, and titles of Our Lady. */
export function isSaintCelebration(name: string): boolean {
  return /^(?:The\s+)?(?:Saints?|Blessed|Pope Saint|Our Lady)\b/i.test(name) || /^Mary,/.test(name)
}

/** Vatican News lists the saints of every calendar day (Roman Martyrology). */
export function vaticanNewsSaintsUrl(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `https://www.vaticannews.va/en/saints/${mm}/${dd}.html`
}

/**
 * Feasts whose calendar name leads Wikipedia to a disambiguation page or a different
 * subject ("Epiphany", "Corpus Christi", "All Saints"), mapped to the article about the feast.
 * Keys are short celebration names, lower case. Each title was checked to be an article.
 */
const FEAST_ARTICLES: Record<string, string> = {
  epiphany: 'Epiphany (holiday)',
  'conversion of saint paul': 'Conversion of Paul the Apostle',
  'presentation of the lord': 'Presentation of Jesus',
  'joseph, husband of mary': "Saint Joseph's Day",
  'holy thursday': 'Maundy Thursday',
  'easter tuesday': 'Octave of Easter',
  'easter wednesday': 'Octave of Easter',
  'easter thursday': 'Octave of Easter',
  'easter friday': 'Octave of Easter',
  'easter saturday': 'Octave of Easter',
  annunciation: 'Feast of the Annunciation',
  'ascension of the lord': 'Feast of the Ascension',
  'pentecost sunday': 'Pentecost',
  'corpus christi': 'Feast of Corpus Christi',
  'visitation of the blessed virgin mary': 'Visitation (Christianity)',
  'sacred heart of jesus': 'Feast of the Sacred Heart',
  'birth of john the baptist': 'Nativity of John the Baptist',
  'dedication of the basilica of saint mary major': 'Santa Maria Maggiore',
  transfiguration: 'Transfiguration of Jesus',
  'assumption of the blessed virgin mary': 'Assumption of Mary',
  'birth of the blessed virgin mary': 'Nativity of Mary',
  'exaltation of the holy cross': 'Feast of the Cross',
  'guardian angels': 'Memorial of the Holy Guardian Angels',
  'all saints': "All Saints' Day",
  'all souls': "All Souls' Day",
  'christ the king': 'Feast of Christ the King',
  'holy family': 'Feast of the Holy Family',
  'holy innocents': 'Massacre of the Innocents',
  'mary, mother of god': 'Solemnity of Mary, Mother of God',
}

/** Wikipedia titles to try for a celebration, best first. */
export function wikipediaCandidates(name: string): string[] {
  const short = shortCelebrationName(name)
  const bare = short.replace(/^(?:Pope Saint|Saints?|Blessed)\s+/i, '')
  const article = FEAST_ARTICLES[short.toLowerCase()]
  return [...new Set([...(article ? [article] : []), short, bare])]
}

/** First sentences of an excerpt, cut at a sentence end, at most `max` characters. */
export function excerpt(text: string, max = 400): string {
  const sentences = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
  let out = ''
  for (const s of sentences) {
    if (out && out.length + 1 + s.length > max) break
    out = out ? `${out} ${s}` : s
    if (out.length >= max / 2) break
  }
  return out.length > max ? `${out.slice(0, max - 1).trimEnd()}…` : out
}

const HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  ndash: '–',
  mdash: '—',
}

/**
 * The saints Vatican News names for a date: the headings of its saints page
 * (<div class="section__head"><h2>…</h2>). Names only; its write-ups are not copied.
 */
export function parseVaticanSaints(html: string, max = 4): string[] {
  const names: string[] = []
  for (const m of html.matchAll(/<div class="section__head">\s*<h2[^>]*>([\s\S]*?)<\/h2>/g)) {
    const name = m[1]
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(#\d+|[a-z]+);/gi, (e, n: string) =>
        n[0] === '#'
          ? String.fromCodePoint(Number(n.slice(1)))
          : (HTML_ENTITIES[n.toLowerCase()] ?? e),
      )
      .replace(/\s+/g, ' ')
      .trim()
    if (name && name.length <= 120 && !names.includes(name)) names.push(name)
    if (names.length >= max) break
  }
  return names
}
