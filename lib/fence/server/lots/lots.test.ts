// npx -y tsx lib/fence/server/lots/lots.test.ts
import assert from 'node:assert/strict'
import { localPlane, type GeoPoint } from '../../geo'
import type { LotAnswer } from '../../property'
import { signedArea } from '../../route'
import { suggestRoute } from '../../suggest'
import { BadAnswer, Busy, type Fetch } from '../ask'
import { callerLimit, guard, Refused } from '../guard'
import { findLot } from './index'
import { inHillsborough } from './county'
import { LOT_FIXTURES, fixtureLot } from './fixtures'
import { chosenProvider, fixture, hillsborough, regrid, type LotProvider } from './providers'
import { readLots, readShapes } from './shapes'

// All shapes here are invented. Nothing in this file talks to a real service.
const quiet = console.error
const logged: string[] = []
console.error = (...parts: unknown[]) => { logged.push(parts.join(' ')) }
const provider = fixture()
const ask = (name: string) => findLot(fixtureLot(name).at, { provider, guard: guard({ again: (error) => error instanceof Busy, waitMs: 1 }) })
const found = (answer: LotAnswer) => { assert.equal(answer.status, 'found', JSON.stringify(answer)); return (answer as Extract<LotAnswer, { status: 'found' }>).lot }
const near = (actual: number, expected: number, within = 0.02) => assert.ok(Math.abs(actual - expected) <= within, `${actual} is not ${expected}`)

