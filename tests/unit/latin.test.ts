import { describe, expect, it } from 'vitest'
import { LATIN_KINDS, LATIN_TEXTS, latinBySlug, latinSearchText } from '@/lib/utils/latin'

describe('Latin texts', () => {
  it('have unique, URL-safe slugs', () => {
    const slugs = LATIN_TEXTS.map((t) => t.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it.each(LATIN_TEXTS.map((t) => [t.slug, t] as const))('%s is complete', (_slug, t) => {
    expect(LATIN_KINDS.map((k) => k.kind)).toContain(t.kind)
    expect(t.title.length).toBeGreaterThan(2)
    expect(t.english.length).toBeGreaterThan(2)
    expect(t.note.length).toBeGreaterThan(20)
    expect(t.translation.length).toBeGreaterThan(5)
    expect(t.stanzas.length).toBeGreaterThan(0)
    for (const s of t.stanzas) {
      expect(s.la.length).toBeGreaterThan(0)
      expect(s.en.length).toBeGreaterThan(0)
      for (const line of [...s.la, ...s.en]) expect(line.trim()).toBe(line)
    }
  })

  it('cover every group, carols included', () => {
    expect(LATIN_KINDS.map((k) => k.kind)).toEqual(['mass', 'prayer', 'antiphon', 'hymn', 'carol'])
    for (const { kind } of LATIN_KINDS) expect(LATIN_TEXTS.some((t) => t.kind === kind)).toBe(true)
    expect(latinBySlug('puer-natus-in-bethlehem')?.kind).toBe('carol')
  })

  it('include the longer texts whole', () => {
    expect(latinBySlug('te-deum')?.stanzas[0].la[0]).toMatch(/^Te Deum laudamus/)
    expect(latinBySlug('stabat-mater')?.stanzas).toHaveLength(20)
    expect(latinBySlug('veni-sancte-spiritus')?.stanzas).toHaveLength(10)
  })

  it('include Puer natus with the owner’s English, verse by verse, and its refrain after the verses', () => {
    const puer = latinBySlug('puer-natus-in-bethlehem')!
    expect(puer.translation).toMatch(/site owner/)
    expect(puer.stanzas[0]).toEqual({
      la: ['Puer natus in Bethlehem, Alleluia.', 'Unde gaudet Jerusalem. Alleluia.'],
      en: [
        'A Child is born in Bethlehem, Alleluia',
        'Exult for joy, Jerusalem! Alleluia, Alleluia',
      ],
    })
    expect(puer.stanzas[1]).toMatchObject({
      refrain: true,
      la: ['In cordis jubilo, Christum natum adoremus,', 'Cum novo cantico'],
    })
    expect(puer.stanzas.filter((s) => s.refrain)).toHaveLength(15)
    expect(puer.stanzas.find((s) => s.la[0] === 'Puer natus est nobis')?.en).toHaveLength(4)
  })

  it('returns null for an unknown slug', () => {
    expect(latinBySlug('nope')).toBeNull()
  })

  it('search text covers both languages', () => {
    const t = latinSearchText(latinBySlug('salve-regina')!)
    expect(t).toMatch(/lacrimarum valle/)
    expect(t).toMatch(/valley of tears/)
  })

  it('never uses the modern copyrighted (ICEL) English', () => {
    const all = JSON.stringify(LATIN_TEXTS)
    for (const phrase of [
      'And with your spirit',
      'Lord God, heavenly King, O God, almighty Father',
      'you take away the sins of the world',
      'consubstantial with the Father',
      'Lord God of hosts. Heaven and earth are full of your glory',
      'that you should enter under my roof',
      'We lift them up to the Lord',
      'Go forth, the Mass is ended',
      'to you, my brothers and sisters',
      'behold him who takes away',
    ]) {
      expect(all).not.toContain(phrase)
    }
  })
})
