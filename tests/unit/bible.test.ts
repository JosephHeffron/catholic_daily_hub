import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BOOKS, adjacentChapter, bookBySlug, bookTitle, booksByGroup } from '@/lib/bible/books'
import { bibleHref, normalizeCitation, vulgatePsalm } from '@/lib/bible/cite'
import { parseLastRead } from '@/lib/bible/progress'
import { chapterText } from '@/lib/bible/text'

describe('Bible books', () => {
  it('are the 73 books of the Catholic canon, 46 Old Testament and 27 New', () => {
    expect(BOOKS).toHaveLength(73)
    expect(BOOKS.filter((b) => b.testament === 'old')).toHaveLength(46)
    const slugs = BOOKS.map((b) => b.slug)
    expect(new Set(slugs).size).toBe(73)
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(bookTitle(bookBySlug('sirach')!)).toBe('Sirach (Ecclesiasticus)')
    expect(booksByGroup('new').map((g) => g.group)).toEqual([
      'The Gospels',
      'The Acts of the Apostles',
      'The letters',
      'Revelation',
    ])
  })

  it('have one data file each, with every chapter and no empty verse', () => {
    const files = readdirSync('data/bible').filter((f) => f.endsWith('.json'))
    expect(files.sort()).toEqual(BOOKS.map((b) => `${b.slug}.json`).sort())
    let verses = 0
    for (const b of BOOKS) {
      const data = JSON.parse(readFileSync(`data/bible/${b.slug}.json`, 'utf8')) as {
        slug: string
        chapters: { verses: string[] }[]
      }
      expect(data.slug).toBe(b.slug)
      expect(data.chapters, b.slug).toHaveLength(b.chapters)
      for (const c of data.chapters) {
        expect(c.verses.length).toBeGreaterThan(0)
        for (const v of c.verses) {
          expect(v.trim()).toBe(v)
          expect(v).not.toMatch(/^\d|\*/)
        }
        verses += c.verses.length
      }
    }
    expect(verses).toBeGreaterThan(35_000)
  })

  it('hold the Douay–Rheims (Challoner) text', () => {
    expect(chapterText('genesis', 1)?.verses[0]).toBe(
      'In the beginning God created heaven and earth.',
    )
    expect(chapterText('john', 1)?.verses[0]).toBe(
      'In the beginning was the Word, and the Word was with God, and the Word was God.',
    )
    expect(chapterText('psalms', 22)?.verses[0]).toMatch(/The Lord ruleth me/)
    expect(chapterText('psalms', 50)?.verses).toHaveLength(21)
    expect(chapterText('matthew', 23)?.verses).toHaveLength(39)
    expect(chapterText('malachi', 4)?.verses).toHaveLength(6)
    expect(chapterText('esther', 16)?.verses.length).toBeGreaterThan(20)
    expect(chapterText('psalms', 118)?.headings?.['1']).toBe('ALEPH.')
    expect(chapterText('genesis', 51)).toBeNull()
  })

  it('step across books, and stop at the ends', () => {
    expect(adjacentChapter('lamentations', 5, 1)).toMatchObject({
      book: { slug: 'baruch' },
      chapter: 1,
    })
    expect(adjacentChapter('baruch', 1, -1)).toMatchObject({
      book: { slug: 'lamentations' },
      chapter: 5,
    })
    expect(adjacentChapter('genesis', 1, -1)).toBeNull()
    expect(adjacentChapter('revelation', 22, 1)).toBeNull()
  })
})

describe('bibleHref', () => {
  it('links a reading to its chapter and first verse', () => {
    expect(bibleHref('Isaiah 29:17-24')?.href).toBe('/bible/isaiah/29#v17')
    expect(bibleHref('1 Samuel 1:24-28')?.href).toBe('/bible/1-samuel/1#v24')
    expect(bibleHref('1 John 4:7-10')?.href).toBe('/bible/1-john/4#v7')
    expect(bibleHref('John 1:1-18')?.href).toBe('/bible/john/1')
    expect(bibleHref('Sirach 48:1-4, 9-11')?.href).toBe('/bible/sirach/48')
    expect(bibleHref('Song of Songs 2:8-14')?.href).toBe('/bible/song-of-songs/2#v8')
    expect(bibleHref('Mark 14:1-15:47')?.href).toBe('/bible/mark/14')
  })

  it('reads the forms USCCB writes irregularly', () => {
    expect(normalizeCitation('137:1-2, 3, 4-5, 6')).toBe('Psalm 137:1-2, 3, 4-5, 6')
    expect(bibleHref('137:1-2, 3, 4-5, 6')?.href).toBe('/bible/psalms/136')
    expect(normalizeCitation('Psalm103:1-2, 11-12, 19-20')).toBe('Psalm 103:1-2, 11-12, 19-20')
    expect(bibleHref('Psalm103:1-2, 11-12, 19-20')?.href).toBe('/bible/psalms/102')
    expect(bibleHref('Sirarch 5:1-8')?.href).toBe('/bible/sirach/5')
    // Esther's Greek additions: NABRE C:12-30 is Douay 14:1-19, C:1-11 is Douay 13:8-18.
    expect(normalizeCitation('Esther C:12, 14-16, 23-25')).toBe('Esther 14:1, 3-5, 12-14')
    expect(bibleHref('Esther C:12, 14-16, 23-25')?.href).toBe('/bible/esther/14')
    expect(bibleHref('Esther C:8-10')?.href).toBe('/bible/esther/13#v15')
    expect(normalizeCitation('Isaiah 7:10-14')).toBe('Isaiah 7:10-14')
    expect(normalizeCitation('1 John 4:7-10')).toBe('1 John 4:7-10')
  })

  it('maps the Psalms to the Douay–Rheims numbering, chapter only', () => {
    expect(bibleHref('Psalm 23:1-3a, 3b-4')?.href).toBe('/bible/psalms/22')
    expect(bibleHref('Psalm 1:1-2')?.href).toBe('/bible/psalms/1')
    expect(vulgatePsalm(10)).toBe(9)
    expect(vulgatePsalm(51)).toBe(50)
    expect(vulgatePsalm(116, 12)).toBe(115)
    expect(vulgatePsalm(116, 1)).toBe(114)
    expect(vulgatePsalm(147, 12)).toBe(147)
    expect(vulgatePsalm(147, 1)).toBe(146)
    expect(vulgatePsalm(150)).toBe(150)
  })

  it('maps Malachi 3:19–24 and Joel 3–4', () => {
    expect(bibleHref('Malachi 3:19-20a')?.href).toBe('/bible/malachi/4')
    expect(bibleHref('Malachi 3:23-24')?.href).toBe('/bible/malachi/4#v5')
    expect(bibleHref('Joel 3:1-5')?.href).toBe('/bible/joel/2#v28')
    expect(bibleHref('Joel 4:12-21')?.href).toBe('/bible/joel/3#v12')
  })

  it('gives null for what it cannot read', () => {
    expect(bibleHref('Esther D:1')).toBeNull()
    expect(bibleHref('Hezekiah 1:1')).toBeNull()
    expect(bibleHref('Genesis 51:1')).toBeNull()
  })
})

describe('parseLastRead', () => {
  it('accepts only a real chapter', () => {
    expect(parseLastRead('{"book":"lamentations","chapter":5}')).toEqual({
      book: 'lamentations',
      chapter: 5,
    })
    expect(parseLastRead('{"book":"lamentations","chapter":6}')).toBeNull()
    expect(parseLastRead('{"book":"nope","chapter":1}')).toBeNull()
    expect(parseLastRead('not json')).toBeNull()
    expect(parseLastRead(null)).toBeNull()
  })
})
