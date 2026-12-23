import { describe, expect, it } from 'vitest'
import { osmPageUrl } from '@/lib/parishes/osmLink'

describe('osmPageUrl', () => {
  it('links each kind of map entry to its own page', () => {
    expect(osmPageUrl('node-101')).toBe('https://www.openstreetmap.org/node/101')
    expect(osmPageUrl('way-1331226623')).toBe('https://www.openstreetmap.org/way/1331226623')
    expect(osmPageUrl('relation-7')).toBe('https://www.openstreetmap.org/relation/7')
  })

  it('gives no link for anything else, such as a damaged saved parish', () => {
    for (const id of ['', 'way-', 'way-1/../../x', 'user-1', 'way-1?x=1', ' way-1', 'way-1\n'])
      expect(osmPageUrl(id), JSON.stringify(id)).toBeNull()
  })
})
