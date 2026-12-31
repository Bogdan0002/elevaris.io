// npx -y tsx lib/fence/pricing.test.ts
import assert from 'node:assert/strict'
import { mangroveLine, type FenceBusiness } from './business'
import { plainDesign, type FenceDesign } from './design'
import { newGate, type FenceGate } from './gates'
import { estimateRequest, type Estimate } from './pricing'
import { buildRequest, emptyYard, type FenceRequest, type YardForm } from './request'
import type { Sketch } from './route'
import { ratesSchema, type Rates } from './settings'

/** Test rates. Round, invented numbers that no company charges. */
const TEST_RATES: Rates = ratesSchema.parse({
  version: 7, currency: 'USD', includes: 'posts, concrete and labor',
  perFoot: [{ style: 'vinyl-privacy', height: 6, cents: 1000 }, { style: 'vinyl-lattice', height: 6, cents: 2000 }, { style: 'wood-board-on-board', height: 6, cents: 1500 }, { style: 'vinyl-semi', height: 6, cents: null }],
  gates: [{ kind: 'walk', widthFt: 4, cents: 20_000 }, { kind: 'double', widthFt: 12, cents: 80_000 }, { kind: 'slide', widthFt: 12, cents: null }],
  opener: 50_000, solarLight: 1000, latticePerFoot: 300, removalPerFoot: 200, minimum: 100_000, adjustments: [], bandPercent: { below: 0, above: 0 }, roundToCents: 100, approvedBy: 'Test Person', approvedOn: '2026-12-31',
})
const live: FenceBusiness = { ...mangroveLine, mode: 'live', slug: 'test-live-company' }
const form: YardForm = { ...emptyYard, removal: 'no', contact: { firstName: 'Taylor', lastName: '', zip: '33602', email: 'taylor@example.com', phone: '', address: '' } }

const gate = (id: string, kind: FenceGate['kind'], widthFt: number, spot?: [string, string, number], more: Partial<FenceGate> = {}): FenceGate => ({ ...newGate(id, kind, widthFt), ...more, placement: spot ? { fromId: spot[0], toId: spot[1], centerFromStartFt: spot[2] } : null })
const u = (gates: FenceGate[] = [], source: Sketch['source'] = 'live-map'): Sketch => ({ source, closed: false, skipped: [], gates, points: [[0, 0], [0, 60], [80, 60], [80, 0]].map(([eastFt, northFt], i) => ({ id: `p${i}`, eastFt, northFt })) })
const send = (sketch: Sketch | null, more: { design?: FenceDesign | null; form?: Partial<YardForm>; business?: FenceBusiness; suggested?: boolean } = {}): FenceRequest => buildRequest({ business: more.business ?? live, design: more.design === undefined ? plainDesign('vinyl-privacy') : more.design, form: { ...form, ...more.form }, picture: null, sketch, accepted: Boolean(sketch?.points.length), suggested: more.suggested })
const ready = (request: FenceRequest, rates: Partial<Rates> = {}) => { const result = estimateRequest(request, { ...TEST_RATES, ...rates }); assert.equal(result.status, 'ready', JSON.stringify(result)); return result as Extract<Estimate, { status: 'ready' }> }
const manual = (request: FenceRequest, rates: Partial<Rates> | null = {}) => { const result = estimateRequest(request, rates && { ...TEST_RATES, ...rates }); assert.equal(result.status, 'manual', JSON.stringify(result)); return (result as Extract<Estimate, { status: 'manual' }>).reasons.join(' ') }
const line = (result: Extract<Estimate, { status: 'ready' }>, label: RegExp) => result.lines.find((item) => label.test(item.label))
const total = (result: Extract<Estimate, { status: 'ready' }>) => result.lines.reduce((sum, item) => sum + item.cents, 0)

// 200 ft gross, a 4 ft walk gate and a 12 ft double gate: 184 ft of panels and two gates
const both = send(u([gate('a', 'walk', 4, ['p0', 'p1', 15]), gate('b', 'double', 12, ['p1', 'p2', 40])]))
assert.equal(both.yard.lengthFt, 200)
const first = ready(both)
assert.deepEqual(first.lines, [
  { label: 'Vinyl full privacy, 6 ft', quantity: '184 ft without the gate openings', cents: 184_000 },
  { label: '4 ft walk gate', quantity: '1', cents: 20_000 },
  { label: '12 ft double gate', quantity: '1', cents: 80_000 },
])
assert.deepEqual([first.lowCents, first.highCents, first.ratesVersion, first.currency], [284_000, 284_000, 7, 'USD'])
assert.match(first.assumptions[0], /preliminary.*site visit/)
assert.ok(first.assumptions.some((item) => /includes: posts, concrete and labor\./.test(item)))

// A gate without a spot is a gate to build, but no gap in the fence
const waiting = ready(send(u([gate('a', 'walk', 4, ['p0', 'p1', 15]), gate('b', 'double', 12)])))
assert.equal(line(waiting, /Vinyl/)!.cents, 196_000)
assert.equal(line(waiting, /double/)!.cents, 80_000)
assert.ok(waiting.assumptions.some((item) => /One gate has no position yet/.test(item)))
const typed = ready(send({ ...u([gate('a', 'walk', 4), gate('b', 'walk', 4)]), points: [] }, { form: { length: '150' } }))
assert.equal(line(typed, /Vinyl/)!.cents, 150_000)
assert.deepEqual([line(typed, /walk/)!.quantity, line(typed, /walk/)!.cents], ['2', 40_000])
assert.ok(typed.assumptions.some((item) => /typed in/.test(item)))
assert.ok(ready(send(u(), { suggested: true })).assumptions.some((item) => /approximate lot outline/.test(item)))

