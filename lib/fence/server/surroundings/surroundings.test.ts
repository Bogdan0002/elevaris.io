// npx -y tsx lib/fence/server/surroundings/surroundings.test.ts
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { localPlane, type GeoPoint } from '../../geo'
import { groundFt } from '../../property'
import type { XY } from '../../route'
import { INVENTED_SLOPE, INVENTED_UNEVEN } from '../../terrain-samples'
import { BadAnswer, type Fetch } from '../ask'
import { guard } from '../guard'
import { estimateRoof, type LaserPoint } from '../lidar'
import { fixtureLot } from '../lots/fixtures'
import { overtureFile, sortBuildings, type Footprint } from './buildings'
import { chosenBuildings, chosenTerrain, findSurroundings } from './index'
import { gridOver, readSamples, terrainFrom, usgs } from './terrain'

// Everything here is invented. Nothing in this file talks to a real service.
const quiet = console.error
const logged: string[] = []
console.error = (...parts: unknown[]) => { logged.push(parts.join(' ')) }
const near = (actual: number | null, expected: number, within = 1e-6) => assert.ok(actual !== null && Math.abs(actual - expected) <= within, `${actual} is not ${expected}`)
const box = (west: number, south: number, east: number, north: number): XY[] => [[west, south], [east, south], [east, north], [west, north]].map(([eastFt, northFt]) => ({ eastFt, northFt }))
const lot = box(-40, -61, 40, 61)
const at: GeoPoint = { longitude: -82.52, latitude: 27.72 }
const plane = localPlane(at)
const today = '2026-12-31'

