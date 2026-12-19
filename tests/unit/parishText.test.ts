import { describe, expect, it } from 'vitest'
import { formatMiles } from '@/components/parishText'

describe('formatMiles', () => {
  it('always shows one decimal place', () => {
    expect(formatMiles(2)).toBe('2.0 mi')
    expect(formatMiles(1.9)).toBe('1.9 mi')
    expect(formatMiles(0)).toBe('0.0 mi')
    expect(formatMiles(12.34)).toBe('12.3 mi')
  })
})
