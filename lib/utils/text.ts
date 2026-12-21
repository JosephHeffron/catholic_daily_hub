/** Words that end in a full stop without ending the sentence ("St. Lucy", "Mt 5:3"). */
const ABBREVIATIONS = new Set([
  'St',
  'Sts',
  'Bl',
  'Fr',
  'Mt',
  'Mk',
  'Lk',
  'Jn',
  'Dr',
  'Mr',
  'Mrs',
  'c',
  'ca',
  'cf',
  'vs',
  'no',
  'Ven',
])

/**
 * The first sentence of `text`, cut at a word and ended with "…" if it is longer
 * than `max` characters. For one-line widget summaries.
 */
export function firstSentence(text: string, max = 140): string {
  const t = text.trim().replace(/\s+/g, ' ')
  const re = /([.!?])["”’)]*\s+(?=[A-Z“"‘(])/g
  let end = t.length
  for (let m = re.exec(t); m; m = re.exec(t)) {
    const word = /(\S+)$/.exec(t.slice(0, m.index))?.[1] ?? ''
    if (m[1] === '.' && (ABBREVIATIONS.has(word) || /^[A-Z]$/.test(word))) continue
    end = m.index + m[0].trimEnd().length
    break
  }
  const sentence = t.slice(0, end)
  if (sentence.length <= max) return sentence
  const cut = sentence.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:—–-]+$/, '')}…`
}
