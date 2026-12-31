// npx -y tsx lib/fence/fence.test.ts
import assert from 'node:assert/strict'
import { mangroveLine, secondCompany, checkBusiness, lookProblem } from './business'
import { GATES, STYLES, STYLE_IDS } from './catalog'
import { designPhrase, designQuery, designReducer, exampleState, offeredCaps, offersSolar, offeredToppers, offeredStyle, plainDesign, readDesignQuery, resetNotice, type DesignAction, type DesignState, type Look } from './design'
import { changeGate, gateMotion, gatesPhrase, newGate } from './gates'
import { sampleInbox } from './inbox'
import { buildRequest, checkContact, emptyYard, missingInfo, readLength, requestSentence, requestText, requestedLook, setNeedsMeasuring } from './request'
import { defaultOffice, publishProblems, readSettings } from './settings'

const query = (look: Look) => Object.fromEntries(new URLSearchParams(designQuery(look)))
const walk = [{ kind: 'walk' as const, widthFt: 4 }]
const cedar: Look = { design: plainDesign('horizontal-wood'), gates: walk }
const sketch = (gates = [newGate('g1')]) => ({ source: 'sample' as const, points: [], closed: false, skipped: [], gates })

// Companies
for (const business of [mangroveLine, secondCompany]) assert.deepEqual(checkBusiness(business), [], business.name)
assert.ok(checkBusiness({ ...mangroveLine, styles: ['horizontal-wood'] }).length > 0, 'an example outside the list must be caught')
assert.ok(checkBusiness({ ...mangroveLine, offers: { 'vinyl-privacy': { heights: [] } } }).length > 0, 'a style with nothing left to choose')
for (const site of [mangroveLine, secondCompany]) {
  const read = readSettings(JSON.parse(JSON.stringify({ site, office: defaultOffice })))
  assert.ok(read.ok, JSON.stringify(read))
  assert.deepEqual(publishProblems(read.settings), [])
}
assert.equal(readSettings({ site: { ...mangroveLine, logo: { src: 'javascript:alert(1)', alt: '' } }, office: defaultOffice }).ok, false)
assert.ok(publishProblems({ site: { ...mangroveLine, pricing: 'instant-range' }, office: defaultOffice }).length >= 2, 'no prices without rates, and never on a demo')

// The catalog holds together, and every design survives its own link and arrives in the request unchanged
let combinations = 0
for (const id of STYLE_IDS) {
  const style = STYLES[id]
  assert.ok(style.heights.includes(style.defaultHeight), id)
  assert.equal(new Set(style.finishes.map((finish) => finish.id)).size, style.finishes.length)
  for (const finish of style.finishes) for (const height of style.heights) for (const cap of offeredCaps(mangroveLine, id)) for (const light of offersSolar(mangroveLine, id) ? ['none', 'solar'] as const : ['none'] as const) for (const topper of offeredToppers(mangroveLine, id)) {
    const gates = combinations % 3 ? [{ kind: 'double' as const, widthFt: 12 }, ...walk] : []
    const look: Look = { design: plainDesign(id, { finish: finish.id, height, cap, light, topper, latch: combinations % 2 ? 'ring' : 'lever' }), gates }
    assert.equal(lookProblem(mangroveLine, look), null)
    assert.deepEqual(readDesignQuery(query(look), mangroveLine), { look, adjusted: false })
    assert.deepEqual(requestedLook(buildRequest({ business: mangroveLine, design: look.design, form: emptyYard, picture: null, sketch: sketch(gates.map((gate, i) => newGate(`g${i}`, gate.kind, gate.widthFt))) })), look)
    combinations++
  }
}
assert.ok(combinations > 400)

// Links carry the design and nothing else. Old ones still open, bad ones fall back
assert.deepEqual(Object.keys(query(cedar)).sort(), ['finish', 'gates', 'height', 'style', 'v', 'view'])
assert.equal(readDesignQuery({ view: 'designer' }, mangroveLine), null)
const old = { v: '1', style: 'horizontal-wood', finish: 'walnut', height: '4', gate: 'walk' }
assert.deepEqual(readDesignQuery(old, mangroveLine), { look: { design: plainDesign('horizontal-wood', { finish: 'walnut', height: 4 }), gates: walk }, adjusted: false }, 'a link from the first version')
assert.deepEqual(readDesignQuery({ ...old, finish: 'white', height: '7', gate: 'huge' }, mangroveLine), { look: { design: plainDesign('horizontal-wood'), gates: [] }, adjusted: true })
assert.equal(readDesignQuery({ ...query(cedar), v: '9' }, mangroveLine)?.adjusted, true)
assert.deepEqual(readDesignQuery({ ...query(cedar), gates: 'walk-4.double-999' }, mangroveLine), { look: cedar, adjusted: true })
assert.deepEqual(readDesignQuery({ ...query(cedar), style: ['horizontal-wood', 'x'] }, mangroveLine)?.look.design, mangroveLine.example)
assert.deepEqual(readDesignQuery({ v: '1', style: 'vinyl-privacy', finish: 'white', height: '6', gate: 'none' }, secondCompany)?.look.design, secondCompany.example, 'a style this company does not install')
assert.deepEqual(readDesignQuery({ v: '2', style: 'horizontal-wood', finish: 'honey', height: '5', light: 'solar' }, secondCompany), { look: { design: { ...plainDesign('horizontal-wood') }, gates: [] }, adjusted: true }, 'only what this company offers')

