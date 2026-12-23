export const features = {
  sources: {
    liturgical: true,
    readings: true,
    saints: true,
    hours: true,
    history: true,
    quotes: true,
    catechism: true,
    novenas: true,
    news: true,
    // The two below use the paid Claude API (ANTHROPIC_API_KEY). They stay off so the site is free
    // of charge, even if a key is set; the free fallbacks do the work instead.
    // Parish finder: read Mass/confession times from parish websites with Claude, not ruleExtract.
    parishSchedules: false,
    // Readings: write a blurb with Claude for a citation not in data/readingBlurbs.json.
    aiBlurbs: false,
  },
  ui: {
    prayerIntentions: false,
    rssExport: true,
  },
}
