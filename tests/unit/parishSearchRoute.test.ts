import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Parish } from '@/lib/parishes/types'

const findParishes = vi.fn()
vi.mock('@/lib/parishes/directory', () => ({
  findParishes: (...a: unknown[]) => findParishes(...a),
}))

const { POST } = await import('@/app/api/parishes/search/route')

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

  it('answers a bad request with plain JSON', async () => {
    const res = await post({ lat: 39.13, lon: -84.52, radius: 7 })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/radius/)
  })
})
