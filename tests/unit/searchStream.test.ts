import { describe, expect, it } from 'vitest'
import { pageCount, readSearchStream } from '@/lib/parishes/searchStream'
import type { ParishSearchEvent } from '@/lib/parishes/types'

const streamOf = (...chunks: string[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      for (const chunk of chunks) c.enqueue(new TextEncoder().encode(chunk))
      c.close()
    },
  })

describe('reading the search stream', () => {
  it('emits each line, even when a line is split across chunks or has no final newline', async () => {
    const events: ParishSearchEvent[] = []
    await readSearchStream(
      streamOf(
        '{"type":"prog',
        'ress","parishes":[]}\nnot json\n',
        '{"type":"done","parishes":[]}',
      ),
      (e) => events.push(e),
    )
    expect(events.map((e) => e.type)).toEqual(['progress', 'done'])
  })

  it('counts pages of 20', () => {
    expect([0, 1, 20, 21, 50].map(pageCount)).toEqual([1, 1, 1, 2, 3])
  })
})
