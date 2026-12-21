import '@testing-library/jest-dom/vitest'
import { beforeEach, vi } from 'vitest'

// Unit tests never touch the network: a test that needs a response stubs fetch itself
// (vi.spyOn(globalThis, 'fetch')), and anything else gets a network error, which every
// adapter turns into its fallback. A fresh stub per test keeps call counts separate.
beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown) => {
      throw new TypeError(`network disabled in unit tests: ${String(input)}`)
    }),
  )
})
