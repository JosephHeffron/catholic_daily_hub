// Writes data/times/areas.json: for each diocese in data/times, the box its churches lie in
// ([south, west, north, east], in degrees) and how many there are. “Near me” uses it to load only
// the dioceses close by. Run it after changing data/times (tests/unit/timesTable.test.ts checks):
//
//   node scripts/times/areas.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const DIR = new URL('../../data/times/', import.meta.url)
const areas = {}
for (const file of readdirSync(DIR).sort()) {
  if (!file.endsWith('.json') || file === 'areas.json') continue
  const churches = JSON.parse(readFileSync(new URL(file, DIR), 'utf8'))
  const lats = churches.map((c) => c.lat)
  const lons = churches.map((c) => c.lon)
  areas[file.replace('.json', '')] = {
    box: [Math.min(...lats), Math.min(...lons), Math.max(...lats), Math.max(...lons)],
    churches: churches.length,
    withTimes: churches.filter((c) => c.masses?.length).length,
  }
}
const lines = Object.entries(areas).map(([slug, a]) => {
  const box = a.box.join(', ')
  return `  "${slug}": { "box": [${box}], "churches": ${a.churches}, "withTimes": ${a.withTimes} }`
})
writeFileSync(new URL('areas.json', DIR), `{\n${lines.join(',\n')}\n}\n`)
console.log(`${lines.length} dioceses`)