// Nothing is ever free by accident
assert.match(manual(send(u()), null), /No rates/)
assert.match(manual(send(u()), { approvedBy: ' ' }), /not approved/)
assert.match(manual(send(u(), { design: plainDesign('vinyl-semi') })), /no rate for Vinyl semi-private/, 'a rate that is null')
assert.match(manual(send(u(), { design: plainDesign('vinyl-privacy', { height: 8 }) })), /no rate/, 'a height without a rate')
assert.match(manual(send(u()), { perFoot: [{ style: 'vinyl-privacy', height: 6, cents: 0 }] }), /no rate/)
assert.match(manual(send(u([gate('a', 'slide', 12)]))), /12 ft sliding gate/)
assert.match(manual(send(u([gate('a', 'walk', 3)]))), /3 ft walk gate/)
assert.match(manual(send(u([gate('a', 'walk', 4, undefined, { powered: true })])), { opener: null }), /opener/)
assert.match(manual(send(u(), { form: { removal: 'yes' } }), { removalPerFoot: null }), /old fence/)
assert.match(manual(send(u()), { minimum: null }), /smallest job/)
assert.match(manual(send(null)), /length is not known/)
assert.match(manual(send({ ...u(), points: [] }, { form: { needsMeasuring: true } })), /length is not known/)
assert.match(manual(send(null, { design: null, form: { length: '100' } })), /No fence style/)
assert.match(manual(send(u([], 'sample'))), /sample yard/, 'also for a live company')
assert.match(manual(send(u(), { business: mangroveLine })), /sample yard/)
assert.match(manual(send(u()), { bandPercent: { below: 50, above: 0 }, roundToCents: 100_000, minimum: 0, perFoot: [{ style: 'vinyl-privacy', height: 6, cents: 1 }] }), /add up to nothing/)

// Openers, lights, lattice. The lattice that belongs to a style is never charged again
const powered = ready(send(u([gate('a', 'double', 12, ['p1', 'p2', 40], { powered: true })])))
assert.equal(line(powered, /opener/)!.cents, 50_000)
const lit = ready(send(u(), { design: plainDesign('vinyl-privacy', { light: 'solar' }) }))
assert.deepEqual([line(lit, /Solar/)!.quantity, line(lit, /Solar/)!.cents], ['27', 27_000], '60, 80 and 60 ft at 8 ft: 8 + 10 + 8 panels')
assert.equal(line(ready(send({ ...u(), points: [] }, { design: plainDesign('vinyl-privacy', { light: 'solar' }), form: { length: '80' } })), /Solar/)!.quantity, '11')
const topped = send(u([gate('a', 'walk', 4, ['p0', 'p1', 15])]), { design: plainDesign('wood-board-on-board', { topper: 'lattice' }) })
assert.equal(line(ready(topped), /Lattice/)!.cents, 196 * 300)
const integral = ready(send(u(), { design: plainDesign('vinyl-lattice', { topper: 'lattice' }) }))
assert.equal(line(integral, /Lattice topper/i), undefined)
assert.equal(total(integral), 400_000)
assert.ok(ready(send(u(), { design: plainDesign('vinyl-privacy', { cap: 'ball' }) })).assumptions.some((item) => /Ball post caps are not priced/.test(item)))

// The old fence
assert.equal(line(ready(send(u([gate('a', 'walk', 4, ['p0', 'p1', 15])]), { form: { removal: 'yes' } })), /Old fence/)!.cents, 40_000)
for (const removal of ['unsure', null] as const) {
  const open = ready(send(u(), { form: { removal } }))
  assert.equal(line(open, /Old fence/), undefined)
  assert.ok(open.assumptions.some((item) => /not included/.test(item)))
}

// Order: minimum before the percentages, percentages one after the other, then the band, then rounding outwards
const adjustments = [{ label: 'Test coast', percent: 10 }, { label: 'Test season', percent: -5 }]
const short = ready(send({ ...u(), points: [] }, { form: { length: '20' } }), { adjustments, bandPercent: { below: 10, above: 20 }, roundToCents: 5000 })
assert.deepEqual(short.lines.map((item) => [item.label, item.quantity, item.cents]), [['Vinyl full privacy, 6 ft', '20 ft', 20_000], ['Up to the smallest job price', '1', 80_000], ['Test coast', '+10%', 10_000], ['Test season', '-5%', -5_500]])
assert.equal(total(short), 104_500)
assert.deepEqual([short.lowCents, short.highCents], [90_000, 130_000], '94,050 down and 125,400 up')

// Whole cents, also where numbers get crooked
const crooked = { ...u(), points: [{ id: 'p0', eastFt: 0, northFt: 0 }, { id: 'p1', eastFt: 33.3333, northFt: 71.7171 }] }
const odd = ready(send(crooked), { perFoot: [{ style: 'vinyl-privacy', height: 6, cents: 3333 }], adjustments: [{ label: 'Test third', percent: 3.3333 }], bandPercent: { below: 7.7, above: 13.3 } })
for (const value of [odd.lowCents, odd.highCents, ...odd.lines.map((item) => item.cents)]) assert.ok(Number.isSafeInteger(value))
const exact = Math.round((Math.round(Math.hypot(33.3333, 71.7171) * 100) * 3333) / 100)
assert.equal(odd.lines[0].cents, exact)
assert.ok(odd.lowCents % 100 === 0 && odd.highCents % 100 === 0 && odd.lowCents <= total(odd) * 0.923 && odd.highCents >= total(odd) * 1.133)
assert.equal(ready(send(u()), { perFoot: [{ style: 'vinyl-privacy', height: 6, cents: 100_000_000 }] }).lowCents, 20_000_000_000, 'no overflow')

console.log('fence pricing: all tests passed')
