// Phase 6 book units. Usage: node bookmerge.cjs <book-slug> [--write]
// Reads book-<slug>.cjs: [{ l, s, q, o: [correct, ...wrong], e, src, link: 'slug/ch', chk, ctx? }]
// and appends them to data/quiz.json as bible-<slug>-<s>.
const fs = require('fs')
const path = require('path')
const ROOT = path.resolve(__dirname, '../..')
const slug = process.argv[2]
const bankPath = path.join(ROOT, 'data/quiz.json')
const bank = JSON.parse(fs.readFileSync(bankPath, 'utf8'))
const key = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
const items = require(path.join(__dirname, `book-${slug}.cjs`))
const errors = []
const ids = new Set(bank.questions.map(q => q.id))
const qs = new Set(bank.questions.map(q => key(q.question)))
const ban = ['And with your spirit', 'you take away the sins of the world', 'consubstantial with the Father', 'We lift them up to the Lord', 'that you should enter under my roof', 'Go forth, the Mass is ended']
const bookCache = {}
const chapter = (b, c) => {
  const f = path.join(ROOT, 'data/bible', `${b}.json`)
  if (!fs.existsSync(f)) return null
  bookCache[b] ??= JSON.parse(fs.readFileSync(f, 'utf8'))
  const ch = bookCache[b].chapters[c - 1]
  return ch ? (ch.verses.join(' ') + ' ' + (ch.summary || '')).replace(/\s+/g, ' ') : null
}
let offset = 0
for (const ch of slug) offset = (offset * 31 + ch.charCodeAt(0)) % 4
const out = []
items.forEach((x, n) => {
  const id = `bible-${slug}-${x.s}`
  if (!/^[a-z]+-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) errors.push(`${id}: bad id`)
  if (ids.has(id)) errors.push(`${id}: duplicate id`)
  ids.add(id)
  if (qs.has(key(x.q))) errors.push(`${id}: duplicate question`)
  qs.add(key(x.q))
  if (!(x.l >= 1 && x.l <= 5)) errors.push(`${id}: level`)
  if (x.o.length !== 4 || new Set(x.o.map(key)).size !== 4) errors.push(`${id}: options`)
  if (!x.e || x.e.length < 10 || !x.src) errors.push(`${id}: explanation/source`)
  const [b, c] = (x.link || '').split('/')
  const text = chapter(b, Number(c))
  if (b !== slug && !x.otherBook) errors.push(`${id}: link to another book ${x.link}`)
  if (!text) errors.push(`${id}: no chapter ${x.link}`)
  else if (!x.chk || !text.toLowerCase().includes(x.chk.toLowerCase())) errors.push(`${id}: "${x.chk}" not in ${x.link}`)
  // Every “quotation” in the explanation must be in the chapter (Douay wording).
  if (text) for (const m of (x.e.match(/“[^”]{12,}”/g) || [])) {
    const quote = m.slice(1, -1).replace(/[.,;:!?]+$/, '').replace(/…/g, '')
    const norm = s => s.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim()
    if (!norm(text).includes(norm(quote))) errors.push(`${id}: quote not in ${x.link}: ${m}`)
  }
  const pos = (n * 3 + Math.floor(n / 4) + offset) % 4
  const wrong = x.o.slice(1)
  out.push({
    id, category: 'bible', level: x.l, question: x.q,
    options: [...wrong.slice(0, pos), x.o[0], ...wrong.slice(pos)], answer: pos,
    explanation: x.e, source: x.src, link: `/bible/${b}/${c}`,
    ...(x.ctx ? { context: x.ctx } : {}),
  })
})
for (const p of ban) if (JSON.stringify(out).includes(p)) errors.push(`ICEL phrase: ${p}`)
const levels = [1, 2, 3, 4, 5].map(l => out.filter(q => q.level === l).length)
console.log(`${slug}: ${out.length} new; per level ${levels.join(' ')}; answers ${[0, 1, 2, 3].map(p => out.filter(q => q.answer === p).length).join(' ')}`)
if (out.length < 20 || levels.some(n => n < 3)) errors.push('need 20+ and 3+ per level')
if (errors.length) { console.log(errors.join('\n')); process.exit(1) }
if (process.argv.includes('--write')) {
  bank.questions.push(...out)
  fs.writeFileSync(bankPath, JSON.stringify(bank, null, 1) + '\n')
  console.log('written:', bank.questions.length)
}