async function main() {
  // Deadlines alone don't keep a program running, and without this it would end in the middle of a test.
  const awake = setInterval(() => undefined, 1000)
  // The usual lots, in feet around the asked spot
  const plain = found(await ask('plain'))
  assert.equal(plain.ring.length, 4, 'the first corner is not repeated')
  assert.ok(signedArea(plain.ring) > 0, 'counterclockwise')
  near(signedArea(plain.ring), 80 * 122, 2)
  for (const p of plain.ring) { near(Math.abs(p.eastFt), 40); near(Math.abs(p.northFt), 61) }
  near(signedArea(found(await ask('rotated')).ring), 80 * 122, 5)
  assert.equal(found(await ask('flag')).ring.length, 6)
  assert.equal(found(await ask('corner')).ring.length, 8)
  const hole = found(await ask('hole'))
  assert.deepEqual([hole.ring.length, hole.holes.length], [4, 1])
  const line = suggestRoute({ lot: plain, house: null, street: plain.ring.findIndex((p, i) => p.northFt < -60 && plain.ring[(i + 1) % 4].northFt < -60), choice: 'backyard', startFt: 62, otherStreets: [] })
  assert.ok(line.ok)

  // Everything that is not one clear lot
  const condo = await ask('condo stack')
  assert.equal(condo.status, 'several')
  assert.equal(condo.status === 'several' && condo.lots.length, 1, 'six units on the same land are one outline')
  const shared = await ask('on the shared line')
  assert.equal(shared.status === 'several' && shared.lots.length, 2, 'nobody picks a side for them')
  for (const [name, status] of [['two parts', 'unusual'], ['on the street line', 'road'], ['street', 'road'], ['nothing around', 'none'], ['service down', 'unavailable']] as const) assert.equal((await ask(name)).status, status, name)
  assert.equal((await findLot({ longitude: -82.46, latitude: 27.95 }, { provider: null })).status, 'unavailable', 'switched off')

  // No answer says where on earth it is
  for (const item of LOT_FIXTURES) assert.ok(!/-82\.|27\.7/.test(JSON.stringify(await ask(item.name))), item.name)

  // The county line
  const places: [string, number, number, string][] = [['downtown Tampa', -82.4572, 27.9478, 'yes'], ['Plant City', -82.12, 28.015, 'yes'], ['Ruskin', -82.43, 27.72, 'yes'], ['downtown St. Petersburg', -82.64, 27.771, 'no'], ['Lakeland', -81.95, 28.04, 'no'], ['Bradenton', -82.57, 27.49, 'no'], ['Wesley Chapel', -82.33, 28.24, 'no'], ['Copenhagen', 12.57, 55.68, 'no']]
  for (const [name, longitude, latitude, covered] of places) assert.equal(inHillsborough({ longitude, latitude }), covered, name)
  assert.equal(inHillsborough({ longitude: -82.3, latitude: 28.1716 }), 'border')

  // The county adapter against answers we make up
  const at: GeoPoint = { longitude: -82.3, latitude: 27.9 }
  const plane = localPlane(at)
  const ring = (points: number[][]) => [...points, points[0]].map(([eastFt, northFt]) => { const geo = plane.toGeo({ eastFt, northFt }); return [geo.longitude, geo.latitude] })
  const square = ring([[-40, -60], [40, -60], [40, 60], [-40, 60]])
  const feature = (geometry: unknown, properties: unknown = {}) => ({ type: 'FeatureCollection', features: [{ type: 'Feature', properties, geometry }] })
  const calls: { url: string; body: URLSearchParams }[] = []
  const reply = (...answers: (unknown | (() => Promise<Response>))[]): Fetch => { calls.length = 0; return async (url, init) => {
    calls.push({ url: String(url), body: new URLSearchParams(String(init?.body ?? '')) })
    const answer = answers[Math.min(calls.length, answers.length) - 1]
    return typeof answer === 'function' ? answer() : new Response(JSON.stringify(answer), { status: 200 })
  } }
  const lookup = (make: (send: Fetch) => LotProvider, send: Fetch, limits = {}) => findLot(at, { provider: make(send), guard: guard({ again: (error) => error instanceof Busy, waitMs: 1, ...limits }) })

  const lot = found(await lookup(hillsborough, reply(feature({ type: 'Polygon', coordinates: [square] }, { OWNER: 'NOBODY' }))))
  assert.ok(!JSON.stringify(lot).includes('NOBODY'), 'an owner name is dropped even when a service sends one')
  assert.match(lot.source.note!, /not a survey/)
  assert.equal(calls.length, 1)
  const [{ url, body }] = calls
  assert.ok(!url.includes('-82.3'), 'the spot is not in the address')
  assert.deepEqual(Object.fromEntries(body), { geometry: '-82.3,27.9', inSR: '4326', geometryType: 'esriGeometryPoint', spatialRel: 'esriSpatialRelIntersects', units: 'esriSRUnit_Foot', distance: '1', returnGeometry: 'true', outSR: '4326', outFields: '', resultRecordCount: '12', f: 'geojson' })

  // An error inside a normal answer: the other format gets a chance, then it is over
  const failure = { error: { code: 400, message: 'Cannot perform query' } }
  const hidden = found(await lookup(hillsborough, reply(failure, { features: [{ geometry: { rings: [[...square].reverse(), ring([[10, 10], [20, 10], [20, 20], [10, 20]])] } }] })))
  assert.deepEqual([calls.map((call) => call.body.get('f')), hidden.holes.length], [['geojson', 'json'], 1])
  assert.equal((await lookup(hillsborough, reply(failure, failure))).status, 'unavailable')
  assert.equal(calls.length, 2, 'no endless tries')

  // Answers that look fine and are not
  const swapped = square.map(([x, y]) => [y, x])
  const statePlane = [[505000, 1310000], [505080, 1310000], [505080, 1310120], [505000, 1310120], [505000, 1310000]]
  const bad: [string, unknown][] = [
    ['swapped coordinates', feature({ type: 'Polygon', coordinates: [swapped] })],
    ['state plane feet', feature({ type: 'Polygon', coordinates: [statePlane] })],
    ['a point', feature({ type: 'Point', coordinates: [-82.3, 27.9] })],
    ['text for numbers', feature({ type: 'Polygon', coordinates: [square.map(([x, y]) => [String(x), String(y)])] })],
    ['two corners', feature({ type: 'Polygon', coordinates: [square.slice(0, 2)] })],
    ['no shape', feature(null)],
    ['a list', []],
    ['nothing', null],
    ['a web page', async () => new Response('<html>Sign in</html>', { status: 200 })],
    ['too big', async () => new Response('[]', { status: 200, headers: { 'content-length': '99000000' } })],
    ['too many corners', feature({ type: 'Polygon', coordinates: [Array.from({ length: 4000 }, () => square[0])] })],
  ]
  for (const [name, answer] of bad) assert.equal((await lookup(hillsborough, reply(answer, answer))).status, 'unavailable', name)

  const bay = ring([[-30000, -30000], [30000, -30000], [30000, 30000], [-30000, 30000]])
  assert.equal((await lookup(hillsborough, reply(feature({ type: 'Polygon', coordinates: [bay] })))).status, 'unusual', 'one record can cover half the bay')

  // A street next to lots, and nothing at all
  assert.equal((await lookup(hillsborough, reply({ type: 'FeatureCollection', features: [] }, { count: 2 }))).status, 'road')
  assert.equal(calls[1].body.get('returnCountOnly'), 'true', 'the second question asks for a number, not for the nearest lot')
  assert.equal((await lookup(hillsborough, reply({ type: 'FeatureCollection', features: [] }, { count: 0 }))).status, 'none')

  // A dropped connection gets one more try, a refusal does not
  const down = async () => { throw new TypeError('fetch failed') }
  assert.equal((await lookup(hillsborough, reply(down, feature({ type: 'Polygon', coordinates: [square] })))).status, 'found')
  assert.equal((await lookup(hillsborough, reply(down, down, feature({ type: 'Polygon', coordinates: [square] })))).status, 'unavailable')
  assert.equal(calls.length, 2)
  assert.equal((await lookup(hillsborough, reply(async () => new Response('', { status: 503 }), async () => new Response('', { status: 503 })))).status, 'unavailable')

  // Slow: gives up in time, for both tries together
  const never = () => new Promise<Response>(() => undefined)
  const began = Date.now()
  assert.equal((await lookup(hillsborough, reply(never), { timeoutMs: 60 })).status, 'unavailable')
  assert.ok(Date.now() - began < 1000)
  const visitor = new AbortController()
  const gone = findLot(at, { provider: hillsborough(reply(never)), guard: guard(), signal: visitor.signal })
  visitor.abort()
  assert.equal((await gone).status, 'unavailable')

  // Rest after repeated failures, then try again. Only so many at once
  let now = 0
  const resting = guard({ failures: 2, restMs: 1000, now: () => now })
  const fail = () => resting.run(async () => { throw new Error('down') })
  await assert.rejects(fail, /down/)
  await assert.rejects(fail, /down/)
  let asked = 0
  await assert.rejects(resting.run(async () => { asked++ }), Refused)
  assert.equal(asked, 0, 'the service is left alone')
  now = 1001
  assert.equal(await resting.run(async () => 'back'), 'back')
  const small = guard({ atOnce: 1 })
  let release = () => {}
  const first = small.run(() => new Promise<void>((resolve) => { release = resolve }))
  await assert.rejects(small.run(async () => 1), Refused)
  release()
  await first
  assert.equal(await small.run(async () => 1), 1)

  // Limit per caller
  const may = callerLimit(2, 1000, () => now)
  assert.deepEqual([may('a'), may('a'), may('a'), may('b')], [true, true, false, true])
  now += 1001
  assert.equal(may('a'), true)

  // Regrid: read from its documentation, tested with an invented answer
  const other = found(await lookup((send) => regrid('test-token', send), reply({ parcels: feature({ type: 'Polygon', coordinates: [square] }, { fields: { owner: 'NOBODY' } }) })))
  assert.ok(!JSON.stringify(other).includes('NOBODY'))
  assert.equal((await lookup((send) => regrid('test-token', send), reply({ parcels: { type: 'FeatureCollection', features: [] } }))).status, 'none')
  assert.equal(calls.length, 1, 'no second paid question')

  // Switches
  assert.equal(chosenProvider({}), null)
  assert.equal(chosenProvider({ FENCE_LOTS: 'yes' }), null)
  assert.equal(chosenProvider({ FENCE_LOTS: 'hillsborough' })?.id, 'hillsborough')
  assert.equal(chosenProvider({ FENCE_LOTS: 'regrid' }), null, 'no token, no Regrid')
  assert.equal(chosenProvider({ FENCE_LOTS: 'fixture' })?.id, 'fixture')
  assert.equal(chosenProvider({ FENCE_LOTS: 'fixture', NODE_ENV: 'production' }), null, 'made-up lots never reach a visitor')

  // Shapes on their own
  assert.throws(() => readShapes(failure), BadAnswer)
  assert.deepEqual(readShapes({ features: [] }), [])
  assert.equal(readLots([], at, { name: 'x' }), null)
  const inHole = readShapes(feature({ type: 'Polygon', coordinates: [square, ring([[-10, -10], [10, -10], [10, 10], [-10, 10]])] }))
  assert.equal(readLots(inHole, at, { name: 'x' }), null, 'standing in the hole is not standing on the lot')

  // The route itself, without a database
  process.env.FENCE_LOTS = 'fixture'
  const { POST } = await import('../../../../app/api/fence/lot/route')
  const post = (input: unknown, headers: Record<string, string> = {}) => POST(new Request('http://localhost/api/fence/lot', { method: 'POST', headers: { host: 'localhost', ...headers }, body: JSON.stringify(input) }))
  const slug = 'mangrove-line-fence-tampa-demo'
  const good = await post({ slug, ...fixtureLot('plain').at })
  assert.deepEqual([good.status, good.headers.get('cache-control')], [200, 'no-store'])
  assert.equal(found(await good.json()).ring.length, 4)
  assert.deepEqual(await (await post({ slug, longitude: -80, latitude: 25 })).json(), { status: 'outside' })
  assert.equal((await post({ slug, longitude: 999, latitude: 1 })).status, 400)
  assert.equal((await post({ slug: 'somebody-else', ...at })).status >= 400, true)
  assert.equal((await post({ slug, ...at }, { origin: 'https://example.com' })).status, 403)
  delete process.env.FENCE_LOTS
  assert.equal(found(await (await post({ slug, ...fixtureLot('plain').at })).json()).source.name, 'Invented test lot', 'the made-up company needs no switch')
  process.env.FENCE_COUNTY_ADDRESS = 'on'
  assert.deepEqual(await (await post({ slug, ...at })).json(), { status: 'unavailable' }, 'off until the owner turns it on')
  delete process.env.FENCE_COUNTY_ADDRESS
  let last = 200
  for (let i = 0; i < 12; i++) last = (await post({ slug, ...at })).status
  assert.equal(last, 429)

  // Failures are logged by kind, never with the place
  assert.ok(logged.length > 5)
  assert.ok(logged.every((entry) => !/\d{2}\.\d/.test(entry)), logged.join('\n'))
  clearInterval(awake)
  console.error = quiet
  console.log('fence lots: all tests passed')
}
main().catch((error) => { console.error = quiet; console.error(error); process.exit(1) })