// Choices
const start = exampleState(mangroveLine)
const run = (...actions: DesignAction[]) => actions.reduce<DesignState>((state, action) => designReducer(state, action, mangroveLine), start)
assert.equal(run({ type: 'height', height: 5 }, { type: 'style', style: 'flat-top-aluminum' }).design.height, 5, 'a picked height stays')
assert.equal(run({ type: 'style', style: 'flat-top-aluminum' }).design.height, 4, 'an unpicked one follows the style')
assert.equal(run({ type: 'style', style: 'flat-top-aluminum' }).design.finish, 'white', 'a finish both styles have stays')
assert.equal(run({ type: 'finish', finish: 'black' }).design.finish, 'white', 'vinyl has no black')
const lit = run({ type: 'light', light: 'solar' }, { type: 'height', height: 8 })
const mesh = designReducer(lit, { type: 'style', style: 'chain-link' }, mangroveLine)
assert.deepEqual([mesh.design.light, mesh.design.cap, mesh.design.finish, mesh.design.height], ['none', 'dome', 'galvanized', 8])
assert.equal(resetNotice(lit.design, mesh.design, true), 'This style comes with galvanized finish and no post lights.')
assert.equal(resetNotice(start.design, run({ type: 'style', style: 'vinyl-semi' }).design, false), null, 'nothing was lost')
assert.deepEqual(offeredStyle(secondCompany, 'horizontal-wood').heights, [4, 6])

// Gates in words
assert.equal(designPhrase(cedar), '6 ft horizontal cedar, 4 ft walk gate')
assert.equal(gatesPhrase([...walk, ...walk, { kind: 'double', widthFt: 12 }]), '2 × 4 ft walk gate and 12 ft double gate')
assert.equal(changeGate(newGate('g'), { kind: 'slide' }).widthFt, GATES.slide.defaultWidth)
assert.equal(changeGate(newGate('g'), { widthFt: 7 }).widthFt, 4, 'only widths we list')
assert.equal(gateMotion(changeGate(newGate('g'), { kind: 'slide', powered: true })), 'Slides to the right, opener requested')

// Length and contact
for (const wrong of ['-20', '0', 'abc', '1e3', '99999']) assert.ok(readLength({ ...emptyYard, length: wrong }).error, wrong)
assert.ok(readLength({ ...emptyYard, length: '15' }, [{ widthFt: 4 }, { widthFt: 12 }]).error, 'shorter than its gates')
assert.equal(readLength({ ...emptyYard, length: '16' }, [{ widthFt: 4 }, { widthFt: 12 }]).feet, 16)
assert.equal(setNeedsMeasuring({ ...emptyYard, length: '80' }, true).length, '')
const person = { firstName: 'Ana', lastName: '', zip: '33602', email: '', phone: '+1 (813) 555-0142', address: '' }
assert.deepEqual(checkContact(person, 'phone'), {})
assert.deepEqual(Object.keys(checkContact(person, 'email')), ['email'])
assert.deepEqual(Object.keys(checkContact({ ...person, firstName: ' ', zip: '336', phone: '555' }, 'phone')), ['firstName', 'zip', 'phone'])

// Requests
const request = buildRequest({ business: mangroveLine, design: cedar.design, form: { ...setNeedsMeasuring(emptyYard, true), removal: 'yes', comments: '  Dog digs.  ' }, picture: null, sketch: sketch(), reference: 'DEMO-TEST1' })
assert.equal(requestSentence(request), '6 ft horizontal cedar, 4 ft walk gate, needs measuring.')
assert.deepEqual(missingInfo(request), ['Fence length. They asked for help measuring', 'When they want it built', 'Property address, site conditions'])
assert.match(requestText(request), /made up, no real customer/)
assert.equal(request.contact.email, 'taylor@example.com', 'a demo never carries typed contact details')
assert.throws(() => { (request.yard as { lengthFt: number | null }).lengthFt = 50 }, TypeError, 'a sent request can not change')
const live = { ...mangroveLine, mode: 'live' as const }
assert.throws(() => buildRequest({ business: live, design: null, form: emptyYard, picture: null }), /first name/)
assert.equal(buildRequest({ business: live, design: null, form: { ...emptyYard, contact: person, method: 'phone' }, picture: null }).mode, 'live')
const quick = buildRequest({ business: mangroveLine, design: null, form: emptyYard, picture: { src: 'x', kind: 'live' }, sketch: sketch() })
assert.deepEqual([quick.design, quick.picture, quick.gates.length, quick.yard.lengthFt, quick.yard.removal], [null, null, 0, null, null])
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
  assert.throws(() => inbox.send({ ...request, mode: 'live', reference: 'F-1' }))
  inbox.clear()
  assert.equal(inbox.list().length, 0)
}

console.log(`fence: all tests passed, ${combinations} designs`)
