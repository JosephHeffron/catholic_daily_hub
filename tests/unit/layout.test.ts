import { afterEach, describe, expect, it } from 'vitest'
import { HIDDEN_KEY, HIDE_SCRIPT, HIDEABLE_CARDS, hideCss, parseHidden } from '@/lib/layout/cards'

describe('hidden cards', () => {
  afterEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-hide')
  })

  it('keeps only known cards, in page order, without repeats', () => {
    expect(parseHidden(JSON.stringify(['quote', 'news', 'quote', 'readings', 7]))).toEqual([
      'news',
      'quote',
    ])
    expect(parseHidden(null)).toEqual([])
    expect(parseHidden('not json')).toEqual([])
    expect(parseHidden('{"news":true}')).toEqual([])
  })

  it('writes one rule per card', () => {
    const css = hideCss()
    expect(css).toContain('html[data-hide~="news"] [data-card="news"]{display:none}')
    expect(css.match(/display:none/g)).toHaveLength(HIDEABLE_CARDS.length)
  })

  it('the head script marks the stored cards on <html>, ignoring anything unknown', () => {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(['news', '"><script>', 'catechism']))
    new Function(HIDE_SCRIPT)()
    expect(document.documentElement.getAttribute('data-hide')).toBe('news catechism')
  })

  it('the head script does nothing without a choice or with bad data', () => {
    new Function(HIDE_SCRIPT)()
    expect(document.documentElement.hasAttribute('data-hide')).toBe(false)
    localStorage.setItem(HIDDEN_KEY, '{oops')
    new Function(HIDE_SCRIPT)()
    expect(document.documentElement.hasAttribute('data-hide')).toBe(false)
  })
})
