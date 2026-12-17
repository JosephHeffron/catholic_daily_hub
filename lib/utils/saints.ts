// Helpers for turning calendar celebration names into saint names and source links.

const ROLE =
  "(?:Popes?|Priests?|Bishops?|Martyrs?|Virgins?|Doctors?(?: of the Church)?|Abbots?|Abbess|Religious|Deacons?|Apostles?|Evangelists?|Hermits?|Monks?|Nuns?|Founders?|Missionar(?:y|ies)|Archangels|Widow|Married Couple|Lay(?:man|woman|people)?|The First Martyr|Patron(?:ess)? of \\w+)"

// ", Bishop and Doctor", ", Pope, and" (when another name follows), ", Patron of Europe" …
const ROLE_SUFFIX = new RegExp(`,\\s*(?:and\\s+)?${ROLE}(?:,?\\s+(?:and\\s+)?${ROLE})*(?=,|$|\\s+and\\s)`, 'i')

/**
 * The short name of a celebration, without the roles the calendar appends:
 * "Saint John of the Cross, Priest and Doctor" → "Saint John of the Cross",
 * "Saints Cyril, Monk and Methodius, Bishop" → "Saints Cyril and Methodius".
 */
export function shortCelebrationName(name: string): string {
  let s = name.replace(/^The\s+/i, '').trim()
  for (let prev = ''; prev !== s; ) {
    prev = s
    s = s.replace(ROLE_SUFFIX, '')
  }
  return s.replace(/,\s+and\s+/g, ' and ').replace(/\s{2,}/g, ' ').trim()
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

/** Wikipedia titles to try for a celebration, best first. */
export function wikipediaCandidates(name: string): string[] {
  const short = shortCelebrationName(name)
  const bare = short.replace(/^(?:Pope Saint|Saints?|Blessed)\s+/i, '')
  return [...new Set([short, bare])]
}

/** First sentences of an excerpt, cut at a sentence end, at most `max` characters. */
export function excerpt(text: string, max = 400): string {
  const sentences = text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z])/)
  let out = ''
  for (const s of sentences) {
    if (out && out.length + 1 + s.length > max) break
    out = out ? `${out} ${s}` : s
    if (out.length >= max / 2) break
  }
  return out.length > max ? `${out.slice(0, max - 1).trimEnd()}…` : out
}
