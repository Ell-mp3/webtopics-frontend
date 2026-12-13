import { describe, expect, it } from 'vitest'
import { isExternalHref } from '@/utils/externalLinks'

const page = 'https://emma.the-hivemind.be/webtopics/posts/kousen'
const base = '/webtopics/'

describe('isExternalHref', () => {
  it('treats other sites as external', () => {
    expect(isExternalHref('https://tweakers.net/nieuws', page, base)).toBe(true)
    expect(isExternalHref('https://www.youtube.com/watch?v=dQw4w9WgXcQ', page, base)).toBe(true)
    expect(isExternalHref('//example.com/x', page, base)).toBe(true)
  })

  it('keeps pages of the app in the same tab', () => {
    expect(isExternalHref('/webtopics/kaart', page, base)).toBe(false)
    expect(isExternalHref('/webtopics', page, base)).toBe(false)
    expect(isExternalHref('https://emma.the-hivemind.be/webtopics/lezer', page, base)).toBe(false)
    expect(isExternalHref('hallo-wereld', page, base)).toBe(false)
  })

  it('treats our own backend (RSS feed) as leaving the site', () => {
    expect(isExternalHref('/backend/webtopics/feed.xml', page, base)).toBe(true)
  })

  it('ignores anchors and non-web links', () => {
    expect(isExternalHref('#reacties', page, base)).toBe(false)
    expect(isExternalHref('mailto:emma@example.com', page, base)).toBe(false)
    expect(isExternalHref('tel:+3291234567', page, base)).toBe(false)
  })
})
