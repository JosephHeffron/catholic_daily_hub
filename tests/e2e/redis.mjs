// A stand-in for Upstash Redis, so CI builds and tests the site with a shared cache, as production
// runs. It answers the commands lib/utils/cache.ts and lib/store.ts send, keeps everything in memory
// and has no password. `GET /` lists the keys, so a test can check the site really uses it.
// Run: node tests/e2e/redis.mjs [port]
import { createServer } from 'node:http'

const store = new Map()
const live = (key) => {
  const rec = store.get(key)
  if (rec && rec.exp <= Date.now()) store.delete(key)
  return store.get(key)
}

const commands = {
  get: (key) => live(key)?.value ?? null,
  mget: (...keys) => keys.map((key) => live(key)?.value ?? null),
  set(key, value, ...options) {
    const names = options.map((o) => String(o).toLowerCase())
    if (names.includes(live(key) ? 'nx' : 'xx')) return null
    const ttl = names.includes('ex') ? Number(options[names.indexOf('ex') + 1]) : Infinity
    store.set(key, { value: String(value), exp: Date.now() + ttl * 1000 })
    return 'OK'
  },
  del: (...keys) => keys.filter((key) => store.delete(key)).length,
  incr(key) {
    const rec = live(key) ?? { value: '0', exp: Infinity }
    store.set(key, { ...rec, value: String(Number(rec.value) + 1) })
    return Number(store.get(key).value)
  },
  expire(key, seconds, option) {
    const rec = live(key)
    if (!rec || (String(option).toLowerCase() === 'nx' && rec.exp !== Infinity)) return 0
    rec.exp = Date.now() + Number(seconds) * 1000
    return 1
  },
  // Hashes: a Map of each field's count.
  hincrby(key, field, by) {
    const rec = live(key) ?? { value: new Map(), exp: Infinity }
    store.set(key, rec)
    rec.value.set(String(field), (rec.value.get(String(field)) ?? 0) + Number(by))
    return rec.value.get(String(field))
  },
  hgetall: (key) => [...(live(key)?.value ?? [])].flat().map(String),
  // Sorted sets: a Map of each member's score.
  zadd(key, score, member) {
    const set = live(key)?.value ?? new Map()
    const added = !set.has(member)
    store.set(key, { value: set.set(String(member), Number(score)), exp: Infinity })
    return Number(added)
  },
  zrem: (key, member) => Number(live(key)?.value.delete(String(member)) ?? false),
  zcard: (key) => live(key)?.value.size ?? 0,
  zrange(key, from, to, ...options) {
    const names = options.map((o) => String(o).toLowerCase())
    const members = [...(live(key)?.value ?? [])].sort(
      (a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1),
    )
    if (names.includes('rev')) members.reverse()
    const found = members.slice(Number(from), Number(to) + 1)
    return names.includes('withscores') ? found.flat().map(String) : found.map(([member]) => member)
  },
}

createServer(async (req, res) => {
  const reply = (status, body) => {
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(body))
  }
  if (req.method === 'GET') return reply(200, [...store.keys()].filter(live))
  let body = ''
  for await (const chunk of req) body += chunk
  // Upstash sends strings back in base64 when asked to, all but "OK".
  const base64 = req.headers['upstash-encoding'] === 'base64'
  const run = ([name, ...args]) => {
    const command = commands[String(name).toLowerCase()]
    if (!command) return { error: `ERR the stand-in has no ${name}: add it to tests/e2e/redis.mjs` }
    const encode = (v) => {
      if (Array.isArray(v)) return v.map(encode)
      return base64 && typeof v === 'string' && v !== 'OK' ? Buffer.from(v).toString('base64') : v
    }
    return { result: encode(command(...args)) }
  }
  const sent = JSON.parse(body)
  // One command, or a list of them (/pipeline and /multi-exec).
  if (Array.isArray(sent[0])) return reply(200, sent.map(run))
  const answer = run(sent)
  reply(answer.error ? 400 : 200, answer)
}).listen(Number(process.argv[2] ?? 8079), '127.0.0.1')
