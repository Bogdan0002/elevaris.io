// npx -y tsx lib/fence/fence.test.ts
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mangroveLine, secondCompany, checkBusiness, type FenceBusiness } from './business'
import { STYLES, type GateId } from './catalog'
import { designImage, designQuery, designReducer, exampleState, readDesignQuery, resetNotice, type DesignState, type FenceDesign } from './design'
import { sampleInbox } from './inbox'
import { buildRequest, emptyYard, missingInfo, readLength, requestSentence, requestText, requestedDesign, setNeedsMeasuring } from './request'

const query = (design: FenceDesign) => Object.fromEntries(new URLSearchParams(designQuery(design)))
const cedar: FenceDesign = { style: 'horizontal-wood', finish: 'cedar', height: 6, gate: 'walk' }
const helpMe = setNeedsMeasuring(emptyYard, true)

// Fixtures
for (const business of [mangroveLine, secondCompany]) assert.deepEqual(checkBusiness(business), [], business.name)
assert.ok(checkBusiness({ ...mangroveLine, styles: ['horizontal-wood'] } as FenceBusiness).length > 0, 'an example outside the list must be caught')

// Every combination: survives its own link, has all its pictures, and arrives in the request unchanged
let combinations = 0
for (const style of mangroveLine.styles) for (const finish of STYLES[style].finishes) for (const height of STYLES[style].heights) for (const gate of ['none', 'walk'] as GateId[]) {
  const design: FenceDesign = { style, finish: finish.id, height, gate }
  assert.deepEqual(readDesignQuery(query(design), mangroveLine), { design, adjusted: false })
  for (const size of ['wide', 'tall', 'small'] as const) assert.ok(existsSync(`public${designImage(design, size)}`), designImage(design, size))
  assert.deepEqual(requestedDesign(buildRequest({ business: mangroveLine, design, form: emptyYard, picture: null })), design)
  combinations++
}
assert.equal(combinations, 24)

// Links carry the design and nothing else, and bad ones fall back
assert.deepEqual(Object.keys(query(cedar)).sort(), ['finish', 'gate', 'height', 'style', 'v', 'view'])
assert.equal(readDesignQuery({ view: 'designer' }, mangroveLine), null)
assert.deepEqual(readDesignQuery({ ...query(cedar), v: '2' }, mangroveLine), { design: mangroveLine.example, adjusted: true })
assert.deepEqual(readDesignQuery({ ...query(cedar), finish: 'white', height: '5', gate: 'double' }, mangroveLine), { design: { style: 'horizontal-wood', finish: 'cedar', height: 6, gate: 'none' }, adjusted: true })
assert.deepEqual(readDesignQuery({ ...query(cedar), style: ['horizontal-wood', 'x'] }, mangroveLine)?.design, mangroveLine.example)
assert.deepEqual(readDesignQuery({ v: '1', style: 'vinyl-privacy', finish: 'white', height: '6', gate: 'none' }, secondCompany), { design: secondCompany.example, adjusted: true }, 'a style this company does not install')

// Choices
const start = exampleState(mangroveLine)
assert.equal(start.chosen, false)
const run = (...actions: Parameters<typeof designReducer>[1][]) => actions.reduce<DesignState>(designReducer, start)
assert.deepEqual(run({ type: 'gate', gate: 'walk' }, { type: 'style', style: 'flat-top-aluminum' }).design, { style: 'flat-top-aluminum', finish: 'black', height: 4, gate: 'walk' }, 'the gate stays')
assert.equal(run({ type: 'height', height: 6 }, { type: 'style', style: 'flat-top-aluminum' }).design.height, 6, 'a picked height stays')
assert.equal(run({ type: 'finish', finish: 'black' }).design.finish, 'white', 'vinyl has no black')
assert.equal(resetNotice(start.design, run({ type: 'style', style: 'flat-top-aluminum' }).design), 'Finish set to black and height to 4 ft for this style.')

// Length
for (const wrong of ['-20', '0', 'abc', '1e3', '99999']) assert.ok(readLength({ ...emptyYard, length: wrong }, null).error, wrong)
assert.ok(readLength({ ...emptyYard, length: '3' }, cedar).error, 'shorter than the gate')
assert.equal(readLength({ ...emptyYard, length: '3' }, { ...cedar, gate: 'none' }).feet, 3)
assert.deepEqual(readLength(emptyYard, cedar), { feet: null, status: 'not-given', error: null })
assert.equal(setNeedsMeasuring({ ...emptyYard, length: '80' }, true).length, '')

// Requests
const request = buildRequest({ business: mangroveLine, design: cedar, form: { ...helpMe, removal: 'yes' }, picture: null, reference: 'DEMO-TEST1' })
assert.equal(requestSentence(request), '6 ft horizontal cedar, 4 ft walk gate, needs measuring.')
assert.deepEqual(missingInfo(request), ['Fence length. They asked for help measuring', 'When they want it built', 'Property address and site conditions'])
assert.match(requestText(request), /simulated, no real customer/)
assert.throws(() => { (request.yard as { lengthFt: number | null }).lengthFt = 50 }, TypeError, 'a sent request can not change')
const quick = buildRequest({ business: mangroveLine, design: null, form: emptyYard, picture: { src: 'x', kind: 'live' } })
assert.deepEqual([quick.design, quick.picture, quick.yard.lengthFt, quick.yard.removal, quick.yard.timing], [null, null, null, null, null])
assert.equal(requestSentence(quick), 'Style not decided, length not given.')

// Inbox: one request once, newest first, and still working without storage
function fakeStorage(full = false) {
  const data = new Map<string, string>()
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { if (full) throw new Error('full'); data.set(key, value) }, removeItem: (key: string) => { data.delete(key) } } as unknown as Storage
}
for (const storage of [fakeStorage(), fakeStorage(true)]) {
  const inbox = sampleInbox('test', () => storage)
  inbox.send(request)
  inbox.send(request)
  assert.equal(inbox.list().length, 1)
  assert.deepEqual(inbox.send(quick).map((item) => item.reference), [quick.reference, 'DEMO-TEST1'])
  inbox.clear()
  assert.equal(inbox.list().length, 0)
}

console.log('fence: all tests passed')
