#!/usr/bin/env node
// Builds data/readings.json: the reading *citations* (never the text) for each day, read
// from USCCB's daily readings pages. The readings adapter uses this table when USCCB's
// bot check blocks the live request. Run it again (it resumes) to extend the table:
//
//   node scripts/harvest-readings.mjs 2027-01-01 2027-12-31
//
// It is slow on purpose: one request every few seconds, with longer pauses after a bot check.
// Needs Node 22.18+ (it imports the TypeScript parser directly).

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { parseReadingsPage, usccbReadingsUrl, isChallengePage } from '../lib/utils/usccb.ts'

// READINGS_OUT writes elsewhere (e.g. a scratch copy while a long run is going).
const OUT = process.env.READINGS_OUT ?? new URL('../data/readings.json', import.meta.url)
const BASE = 'https://bible.usccb.org'
const USER_AGENT = 'CatholicDailyHub/1.0 (daily Catholic calendar site)'
const PACE_MS = 3000
const RETRIES = 6

const [from, to] = process.argv.slice(2)
if (!/^\d{4}-\d{2}-\d{2}$/.test(from ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(to ?? '')) {
  console.error('usage: node scripts/harvest-readings.mjs YYYY-MM-DD YYYY-MM-DD')
  process.exit(1)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const table = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {}

function save() {
  // One line per day keeps the file small and its diffs readable.
  const lines = Object.entries(table)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, entry]) => `  ${JSON.stringify(date)}: ${JSON.stringify(entry)}`)
  writeFileSync(OUT, `{\n${lines.join(',\n')}\n}\n`)
}

/** The parsed page, null for a page that isn't there (404), or throws after repeated bot checks. */
async function page(url) {
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    if (attempt) await sleep(PACE_MS * 2 ** Math.min(attempt, 4))
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' } })
    const html = await res.text()
    if (res.status === 404) return null
    if (isChallengePage(html)) continue
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
    const parsed = parseReadingsPage(html, BASE)
    if (!parsed) throw new Error(`not a readings page: ${url}`)
    return parsed
  }
  throw new Error(`bot check every time for ${url}`)
}

let missing = 0
for (
  let d = new Date(`${from}T12:00:00`);
  d <= new Date(`${to}T12:00:00`);
  d.setDate(d.getDate() + 1)
) {
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  if (table[iso]) continue
  await sleep(PACE_MS)
  const url = usccbReadingsUrl(BASE, d)
  let entry
  try {
    entry = await page(url)
  } catch (err) {
    console.warn(`${iso}: ${err.message}`)
    continue
  }
  if (!entry) {
    console.log(`${iso}: not published yet`)
    if (++missing >= 7) break // a week of 404s: the end of what USCCB has published
    continue
  }
  missing = 0
  // Days with several Masses (Christmas) list them instead of readings: keep the Mass during the Day's.
  if (entry.refs.length === 0 && entry.alternatives?.length) {
    const main =
      entry.alternatives.find((a) => /during the day/i.test(a.title)) ?? entry.alternatives[0]
    await sleep(PACE_MS)
    const mass = await page(main.link).catch(() => null)
    if (mass) entry = { ...entry, refs: mass.refs, lectionary: mass.lectionary ?? entry.lectionary }
  }
  if (entry.refs.length === 0) {
    console.warn(`${iso}: no citations found`)
    continue
  }
  table[iso] = {
    title: entry.title,
    lectionary: entry.lectionary,
    refs: entry.refs,
    ...(entry.alternatives?.length ? { alternatives: entry.alternatives } : {}),
  }
  save()
  console.log(`${iso}: ${entry.title} (${entry.refs.length} citations)`)
}
save()
