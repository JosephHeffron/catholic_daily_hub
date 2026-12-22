import dns from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import zlib from 'node:zlib'
import { USER_AGENT } from '@/lib/utils/http'

// Fetches a parish's own website. The URL always comes from OpenStreetMap, never from a
// visitor, but OSM is editable by anyone, so every request is treated as untrusted:
//  - http(s) on the default ports only, no credentials in the URL;
//  - the hostname must resolve only to public addresses, checked inside the socket's own
//    DNS lookup so a second resolution can't swap in an internal address;
//  - at most 3 redirects, each checked the same way;
//  - a 6 s deadline and a 1.5 MB cap on the body;
//  - only the content types the caller asks for.

export const MAX_BYTES = 1_500_000
export const MAX_REDIRECTS = 3
export const TIMEOUT_MS = 6000

const blocked = new net.BlockList()
for (const [addr, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blocked.addSubnet(addr, prefix, 'ipv4')
}
for (const [addr, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['100::', 64],
  ['2001::', 32], // Teredo
  ['2001:db8::', 32],
  ['2002::', 16], // 6to4
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  blocked.addSubnet(addr, prefix, 'ipv6')
}

/** True for anything that is not a public unicast IP address (and for non-addresses). */
export function isBlockedAddress(ip: string): boolean {
  const family = net.isIP(ip)
  if (family === 4) return blocked.check(ip, 'ipv4')
  // IPv4-mapped IPv6 (::ffff:a.b.c.d): public sites don't publish these, so refuse them all.
  // (Not a BlockList rule: BlockList applies ::ffff:0:0/96 to every IPv4 address too.)
  if (family === 6) return /^::ffff:/i.test(ip) || blocked.check(ip, 'ipv6')
  return true
}

/** Syntactic checks on a URL before any connection; returns the parsed URL or null. */
export function checkUrl(raw: string): URL | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.username || url.password) return null
  if (url.port && url.port !== '80' && url.port !== '443') return null
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  )
    return null
  // An IP literal skips DNS, so check it here.
  if (net.isIP(host) && isBlockedAddress(host)) return null
  return url
}

type LookupAll = (
  hostname: string,
  cb: (err: Error | null, addresses: dns.LookupAddress[]) => void,
) => void

const systemLookup: LookupAll = (hostname, cb) => dns.lookup(hostname, { all: true }, cb)

/** A `lookup` for http(s).request that refuses hosts with any non-public address. */
export function guardedLookup(resolve: LookupAll = systemLookup): net.LookupFunction {
  return ((
    hostname: string,
    options: dns.LookupOptions,
    callback: (...args: unknown[]) => void,
  ) => {
    resolve(hostname, (err, addresses) => {
      if (err) return callback(err)
      if (addresses.length === 0 || addresses.some((a) => isBlockedAddress(a.address))) {
        return callback(
          Object.assign(new Error(`blocked address for ${hostname}`), { code: 'EBLOCKED' }),
        )
      }
      const wanted = options?.family
        ? addresses.filter((a) => a.family === options.family)
        : addresses
      if (wanted.length === 0)
        return callback(
          Object.assign(new Error(`no address for ${hostname}`), { code: 'ENOTFOUND' }),
        )
      if (options?.all) return callback(null, wanted)
      callback(null, wanted[0].address, wanted[0].family)
    })
  }) as net.LookupFunction
}

export type RawResponse = { status: number; location?: string; contentType: string; body: string }
export type Getter = (url: URL, accept: string) => Promise<RawResponse>

function decoder(contentType: string): TextDecoder {
  const charset = /charset=([^;]+)/i.exec(contentType)?.[1]?.trim().replace(/"/g, '')
  try {
    return new TextDecoder(charset || 'utf-8')
  } catch {
    return new TextDecoder('utf-8')
  }
}

/** One GET with deadline, size cap and decompression. `lookup` is the address guard (tests swap it). */
export const createGetter =
  ({
    lookup = guardedLookup(),
    timeoutMs = TIMEOUT_MS,
  }: { lookup?: net.LookupFunction; timeoutMs?: number } = {}): Getter =>
  (url, accept) =>
    new Promise((resolve, reject) => {
      const lib = url.protocol === 'https:' ? https : http
      const req = lib.request(
        url,
        {
          method: 'GET',
          lookup,
          headers: {
            'User-Agent': USER_AGENT,
            Accept: accept,
            'Accept-Encoding': 'gzip, deflate, br',
          },
        },
        (res) => {
          const status = res.statusCode ?? 0
          const contentType = String(res.headers['content-type'] ?? '')
          const location =
            typeof res.headers.location === 'string' ? res.headers.location : undefined
          if (status >= 300 && status < 400) {
            res.resume()
            return resolve({ status, location, contentType, body: '' })
          }
          const enc = String(res.headers['content-encoding'] ?? '').toLowerCase()
          const stream =
            enc === 'gzip'
              ? res.pipe(zlib.createGunzip())
              : enc === 'deflate'
                ? res.pipe(zlib.createInflate())
                : enc === 'br'
                  ? res.pipe(zlib.createBrotliDecompress())
                  : res
          const chunks: Buffer[] = []
          let size = 0
          let done = false
          const finish = () => {
            if (done) return
            done = true
            clearTimeout(timer)
            resolve({
              status,
              contentType,
              body: decoder(contentType).decode(Buffer.concat(chunks)),
            })
          }
          stream.on('data', (chunk: Buffer) => {
            if (done) return
            const room = MAX_BYTES - size
            chunks.push(chunk.length > room ? chunk.subarray(0, room) : chunk)
            size += chunk.length
            // Enough to read the page; keep what we have.
            if (size >= MAX_BYTES) {
              finish()
              req.destroy()
            }
          })
          const fail = (err: Error) => {
            if (done) return
            done = true
            clearTimeout(timer)
            reject(err)
          }
          stream.on('end', finish)
          stream.on('error', fail)
          // A timeout or reset mid-body errors the response, not the decompressor piped from it.
          if (stream !== res) res.on('error', fail)
        },
      )
      const timer = setTimeout(() => req.destroy(new Error('timeout')), timeoutMs)
      req.on('error', (err) => {
        clearTimeout(timer)
        reject(err)
      })
      req.end()
    })

/** The production getter: public addresses only. */
export const nodeGet: Getter = createGetter()

export type FetchedPage = { url: string; contentType: string; body: string }

/**
 * GET `raw` safely, following up to MAX_REDIRECTS redirects. Resolves null for a blocked URL,
 * an error status or an unexpected content type; rejects on network errors.
 */
export async function safeFetch(
  raw: string,
  {
    accept = 'text/html,application/xhtml+xml',
    types = ['text/html', 'application/xhtml+xml'],
    get = nodeGet,
  }: { accept?: string; types?: string[]; get?: Getter } = {},
): Promise<FetchedPage | null> {
  let url = checkUrl(raw)
  for (let hop = 0; url && hop <= MAX_REDIRECTS; hop++) {
    const res = await get(url, accept)
    if (res.status >= 300 && res.status < 400) {
      if (!res.location) return null
      try {
        url = checkUrl(new URL(res.location, url).toString())
      } catch {
        return null
      }
      continue
    }
    if (res.status < 200 || res.status >= 300) return null
    const type = res.contentType.split(';')[0].trim().toLowerCase()
    if (!types.includes(type)) return null
    return { url: url.toString(), contentType: type, body: res.body }
  }
  return null
}
