export const sources = {
  readingsBase: process.env.SOURCE_READINGS_BASE_URL || 'https://bible.usccb.org',
  hoursBase: process.env.SOURCE_HOURS_BASE_URL || 'https://universalis.com',
  /** The Vatican's English edition of the Catechism, linked from the catechism card. */
  catechism: 'https://www.vatican.va/archive/ENG0015/_INDEX.HTM',
}

/**
 * Catholic news feeds for the news card. Only headlines, dates and links are kept.
 * NCR's terms forbid unlicensed *commercial* use or monetization of its feeds: the site
 * is non-commercial; if that ever changes, license NCR's feed or remove it.
 */
export const newsFeeds = [
  { name: 'Vatican News', url: 'https://www.vaticannews.va/en.rss.xml' },
  { name: 'EWTN News', url: 'https://www.ewtnnews.com/rss' },
  { name: 'National Catholic Register', url: 'https://www.ncregister.com/feeds/general-news.xml' },
] as const
