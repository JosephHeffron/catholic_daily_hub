// A stand-in for Upstash Redis, so CI builds and tests the site with a shared cache, as production
// runs. It answers the commands lib/utils/cache.ts sends, keeps everything in memory and has no
// password. `GET /` lists the keys, so a test can check the site really uses it.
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
  set(key, value, option, seconds) {
    const ttl = String(option).toLowerCase() === 'ex' ? Number(seconds) : Infinity
    store.set(key, { value: String(value), exp: Date.now() + ttl * 1000 })
    return 'OK'
  },
  del: (key) => Number(store.delete(key)),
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
    const result = command(...args)
    const encode = base64 && typeof result === 'string' && result !== 'OK'
    return { result: encode ? Buffer.from(result).toString('base64') : result }
  }
  const sent = JSON.parse(body)
  // One command, or a list of them (/pipeline and /multi-exec).
  if (Array.isArray(sent[0])) return reply(200, sent.map(run))
  const answer = run(sent)
  reply(answer.error ? 400 : 200, answer)
}).listen(Number(process.argv[2] ?? 8079), '127.0.0.1')
