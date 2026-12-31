/**
 * Makes the small building file that FENCE_BUILDINGS=file reads. It downloads nothing and has no key.
 *
 * 1. Get the area from Overture Maps yourself (needs Python, no account). For example the south of Tampa:
 *
 *      pip install overturemaps
 *      overturemaps download --bbox=-82.54,27.86,-82.44,27.95 -f geojson --type=building -o overture-buildings.geojson
 *
 * 2. Make the file. --release is the Overture release you downloaded, --bbox can cut it down further:
 *
 *      node scripts/fence-buildings.mjs --in overture-buildings.geojson --out fence-buildings.json --release 2026-12-16.0 [--bbox=-82.52,27.88,-82.48,27.92]
 *
 * 3. Set FENCE_BUILDINGS=file and FENCE_BUILDINGS_FILE to the path of fence-buildings.json. The server reads up to 40 MB,
 *    which is about 150,000 buildings.
 *
 * The data is © OpenStreetMap contributors, Overture Maps Foundation, under the Open Database License. The result is
 * under the same license. Keep it apart from customer data, and keep the credit on every page and PDF that shows it.
 */
import { createReadStream } from 'node:fs'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'

const { values } = parseArgs({ options: { in: { type: 'string' }, out: { type: 'string' }, release: { type: 'string' }, bbox: { type: 'string' } } })
if (!values.in || !values.out || !values.release) {
  console.error('Use: node scripts/fence-buildings.mjs --in extract.geojson --out fence-buildings.json --release 2026-12-16.0 [--bbox=west,south,east,north]')
  process.exit(1)
}
const box = values.bbox?.split(',').map(Number)
if (box && (box.length !== 4 || box.some((n) => !Number.isFinite(n)) || box[0] >= box[2] || box[1] >= box[3])) { console.error('--bbox needs west,south,east,north in degrees'); process.exit(1) }

/** A whole collection, or one feature per line as in geojsonseq. */
async function* features(path) {
  if ((await stat(path)).size < 400_000_000) {
    const text = await readFile(path, 'utf8')
    try {
      const all = JSON.parse(text)
      if (all?.type === 'FeatureCollection') { yield* all.features; return }
    } catch { /* one feature per line */ }
  }
  for await (const line of createInterface({ input: createReadStream(path, 'utf8') })) {
    const clean = line.replace(/^\u001e/, '').trim().replace(/,$/, '')
    if (clean.startsWith('{"type"') && clean.endsWith('}')) try { yield JSON.parse(clean) } catch { /* the first or last line of a collection */ }
  }
}

const number = (value) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : null)
const area = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return sum + (x - ring[0][0]) * (v - ring[0][1]) - (u - ring[0][0]) * (y - ring[0][1]) }, 0))
const buildings = []
let skipped = 0
for await (const feature of features(values.in)) {
  const { type, coordinates } = feature.geometry ?? {}
  const outer = type === 'Polygon' ? coordinates[0] : type === 'MultiPolygon' ? coordinates.map((part) => part[0]).sort((a, b) => area(b) - area(a))[0] : null
  const p = feature.properties ?? {}
  if (!outer || outer.length < 4 || outer.length > 2000 || p.is_underground) { skipped++; continue }
  if (box && !outer.some(([x, y]) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3])) { skipped++; continue }
  // Only the shape and the heights. Names, addresses and sources of single buildings stay behind.
  buildings.push({ ring: outer.slice(0, -1).map(([x, y]) => [Number(x.toFixed(7)), Number(y.toFixed(7))]), height: number(p.height), roofHeight: number(p.roof_height), roofShape: typeof p.roof_shape === 'string' ? p.roof_shape : null })
}
if (!buildings.length) { console.error('No buildings found. Is this the GeoJSON of --type=building, and does the box match?'); process.exit(1) }
await writeFile(values.out, JSON.stringify({ license: 'ODbL 1.0. © OpenStreetMap contributors, Overture Maps Foundation.', release: values.release, made: new Date().toISOString().slice(0, 10), buildings }))
const some = (key) => `${Math.round((100 * buildings.filter((b) => b[key] !== null).length) / buildings.length)}%`
console.log(`${buildings.length} buildings written, ${skipped} left out. Height known for ${some('height')}, roof height for ${some('roofHeight')}, roof shape for ${some('roofShape')}.`)
