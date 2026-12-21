// Unit 23: builds data/bible/<slug>.json, the Douay–Rheims Bible (Challoner revision), from
// two public copies of the same public-domain text. Run it once; its output is committed.
//
//   git clone --depth 1 https://github.com/xxruyle/Bible-DouayRheims dr-txt
//   git clone --depth 1 https://github.com/yoarikso/douayrheimsbible dr-json
//   node --experimental-strip-types --no-warnings scripts/build-bible.mjs dr-txt/dr_bible.txt dr-json/douayrheims-json
//
// The main source is dr_bible.txt: the whole Challoner text with each chapter's summary.
// Its cross-reference notes are left out, and so are the asterisks that mark them. A few of
// its verse numbers are misprinted, so verses are numbered in order. Where a chapter's verse
// count then differs from the 1899 edition in the second source (Psalm 50, Matthew 23 and a
// few others, where the first lost a verse), that chapter is taken from the second source.

import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { BOOKS } from '../lib/bible/books.ts'

const [txtPath, jsonDir] = process.argv.slice(2)
if (!txtPath || !jsonDir)
  throw new Error('usage: build-bible.mjs <dr_bible.txt> <douayrheims-json dir>')

// A word split across two lines of the source, rejoined.
const SPLIT_WORDS = { 'Sol omon': 'Solomon' }
const clean = (t) => {
  let s = t.replace(/\*/g, '').replace(/`/g, '‘').replace(/\s+/g, ' ').trim()
  for (const [bad, good] of Object.entries(SPLIT_WORDS)) s = s.replace(bad, good)
  // A verse number printed twice ("31And he said…", "115 I have believed…").
  return s.replace(/^\d+\s*(?=[A-Z‘"(])/, '')
}

// 1. Parse the text file.
const HEAD = /^([1-4] )?([A-Z][A-Z ]+) (\d+)$/
const VERSE = /^(\d+)[:.]?\s*(\S.*)$/
const parsed = [] // [{ name, chapters: [{ summary, headings, verses }] }]
let cur = null,
  state = null
for (const raw of readFileSync(txtPath, 'utf8').split('\n')) {
  const l = raw.trim()
  const h = HEAD.exec(l)
  if (h) {
    const name = ((h[1] ?? '') + h[2]).trim()
    if (parsed.at(-1)?.name !== name) parsed.push({ name, chapters: [] })
    const book = parsed.at(-1)
    if (book.chapters.length + 1 !== Number(h[3])) throw new Error(`${name} ${h[3]} out of order`)
    cur = { summary: '', headings: {}, verses: [] }
    book.chapters.push(cur)
    state = 'pre'
    continue
  }
  if (!cur || !l) continue
  if (l.includes('____') || l === '*') {
    state = 'notes'
    continue
  }
  if (state === 'notes' || l.startsWith('. . .') || /^(CHAPTER|PSALM) [IVXLC]+\.?$/.test(l))
    continue
  if (state === 'verses' && (/^[A-Z]+\.$/.test(l) || /^\(Psalm .*\)$/.test(l))) {
    // Psalm 118's Hebrew letters (ALEPH comes after its "Alleluia", in verse 1); Psalm 9's note.
    cur.headings[l === 'ALEPH.' ? 1 : cur.verses.length + 1] = l
    continue
  }
  const v = VERSE.exec(l)
  const n = cur.verses.length
  if (v && (Number(v[1]) === n + 1 || Number(v[1]) === n + 2)) {
    cur.verses.push(v[2])
    state = 'verses'
  } else if (state === 'pre') {
    cur.summary = cur.summary ? `${cur.summary} ${l}` : l
  } else if (state === 'verses') {
    cur.verses[n - 1] += ` ${l}` // a verse that runs on to another line
  }
}
if (parsed.length !== BOOKS.length)
  throw new Error(`expected ${BOOKS.length} books, got ${parsed.length}`)

// 2. The second source, for checking verse counts.
const second = readdirSync(jsonDir)
  .filter((f) => /^[ON]T-\d\d_/.test(f))
  .sort((a, b) => (a[0] === b[0] ? a.localeCompare(b) : a[0] === 'O' ? -1 : 1))
  .map((f) => JSON.parse(readFileSync(join(jsonDir, f), 'utf8')))
const verseList = (ch) =>
  Object.keys(ch ?? {})
    .filter((k) => /^\d+$/.test(k))
    .sort((a, b) => a - b)
    .map((k) => ch[k])

// 3. Write one file per book.
const outDir = 'data/bible'
mkdirSync(outDir, { recursive: true })
const replaced = []
BOOKS.forEach((book, i) => {
  const src = parsed[i]
  if (src.chapters.length !== book.chapters)
    throw new Error(`${book.name}: ${src.chapters.length} chapters`)
  const chapters = src.chapters.map((c, j) => {
    let verses = c.verses
    const other = verseList(second[i]?.[String(j + 1)])
    if (other.length && other.length !== verses.length) {
      replaced.push(`${book.name} ${j + 1} (${verses.length} → ${other.length})`)
      verses = other
    }
    const out = { verses: verses.map(clean) }
    if (c.summary) out.summary = clean(c.summary)
    if (Object.keys(c.headings).length) out.headings = c.headings
    if (out.verses.some((t) => !t)) throw new Error(`${book.name} ${j + 1}: empty verse`)
    return out
  })
  writeFileSync(
    join(outDir, `${book.slug}.json`),
    JSON.stringify({ slug: book.slug, chapters }) + '\n',
  )
})
console.log(
  `wrote ${BOOKS.length} books; chapters taken from the second source: ${replaced.join(', ') || 'none'}`,
)