async function main() {
  // The grid covers the lot, stays small and refuses a whole field
  const grid = gridOver(lot)!
  assert.ok(grid.columns <= 12 && grid.rows <= 12)
  assert.ok(grid.west <= -55 && grid.west + (grid.columns - 1) * grid.stepFt >= 55 && grid.south + (grid.rows - 1) * grid.stepFt >= 76)
  assert.equal(gridOver(box(0, 0, 3000, 3000)), null)
  assert.ok(gridOver(null)!.columns <= 12)
  const large = gridOver(box(0, 0, 1100, 900))!
  assert.ok(large.columns <= 12 && large.rows <= 12)

  // Answers from USGS: numbers as text, any order, gaps
  const small = { west: 0, south: 0, stepFt: 10, columns: 3, rows: 2 }
  const sample = (locationId: number, value: unknown, resolution = 1) => ({ locationId, value, resolution })
  const read = readSamples({ samples: [sample(5, '2.3048'), sample(0, '1'), sample(1, 1.3048), sample(2, '1'), sample(3, '1.0'), sample(4, 'NoData', 10)] }, 6)
  assert.deepEqual(read, { meters: [1, 1.3048, 1, 1, null, 2.3048], cellM: 10 })
  assert.throws(() => readSamples({ error: { code: 400 } }, 6), BadAnswer)
  assert.throws(() => readSamples({ samples: [sample(9, '1')] }, 6), BadAnswer)
  assert.equal(readSamples({ samples: [sample(0, '-9999'), sample(1, ''), sample(2, null)] }, 3).meters.filter((v) => v !== null).length, 0)
  assert.equal(terrainFrom(small, read.meters, 1, today), null, 'one of six missing is too much')
  const hill = terrainFrom(small, [1, 1.3048, 1, 1, 1.6096, 2.3048], 1, today)!
  near(hill.heightsFt[1], 1, 1e-9)
  near(hill.heightsFt[4], 2, 1e-9)
  near(hill.heightsFt[5], 1.3048 / 0.3048, 1e-9)
  assert.equal(Math.min(...hill.heightsFt), 0)
  assert.deepEqual([hill.source.datum, hill.source.resolution, hill.source.date], ['NAVD88', '1 m source grid, sampled every 10 ft', today])
  near(groundFt(hill, { eastFt: 5, northFt: 0 }), 0.5, 1e-9)
  const wide = { ...small, columns: 5, rows: 4 }
  const gap = terrainFrom(wide, Array.from({ length: 20 }, (_, i) => (i === 7 ? null : 3 + (i % 5) * 0.3048)), 1, today)!
  near(gap.heightsFt[7], 2, 1e-9)
  assert.match(gap.source.note!, /1 of 20 spots were missing/)
  const flat = terrainFrom(small, [4, 4.05, 4, 4.09, 4, 4], 1, today)!
  assert.match(flat.source.note!, /practically flat/)
  assert.match(flat.source.name, /Geological Survey/)

  // The question we send: one request, longitude first, from the south-west
  let sent = new URLSearchParams()
  let calls = 0
  const slope: Fetch = async (_url, init) => {
    calls++
    sent = new URLSearchParams(String(init?.body))
    const { points } = JSON.parse(sent.get('geometry')!) as { points: number[][] }
    return Response.json({ samples: points.map(([longitude, latitude], locationId) => sample(locationId, String(10 + plane.toFeet({ longitude, latitude }).northFt * 0.04 * 0.3048))) })
  }
  const own = () => guard({ waitMs: 1, timeoutMs: 200 })
  const ground = (await findSurroundings(at, lot, { terrain: usgs(slope), buildings: null, guard: own() })).terrain!
  assert.equal(calls, 1)
  assert.equal(JSON.parse(sent.get('geometry')!).spatialReference.wkid, 4326)
  near(groundFt(ground, { eastFt: 0, northFt: 50 }) - groundFt(ground, { eastFt: 0, northFt: 0 }), 2, 1e-4)
  near(groundFt(ground, { eastFt: 30, northFt: 0 }) - groundFt(ground, { eastFt: -30, northFt: 0 }), 0, 1e-4)
  assert.ok(!/-82\.|27\.7/.test(JSON.stringify(ground)))
  for (const broken of [async () => Response.json({ error: { code: 498 } }), async () => new Response('', { status: 500 }), async () => { throw new TypeError('no') }, () => new Promise<Response>(() => undefined)] as Fetch[]) assert.deepEqual(await findSurroundings(at, lot, { terrain: usgs(broken), buildings: null, guard: own() }), { house: null, others: [], terrain: null })

  // Buildings: the house is the clear main one. Heights stay unknown unless the data says them
  const print = (ring: XY[], more: Partial<Footprint> = {}): Footprint => ({ ring: ring.map(plane.toGeo), heightM: null, roofHeightM: null, roof: null, ...more })
  const source = { name: 'Invented' }
  const sorted = sortBuildings([print(box(24, 34, 34, 42)), print(box(-25, -33, 25, 1), { heightM: 5.4864, roofHeightM: 2.4384, roof: 'gable' }), print(box(60, -30, 100, 0))], at, lot, source)
  near(sorted.house!.ridgeFt, 18, 1e-9)
  near(sorted.house!.wallFt, 10, 1e-9)
  assert.equal(sorted.others.length, 1, 'the neighbor is left out')
  assert.deepEqual([sorted.others[0].wallFt, sorted.others[0].ridgeFt, sorted.others[0].roof], [null, null, null])
  const only = sortBuildings([print(box(-25, -33, 25, 1), { heightM: 5 })], at, lot, source).house!
  assert.equal(only.wallFt, null, 'a total height says nothing about the eaves')
  near(sortBuildings([print(box(-25, -33, 25, 1), { heightM: 3.048, roof: 'flat' })], at, lot, source).house!.wallFt, 10, 1e-9)
  const twins = [print(box(-35, 10, 0, 40)), print(box(5, 10, 38, 40))]
  assert.deepEqual([sortBuildings(twins, at, lot, source).house, sortBuildings(twins, at, lot, source).others.length], [null, 2], 'nobody knows which is the home')
  assert.ok(sortBuildings([print(box(-35, -10, 5, 20)), print(box(8, -10, 38, 20))], at, lot, source).house, 'the asked spot is inside one of them')
  assert.deepEqual(sortBuildings([], at, lot, source), { house: null, others: [] })

  // The script and the file it makes
  const folder = mkdtempSync(join(tmpdir(), 'fence-'))
  try {
    const feature = (ring: XY[], properties: object) => ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]].map((p) => { const geo = plane.toGeo(p); return [geo.longitude, geo.latitude] })] } })
    const [extract, clip] = [join(folder, 'extract.geojson'), join(folder, 'clip.json')]
    writeFileSync(extract, JSON.stringify({ type: 'FeatureCollection', features: [feature(box(-25, -33, 25, 1), { height: 6, roof_shape: 'hipped', names: { primary: 'SECRET' } }), feature(box(2000, 0, 2040, 40), {}), { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [0, 0] } }] }))
    const said = execFileSync('node', ['scripts/fence-buildings.mjs', '--in', extract, '--out', clip, '--release', '2026-12-16.0'], { encoding: 'utf8' })
    assert.match(said, /2 buildings written, 1 left out/)
    const { house, others } = await findSurroundings(at, lot, { terrain: null, buildings: overtureFile(clip) })
    assert.equal(house!.roof, 'hip')
    assert.deepEqual([house!.wallFt, others.length, house!.source.date], [null, 0, '2026-12-16'])
    assert.match(house!.source.note!, /OpenStreetMap contributors/)
    near(house!.ridgeFt, 6 / 0.3048, 1e-9)
    assert.deepEqual(await findSurroundings(at, lot, { terrain: null, buildings: overtureFile(join(folder, 'missing.json')) }), { house: null, others: [], terrain: null })
  } finally { rmSync(folder, { recursive: true }) }

  // Switches
  assert.deepEqual([chosenTerrain({}), chosenBuildings({}), chosenBuildings({ FENCE_BUILDINGS: 'file' }), chosenBuildings({ FENCE_BUILDINGS: 'fixture', NODE_ENV: 'production' })], [null, null, null, null])
  assert.deepEqual([chosenTerrain({ FENCE_TERRAIN: 'usgs' })?.id, chosenBuildings({ FENCE_BUILDINGS: 'fixture' })?.id], ['usgs', 'fixture'])

  // The route itself, without a database and without a real service
  process.env.FENCE_BUILDINGS = 'fixture'
  const { POST } = await import('../../../../app/api/fence/surroundings/route')
  const post = (input: unknown) => POST(new Request('http://localhost/api/fence/surroundings', { method: 'POST', headers: { host: 'localhost' }, body: JSON.stringify(input) }))
  const slug = 'mangrove-line-fence-tampa-demo'
  const answer = await (await post({ slug, ...fixtureLot('plain').at, lot })).json()
  assert.deepEqual([answer.house.ring.length, answer.others.length, answer.terrain], [4, 1, null])
  assert.equal((await (await post({ slug, ...fixtureLot('hole').at, lot })).json()).house, null, 'a missing house stays missing')
  assert.equal((await post({ slug, ...at, lot: [{ eastFt: 1e9, northFt: 0 }] })).status, 400)
  delete process.env.FENCE_BUILDINGS

  // Invented grounds
  near(groundFt(INVENTED_SLOPE, { eastFt: 0, northFt: 60 }) - groundFt(INVENTED_SLOPE, { eastFt: 0, northFt: 10 }), 2, 1e-9)
  assert.ok(groundFt(INVENTED_UNEVEN, { eastFt: 5, northFt: 60 }) - groundFt(INVENTED_UNEVEN, { eastFt: 45, northFt: 60 }) > 2, 'a dip in the back line')
  for (const terrain of [INVENTED_SLOPE, INVENTED_UNEVEN]) {
    assert.equal(terrain.heightsFt.length, terrain.columns * terrain.rows)
    assert.equal(Math.min(...terrain.heightsFt), 0)
    assert.match(`${terrain.source.name} ${terrain.source.note}`, /Invented.*Not a real yard/)
  }

  // Laser points on an invented gable roof: eaves at 10 ft, ridge at 18 ft, ground at 23 ft above the sea
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const footprint = box(0, 0, 50, 32)
  const cloud = (roof: (p: XY) => number, count = 1600): LaserPoint[] => [
    ...Array.from({ length: count }, () => { const p = { eastFt: random() * 50, northFt: random() * 32 }; return { ...p, heightFt: 23 + roof(p) + (random() - 0.5) * 0.3, kind: 6 } }),
    ...Array.from({ length: 400 }, () => ({ eastFt: random() * 80 - 15, northFt: random() * 62 - 15, heightFt: 23 + (random() - 0.5) * 0.4, kind: 2 })),
  ]
  const gable = (p: XY) => 18 - Math.abs(p.northFt - 16) * 0.5
  const clean = estimateRoof(cloud(gable), footprint)!
  near(clean.eaveFt, 10.4, 0.6)
  near(clean.ridgeFt, 18, 0.4)
  const messy = estimateRoof([
    ...cloud(gable),
    ...Array.from({ length: 500 }, () => ({ eastFt: random() * 20, northFt: random() * 32, heightFt: 23 + 25 + random() * 20, kind: 5 })),
    ...Array.from({ length: 12 }, () => ({ eastFt: random() * 50, northFt: random() * 32, heightFt: 23 + 45 + random() * 60, kind: 6 })),
  ], footprint)!
  near(messy.ridgeFt, clean.ridgeFt, 0.4)
  near(messy.eaveFt, clean.eaveFt, 0.4)
  near(estimateRoof(cloud(() => 11), footprint)!.eaveFt, 11, 0.3)
  const points = cloud(gable)
  assert.equal(estimateRoof(points.filter((p) => p.kind !== 2), footprint), null, 'no ground')
  assert.equal(estimateRoof(points.filter((p) => p.kind !== 6), footprint), null, 'no roof')
  assert.equal(estimateRoof(cloud(gable, 40), footprint), null, 'too few')
  assert.equal(estimateRoof(points.filter((p) => p.kind === 2 || p.eastFt < 25), footprint), null, 'half a roof')
  assert.equal(estimateRoof(cloud(() => random() * 30), footprint), null, 'no surface')
  assert.equal(estimateRoof(points.map((p) => (p.kind === 2 ? { ...p, heightFt: p.heightFt + p.eastFt * 0.2 } : p)), footprint), null, 'steep ground')

  assert.ok(logged.length > 3 && logged.every((entry) => !/\d{2}\.\d/.test(entry)), logged.join('\n'))
  console.error = quiet
  console.log('fence surroundings: all tests passed')
}
const awake = setInterval(() => undefined, 1000)
main().then(() => clearInterval(awake), (error) => { console.error = quiet; console.error(error); process.exit(1) })
