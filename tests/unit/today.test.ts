import { describe, it, expect, vi, beforeEach } from 'vitest'

describe('getTodayBundle', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.doUnmock('@/lib/adapters/saint')
  })

  it('returns every section for a date', async () => {
    const { getTodayBundle } = await import('@/lib/today')
    const { bundle, failed } = await getTodayBundle(new Date(2026, 11, 25))
    expect(failed).toEqual([])
    expect(bundle.liturgical.date).toBe('2026-12-25')
    expect(bundle.readings.canDisplayFullText).toBe(false)
    expect(bundle.rosary.set).toBe('Joyful') // Dec 25, 2026 is a Friday, but the Christmas Octave is Joyful
    expect(bundle.devotions.novenas).toEqual([])
    expect(bundle.prayer.title.length).toBeGreaterThan(0)
  })

  it('replaces a section whose adapter throws with a fallback and reports it', async () => {
    vi.doMock('@/lib/adapters/saint', () => ({
      getByDate: async () => {
        throw new Error('upstream down')
      },
    }))
    const { getTodayBundle } = await import('@/lib/today')
    const { bundle, failed } = await getTodayBundle(new Date(2026, 11, 24))
    expect(failed).toEqual(['saint'])
    expect(bundle.saint).toEqual([])
    expect(bundle.liturgical.date).toBe('2026-12-24')
  })
})
