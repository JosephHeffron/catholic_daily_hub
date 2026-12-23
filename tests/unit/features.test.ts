import { describe, expect, it } from 'vitest'
import { features } from '@/lib/config/features'

describe('the site stays free of charge', () => {
  it('keeps everything that uses the paid Claude API off', () => {
    expect(features.sources.parishSchedules).toBe(false)
    expect(features.sources.aiBlurbs).toBe(false)
  })
})
