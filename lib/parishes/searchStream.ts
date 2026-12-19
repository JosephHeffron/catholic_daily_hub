import type { ParishSearchEvent } from './types'

/** Churches per page in the finder's results. */
export const PAGE_SIZE = 20

/**
 * Reads the search route's NDJSON stream, calling `onEvent` for each line as it arrives.
 * Lines that aren't JSON are skipped. Works on a body that arrives in one piece, too.
 */
export async function readSearchStream(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: ParishSearchEvent) => void,
): Promise<void> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const emit = (line: string) => {
    if (!line.trim()) return
    try {
      onEvent(JSON.parse(line) as ParishSearchEvent)
    } catch {
      // a broken line: skip it
    }
  }
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    lines.forEach(emit)
  }
  emit(buffer + decoder.decode())
}

/** The page count for `total` results: at least 1. */
export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE))
}
