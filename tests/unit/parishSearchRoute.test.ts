import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Parish } from '@/lib/parishes/types'

const findParishes = vi.fn()
const geocode = vi.fn()
const getParishDetails = vi.fn()
vi.mock('@/lib/parishes/directory', () => ({
  findParishes: (...a: unknown[]) => findParishes(...a),
  isParishId: (id: string) => /^(node|way|relation)-\d+$/.test(id),
}))
vi.mock('@/lib/parishes/geocode', () => ({ geocode: (...a: unknown[]) => geocode(...a) }))
vi.mock('@/lib/parishes/details', () => ({
  getParishDetails: (...a: unknown[]) => getParishDetails(...a),
}))

const { POST } = await import('@/app/api/parishes/search/route')
const { GET } = await import('@/app/api/parishes/[id]/route')
const { DETAILS_PER_HOUR, SEARCHES_PER_HOUR } = await import('@/lib/parishes/limit')

const church = (id: string, distanceMiles: number): Parish => ({
  id,
  name: id,
  lat: 0,
  lon: 0,
  distanceMiles,
})
const post = (body: unknown) =>
  POST(new Request('http://x/api/parishes/search', { method: 'POST', body: JSON.stringify(body) }))
const lines = async (res: Response) =>
  (await res.text())
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as { type: string; parishes?: Parish[]; message?: string })

describe('POST /api/parishes/search', () => {
  // A block body: a hook that returns a function has it called as its cleanup.
  beforeEach(() => {
    findParishes.mockReset()
    geocode.mockReset()
  })

  it('streams what the backup finds, then the final list', async () => {
    findParishes.mockImplementation(async (_lat, _lon, _r, onProgress: (p: Parish[]) => void) => {
      onProgress([church('node-1', 1)])
      onProgress([church('node-1', 1), church('node-2', 2)])
      return { parishes: [church('node-1', 1), church('node-2', 2)], partial: true }
    })
    const res = await post({ lat: 39.13, lon: -84.52, radius: 5 })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('application/x-ndjson')
    expect(res.headers.get('cache-control')).toBe('no-store')
    const events = await lines(res)
    expect(events.map((e) => e.type)).toEqual(['progress', 'progress', 'done'])
    expect(events[2].parishes).toHaveLength(2)
    expect(events[2].message).toMatch(/some parishes may be missing/)
  })

  it('sends an error event when no source answers', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    findParishes.mockRejectedValue(new Error('down'))
    const events = await lines(await post({ lat: 39.13, lon: -84.52, radius: 5 }))
    expect(events).toEqual([{ type: 'error', message: expect.stringMatching(/unavailable/) }])
  })

  it('says the directory is busy, not that a backup list follows, when a partial search found nothing', async () => {
    findParishes.mockResolvedValue({ parishes: [], partial: true })
    const events = await lines(await post({ lat: 39.13, lon: -84.52, radius: 5 }))
    expect(events).toEqual([
      expect.objectContaining({
        type: 'done',
        parishes: [],
        message: expect.stringMatching(/try again shortly/),
      }),
    ])
  })

  it('tells the search when the visitor leaves, and stops quietly', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let resume!: () => void
    const gate = new Promise<void>((r) => (resume = r))
    let signal: AbortSignal | undefined
    findParishes.mockImplementation(
      async (_lat, _lon, _r, onProgress: (p: Parish[]) => void, s: AbortSignal) => {
        signal = s
        await gate
        onProgress([church('node-1', 1)])
        return { parishes: [church('node-1', 1)] }
      },
    )
    const left = new AbortController()
    const res = await POST(
      new Request('http://x/api/parishes/search', {
        method: 'POST',
        headers: { 'x-real-ip': '192.0.2.70' },
        body: JSON.stringify({ lat: 39.13, lon: -84.52, radius: 5 }),
        signal: left.signal,
      }),
    )
    left.abort()
    await res.body!.cancel()
    resume()
    await new Promise((r) => setTimeout(r, 20))
    expect(signal?.aborted).toBe(true)
    // Writing to the closed stream is not a failed search.
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('answers a bad request with plain JSON', async () => {
    const res = await post({ lat: 39.13, lon: -84.52, radius: 7 })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/radius/)
  })

  it('answers the 21st search from one address in an hour with 429, before any lookup', async () => {
    findParishes.mockResolvedValue({ parishes: [] })
    geocode.mockResolvedValue({ lat: 39.1, lon: -84.5, label: 'Cincinnati' })
    const search = () =>
      POST(
        new Request('http://x/api/parishes/search', {
          method: 'POST',
          headers: { 'x-real-ip': '192.0.2.50' },
          body: JSON.stringify({ q: 'Cincinnati, OH', radius: 5 }),
        }),
      )
    for (let i = 0; i < SEARCHES_PER_HOUR; i++) expect((await search()).status).toBe(200)
    geocode.mockClear()
    findParishes.mockClear()
    const res = await search()
    expect(res.status).toBe(429)
    expect(res.headers.get('retry-after')).toBe('3600')
    expect((await res.json()).error).toMatch(/try again/i)
    expect(geocode).not.toHaveBeenCalled()
    expect(findParishes).not.toHaveBeenCalled()
  })
})

describe('GET /api/parishes/[id]', () => {
  it('answers the 61st lookup from one address in an hour with 429, before reading the church', async () => {
    getParishDetails.mockResolvedValue({ status: 'no-website' })
    const get = () =>
      GET(
        new Request('http://x/api/parishes/node-1', {
          headers: { 'x-forwarded-for': '192.0.2.60, 10.0.0.1' },
        }),
        {
          params: Promise.resolve({ id: 'node-1' }),
        },
      )
    for (let i = 0; i < DETAILS_PER_HOUR; i++) expect((await get()).status).toBe(200)
    getParishDetails.mockClear()
    const res = await get()
    expect(res.status).toBe(429)
    expect((await res.json()).error).toMatch(/try again/i)
    expect(getParishDetails).not.toHaveBeenCalled()
  })
})
