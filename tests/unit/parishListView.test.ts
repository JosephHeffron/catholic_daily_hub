import { describe, expect, it } from 'vitest'
import { matchesName, viewParishes } from '@/lib/parishes/listView'
import type { Parish } from '@/lib/parishes/types'

const p = (name: string, distanceMiles: number, aka?: string[]): Parish => ({
  id: `node-${name}`,
  name,
  lat: 0,
  lon: 0,
  distanceMiles,
  aka,
})

const list = [
  p('Saint Peter in Chains Cathedral', 1.9),
  p('St. Monica–St. George', 0.8, ['Uptown Catholic']),
  p('Holy Name Church', 2.4),
  p('Sts. Peter and Paul', 5),
  p('San José Mission', 3.1),
]

describe('matchesName', () => {
  it('ignores case, accents and punctuation, and reads St as Saint', () => {
    expect(matchesName(list[0], 'st peter')).toBe(true)
    expect(matchesName(list[0], 'ST. PETER CHAINS')).toBe(true)
    expect(matchesName(list[1], 'saint monica')).toBe(true)
    expect(matchesName(list[3], 'saints peter')).toBe(true)
    expect(matchesName(list[4], 'jose')).toBe(true)
  })

  it('matches other names too', () => {
    expect(matchesName(list[1], 'uptown')).toBe(true)
  })

  it('needs every word, and an empty filter keeps everything', () => {
    expect(matchesName(list[2], 'holy cross')).toBe(false)
    expect(matchesName(list[2], '  ')).toBe(true)
  })
})

describe('viewParishes', () => {
  it('sorts nearest first by default, and A–Z by name on request', () => {
    expect(viewParishes(list, '', 'distance').map((x) => x.distanceMiles)).toEqual([
      0.8, 1.9, 2.4, 3.1, 5,
    ])
    expect(viewParishes(list, '', 'name').map((x) => x.name)).toEqual([
      'Holy Name Church',
      // St. and Saint sort together.
      'St. Monica–St. George',
      'Saint Peter in Chains Cathedral',
      'Sts. Peter and Paul',
      'San José Mission',
    ])
  })

  it('filters, then sorts, without changing the list it was given', () => {
    const copy = [...list]
    expect(viewParishes(list, 'peter', 'distance').map((x) => x.distanceMiles)).toEqual([1.9, 5])
    expect(list).toEqual(copy)
  })
})
