// npx -y tsx lib/fence/server/address/address.test.ts
import assert from 'node:assert/strict'
import { mangroveLine } from '../../business'
import { localPlane } from '../../geo'
import { insideRing } from '../../suggest'
import { guard } from '../guard'
import { fixtureLot } from '../lots/fixtures'
import { readLots, readShapes } from '../lots/shapes'
import { findAddresses } from '.'
import { rank, searchAddresses, whereFor, type AddressMatch } from './county'
import { FIXTURE_SOURCE, searchFixture } from './fixture'
import { readAddress, splitUnit } from './normalize'
import { insidePoint, parcelWhere, searchParcels } from './parcels'

const read = (raw: string) => readAddress(raw)!
const has = (raw: string, street: string) => assert.ok(read(raw).streets.includes(street), `${raw}: ${read(raw).streets.join(' | ')}`)

async function main() {
  // Spelling
  has('100 sample fern street', 'SAMPLE FERN ST')
  has('100  North   Sample Avenue', 'N SAMPLE AVE')
  has('100 n. sample ave.', 'N SAMPLE AVE')
  has('100 North Bay Road', 'NORTH BAY RD')
  has('100 Sample Drive Southeast', 'SAMPLE DR SE')
  has('100 Sample Boulev', 'SAMPLE BLVD')
  has('100 Spring Lake', 'SPRING LAKE')
  has('100 Seventh Avenue', '7TH AVE')
  has('100 Second Street', 'SECOND ST')
  has('100 E 7 Ave', 'E 7TH AVE')
  has('100 22 St', '22ND ST')
  has('100 111 St', '111TH ST')
  has('100 St. Sample Ct', 'SAINT SAMPLE CT')
  has('100 N US Hwy 301', 'N US HIGHWAY 301')
  has('100 US 41', 'US HIGHWAY 41')
  has('100 E SR 60', 'E STATE ROAD 60')
  has("100 O'Sample Ln", 'OSAMPLE LN')
  assert.deepEqual({ ...read('100 Sample Fern Way, Apt 4, Tampa, FL 33602-1234, USA'), streets: [] }, { number: '100', streets: [], moved: [], unit: '4', city: 'TAMPA', zip: '33602' })
  assert.deepEqual(read('100 Sample Fern Way Plant City Florida 33563'), { number: '100', streets: ['SAMPLE FERN WAY'], moved: [], unit: '', city: 'PLANT CITY', zip: '33563' })
  assert.deepEqual(read('100 Sample Fern Way, Elsewhere').streets, ['SAMPLE FERN WAY'])
  assert.deepEqual(read('100, Sample Fern Way').streets, ['SAMPLE FERN WAY'])
  for (const unit of ['#4', '# 4', 'Apt 4', 'apt. #4', 'Unit 4', 'APT4', 'Suite 4']) assert.equal(read(`100 Sample Fern Way ${unit}`).unit, '4', unit)
  has('100 Old Stewart', 'OLD STEWART')
  has('100 N Florida', 'N FLORIDA')
  has('100 N Tampa', 'N TAMPA')
  for (const short of ['', '100', '100 N', '100 F', 'Sample Fern Way', '7th Ave', '33602', "' OR 1=1", '100 %%__', '100 é']) assert.equal(readAddress(short), null, short)

  has('100 MLK Blvd', 'DR MARTIN LUTHER KING JR BLVD')
  has('100 W MLK Jr. Boulevard', 'W DR MARTIN LUTHER KING JR BLVD')
  has('100 East Martin Luther King Blvd', 'E DR MARTIN LUTHER KING JR BLVD')
  has('100 Dr. Martin Luther King Jr Blvd', 'DR MARTIN LUTHER KING JR BLVD')
  for (const [raw, street] of [['100 Sample Blvd E', 'E SAMPLE BLVD'], ['100 Sample Boulevard East', 'E SAMPLE BLVD'], ['100 SE Sample Drive', 'SAMPLE DR SE'], ['100 W Sample Plaza', 'SAMPLE PLZ'], ['100 Sample Plaza W', 'SAMPLE PLZ']]) assert.ok(read(raw).moved.includes(street), raw)
  assert.deepEqual(splitUnit('100 SAMPLE ST # 12'), { line: '100 SAMPLE ST', unit: '12' })
  assert.deepEqual(splitUnit('100 SAMPLE ST 1204'), { line: '100 SAMPLE ST', unit: '1204' })
  assert.deepEqual(splitUnit('100 E SAMPLE BLVD UNIT B'), { line: '100 E SAMPLE BLVD', unit: 'B' })
  for (const road of ['100 N US HWY 301', '100 STATE RD 60', '100 E SR 60', '100 SAMPLE ST', '100 SAMPLE DR SE']) assert.deepEqual(splitUnit(road), { line: road, unit: '' })

  // Nothing typed can leave its quotes or bring its own wildcard
  for (const attack of ["100 Fern' OR 1=1 --", "100 Fern'; DROP TABLE x", '100 Fern%', '100 Fe_n\\', "100 Fern’ OR ''=''", '100 Fern\u0000 /* x */', "100 Fern, Apt 4' OR '1'='1", '100 Fern\nWay" ) OR (1=1']) {
    const where = whereFor(read(attack))
    const values = where.match(/'[^']*'/g)!
    assert.equal(where.split("'").length - 1, values.length * 2, attack)
    for (const value of values.slice(2)) assert.match(value, /^'(?:\d+ (?:__? )?[A-Z0-9 -]+%|[A-Z0-9-]+)'$/, attack)
    assert.match(where.replace(/'[^']*'/g, '?'), /^STATUS = \? AND POINTTYPE <> \? AND \((?:FULLADDR LIKE \?(?: OR )?)+\)(?: AND \(UNITID = \? OR UNITID IS NULL\))?$/, attack)
    const parcels = parcelWhere(read(attack))
    for (const value of parcels.match(/'[^']*'/g)!) assert.match(value, /^'(?:\d+ (?:__? )?[A-Z0-9 -]+%|%[A-Z0-9-]+)'$/, attack)
    assert.match(parcels.replace(/'[^']*'/g, '?'), /^\((?:SITE_ADDR LIKE \?(?: OR )?)+\)(?: AND SITE_ADDR LIKE \?)?$/, attack)
  }
  assert.ok(whereFor(read('100 Sample Fern Way')).includes("LIKE '100 _ SAMPLE FERN WAY%'"), 'a missing direction is found')
  assert.ok(!whereFor(read('100 N Sample Fern Way')).includes('_'))

  // The county, played by a function
  const feature = (id: number, FULLADDR: unknown, more: Record<string, unknown> = {}, x: unknown = -82.4, y: unknown = 27.9) => ({ attributes: { OBJECTID: id, FULLADDR, UNITTYPE: null, UNITID: null, POSTALCOMM: 'Tampa', ZIP: '33602', ...more }, geometry: { x, y } })
  const calls: { url: string; body: URLSearchParams }[] = []
  const county = (...answers: (unknown | Response | Error)[]) => (async (url: string, init: RequestInit) => {
    calls.push({ url, body: init.body as URLSearchParams })
    const next = answers.length > 1 ? answers.shift() : answers[0]
    if (next instanceof Error) throw next
    return next instanceof Response ? next : Response.json(next)
  }) as unknown as typeof fetch
  const quick = () => guard({ timeoutMs: 60, waitMs: 1, again: (error) => error instanceof Error && error.constructor.name === 'Busy' })
  const search = (query: string, ...answers: unknown[]) => { calls.length = 0; return searchAddresses(query, { send: county(...answers), gate: quick() }) }

  const units = await search('100 sample fern way', { features: [
    feature(1, '100 Sample Fern Way', { UNITTYPE: 'Apt', UNITID: '10' }), feature(2, '100 Sample Fernwood Dr'), feature(3, '100 Sample Fern Way', { UNITTYPE: 'Apt', UNITID: '2' }),
    feature(4, '1000 Sample Fern Way'), feature(5, '100 Sample Fern Way'), feature(6, '100 Sample Fern Way'), feature(7, '100 Sample Fern Way', { UNITTYPE: null, UNITID: 'B' }),
  ] })
  assert.deepEqual(units.map((match) => [match.line, match.unit]), [
    ['100 Sample Fern Way', undefined], ['100 Sample Fern Way', 'Apt 2'], ['100 Sample Fern Way', 'Apt 10'], ['100 Sample Fern Way', 'Unit B'], ['100 Sample Fernwood Dr', undefined], ['1000 Sample Fern Way', undefined],
  ])
  assert.deepEqual(units[0], { id: '5', line: '100 Sample Fern Way', city: 'Tampa', zip: '33602', longitude: -82.4, latitude: 27.9 })
  assert.ok(!calls[0].url.includes('?') && !/sample/i.test(calls[0].url), 'the address is not in the URL')
  assert.equal(calls[0].body.get('outFields'), 'OBJECTID,FULLADDR,UNITTYPE,UNITID,POSTALCOMM,ZIP')
  assert.equal(calls[0].body.get('outSR'), '4326')

  const many = Array.from({ length: 30 }, (_, i) => feature(i, '100 Sample Fern Way', { UNITTYPE: 'Apt', UNITID: String(i + 1) }))
  const picked = await search('100 Sample Fern Way #17', { features: many })
  assert.deepEqual([picked.length, picked[0].unit], [6, 'Apt 17'])
  await search('100 Sample Fern Way #99', { features: [] }, { features: [feature(1, '100 Sample Fern Way')] })
  assert.deepEqual(calls.map(({ body }) => body.get('where')!.includes('UNITID')), [true, false], 'an unknown unit still finds the building')

  const same = (zip: string, city: string): AddressMatch => ({ id: zip, line: '100 Sample Fern Way', city, zip, longitude: -82.4, latitude: 27.9 })
  assert.equal(rank([same('33510', 'Brandon'), same('33602', 'Tampa')], read('100 Sample Fern Way 33602'))[0].zip, '33602')
  assert.equal(rank([same('33510', 'Brandon'), same('33602', 'Tampa')], read('100 Sample Fern Way, Tampa'))[0].zip, '33602')

  // Outside the county, broken numbers and broken records are dropped, the rest stays
  const odd = await search('100 Sample Fern Way', { features: [
    feature(1, '100 Sample Fern Way', {}, -81.9), feature(2, '100 Sample Fern Way', {}, -82.4, 28.5), feature(3, '100 Sample Fern Way', {}, 'NaN'), feature(4, '100 Sample Fern Way', {}, null), feature(5, null), null, 7, {},
    { attributes: { FULLADDR: '100 Sample Fern Way' } }, feature(6, '100 Sample Fern Way', { POSTALCOMM: null, ZIP: null }),
  ] })
  assert.deepEqual(odd, [{ id: '6', line: '100 Sample Fern Way', city: '', zip: '', longitude: -82.4, latitude: 27.9 }])

  // Trouble is never an empty list
  const fern = '100 Sample Fern Way'
  for (const bad of [{}, { features: 'x' }, null, [], new Response('<html>'), new Response('x'.repeat(300_000)), new Response(null, { status: 404 }), { error: { code: 400 } }]) {
    await assert.rejects(search(fern, bad))
    assert.equal(calls.length, 1, 'a wrong answer is not asked for again')
  }
  for (const busy of [new Error('reset'), { error: { code: 503 } }]) {
    await assert.rejects(search(fern, busy))
    assert.equal(calls.length, 2, 'one more try and no more')
  }
  assert.equal((await search(fern, new Response(null, { status: 503 }), { features: [feature(1, fern)] })).length, 1)
  assert.deepEqual(await search(fern, { features: [] }), [])

  const silent = ((_: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason)))) as unknown as typeof fetch
  const started = Date.now()
  await assert.rejects(searchAddresses(fern, { send: silent, gate: quick() }), { name: 'TimeoutError' })
  assert.ok(Date.now() - started < 1000)
  const gone = new AbortController()
  const leaving = searchAddresses(fern, { send: silent, signal: gone.signal, gate: guard({ timeoutMs: 5000 }) })
  gone.abort()
  await assert.rejects(leaving, { name: 'AbortError' })

  // Lots of the Property Appraiser: the point lies well inside, whatever the shape
  for (const name of ['plain', 'rotated', 'flag', 'corner', 'condo stack', 'hole', 'two parts']) {
    const shapes = readShapes(fixtureLot(name).answer)
    const answer = readLots(shapes.slice(0, 1), insidePoint(shapes[0])!, { name: 'test' })
    assert.ok(answer && ['found', 'unusual'].includes(answer.status), name)
  }
  const plane = localPlane({ longitude: -82.52, latitude: 27.72 })
  const bent = [[0, 0], [0, 200], [30, 200], [30, 30], [200, 30], [200, 0]]
  const rings = [[...bent, bent[0]].map(([eastFt, northFt]) => { const at = plane.toGeo({ eastFt, northFt }); return [at.longitude, at.latitude] })]
  const spot = plane.toFeet(insidePoint(readShapes({ features: [{ geometry: { rings } }] })[0])!)
  assert.ok(insideRing(bent.map(([eastFt, northFt]) => ({ eastFt, northFt })), spot), 'the centroid of this L lies outside')

  const parcel = (SITE_ADDR: unknown, geometry: unknown = { rings }) => ({ attributes: { FOLIO: '0000010000', SITE_ADDR, SITE_CITY: 'TAMPA', SITE_ZIP: '33602-    ' }, geometry })
  calls.length = 0
  const stack = await searchParcels(fern, { gate: quick(), send: county({ features: [
    ...Array.from({ length: 40 }, () => parcel('100 SAMPLE FERN WAY')), ...Array.from({ length: 40 }, (_, i) => parcel(`100 SAMPLE FERN WAY # ${i + 1}`)),
    parcel('100 SAMPLE FERNWOOD DR', null), parcel('100 SAMPLE FERNWOOD DR', { rings: [] }), parcel(null), parcel(''), null,
  ] }) })
  assert.deepEqual(stack.map(({ line, unit, city, zip }) => [line, unit, city, zip]), [undefined, 'Unit 1', 'Unit 2', 'Unit 3', 'Unit 4', 'Unit 5'].map((unit) => [fern, unit, 'Tampa', '33602']))
  assert.deepEqual(Object.keys(stack[0]), ['id', 'line', 'city', 'zip', 'longitude', 'latitude'])

  // Both sources together
  const together = async (points: unknown, parcels: unknown, env: Record<string, string | undefined> = { FENCE_LOTS: 'hillsborough' }, query = fern) => {
    calls.length = 0
    const send = ((url: string, init: RequestInit) => county(url.includes('HCPA') ? parcels : points)(url, init)) as unknown as typeof fetch
    const { matches, sources } = await findAddresses(query, { send, gate: guard({ timeoutMs: 1000 }) }, env)
    return [matches.map((match) => match.line), sources.map(({ name }) => name.split(' ').pop())]
  }
  const [none, point, lot] = [{ features: [] }, { features: [feature(1, fern)] }, { features: [parcel('100 SAMPLE FERN WAY')] }]
  for (const env of [{}, { FENCE_LOTS: 'regrid' }, { FENCE_LOTS: 'fixture' }]) {
    assert.deepEqual(await together(none, lot, env), [[], ['Florida']])
    assert.ok(calls.every(({ url }) => !url.includes('HCPA')), 'never asked without permission')
  }
  assert.deepEqual(await together(none, lot), [[fern], ['Appraiser']])
  const [asked] = calls.filter(({ url }) => url.includes('HCPA'))
  assert.ok(!asked.url.includes('?'), 'the address is not in the URL')
  assert.equal(asked.body.get('outFields'), 'SITE_ADDR,SITE_CITY,SITE_ZIP,FOLIO')
  // Every name in the request, so no owner, mailing address, value or tax field can slip in anywhere
  const named = [...asked.body.values()].join(' ').replace(/'[^']*'/g, '').match(/\b[A-Z][A-Z0-9_]+\b/g)!
  assert.deepEqual(named.filter((name) => !['SITE_ADDR', 'SITE_CITY', 'SITE_ZIP', 'FOLIO', 'LIKE', 'OR', 'AND'].includes(name)), [])
  assert.deepEqual(await together(point, lot), [[fern], ['Florida']], 'the same address once, as the address point')
  assert.deepEqual(await together(point, { features: [parcel('100 SAMPLE FERNWOOD DR')] }), [[fern, '100 Sample Fernwood Dr'], ['Florida', 'Appraiser']])
  assert.deepEqual(await together({ features: [feature(1, '100 N US Highway 301')] }, { features: [parcel('100 N US HWY 301')] }, undefined, '100 N US 301'), [['100 N US Highway 301'], ['Florida']])
  assert.deepEqual(await together(none, none), [[], ['Florida', 'Appraiser']])
  assert.deepEqual(await together(point, { error: { code: 400 } }), [[fern], ['Florida']])
  await assert.rejects(together(none, { error: { code: 400 } }), 'nothing found proves nothing while one source is away')

  // Invented addresses
  assert.deepEqual((await searchFixture('100 sample fern')).map(({ line }) => line), ['100 Sample Fern Way', '100 Sample Fernwood Dr'])
  assert.deepEqual((await searchFixture('300 East Made Up Boulevard #10')).map(({ unit }) => unit), ['Apt 10', 'Apt 1', 'Apt 2'])
  assert.deepEqual(await searchFixture('999 Sample Fern Way'), [])
  await assert.rejects(searchFixture('503 Sample Fern Way'))

  // The endpoint, without a server, a database or the county
  delete process.env.SUPABASE_URL
  delete process.env.FENCE_LOTS
  Object.assign(process.env, { FENCE_FIXTURES: 'on', NODE_ENV: 'test' })
  const { POST } = await import('../../../../app/api/fence/address/route')
  const post = async (body: unknown, caller = 'a', headers: Record<string, string> = {}) => {
    const response = await POST(new Request('http://localhost/api/fence/address', { method: 'POST', headers: { 'x-forwarded-for': caller, host: 'localhost', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }))
    assert.equal(response.headers.get('cache-control'), 'no-store')
    return [response.status, await response.json()]
  }
  const slug = mangroveLine.slug
  const printed: unknown[] = []
  const real = { log: console.log, error: console.error, warn: console.warn, info: console.info }
  for (const key of Object.keys(real) as (keyof typeof real)[]) console[key] = (...words: unknown[]) => { printed.push(...words) }
  try {
    const [status, body] = await post({ slug, query: '100 sample fern way' })
    assert.equal(status, 200)
    assert.deepEqual([body.ok, body.matches.length, body.matches[0].line, Object.keys(body.source)], [true, 1, '100 Sample Fern Way', ['name', 'license', 'url']])
    assert.deepEqual(await post({ slug, query: '999 Sample Fern Way' }).then(([, answer]) => answer.matches), [])
    assert.deepEqual(await post({ slug, query: '503 Sample Fern Way' }), [503, { ok: false, code: 'unavailable' }])
    for (const wrong of [{ slug, query: '100' }, { slug, query: `100 Fern ${'x'.repeat(120)}` }, { slug }, { query: fern }, 'not json', '', JSON.stringify({ slug, query: fern, more: 'x'.repeat(3000) })]) assert.deepEqual(await post(wrong), [400, { ok: false, code: 'short' }])
    for (const other of ['nobody-here', '../etc', 'constructor']) assert.equal((await post({ slug: other, query: fern }))[1].ok, false, other)
    assert.deepEqual(await post({ slug, query: fern }, 'a', { origin: 'https://elsewhere.example' }), [404, { ok: false, code: 'off' }])
    for (let i = 0; i < 30; i++) await post({ slug, query: '100' }, 'b')
    assert.deepEqual(await post({ slug, query: fern }, 'b'), [429, { ok: false, code: 'limited' }])
    assert.equal((await post({ slug, query: fern }, 'c'))[0], 200, 'one busy caller does not stop the others')
    Object.assign(process.env, { NODE_ENV: 'production', FENCE_FIXTURES: '' })
    assert.deepEqual((await post({ slug, query: fern }, 'c'))[1].source.name, FIXTURE_SOURCE.name, 'the made-up company only has made-up addresses')
    assert.deepEqual(await post({ slug: 'a-real-company', query: fern }, 'c'), [404, { ok: false, code: 'off' }])
    process.env.FENCE_FIXTURES = 'on'
    process.env.FENCE_COUNTY_ADDRESS = 'on'
    assert.equal((await post({ slug, query: fern }, 'c'))[0], 200)
  } finally { Object.assign(console, real) }
  assert.deepEqual(printed, [], 'nothing is logged')

  console.log('address: ok')
}

// AbortSignal.timeout does not keep Node running, and an early end would look like a pass.
const awake = setInterval(() => {}, 1000)
main().catch((error) => { console.error(error); process.exitCode = 1 }).finally(() => clearInterval(awake))
