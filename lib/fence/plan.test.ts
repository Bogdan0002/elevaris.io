// npx -y tsx lib/fence/plan.test.ts
import assert from 'node:assert/strict'
import { mangroveLine } from './business'
import { designQuery } from './design'
import { localPlane, scaleForZoom, zoomForScale } from './geo'
import { sampleInbox } from './inbox'
import { layoutRoute } from './layout'
import { lengthSource, projectReducer, startProject, type PlanAction, type Project } from './project'
import { buildRequest, emptyYard, missingInfo, planLines, requestSentence } from './request'
import { MAX_POINTS, addPoint, gateCanSwing, gateSwing, readRoute, straighten, type Sketch } from './route'
import { fitBlock, panBy, toScreen, toYard, zoomAt } from './view'
import { SAMPLE_GATE_FT, YARD } from './yard'

const near = (actual: number, expected: number, message?: string) => assert.ok(Math.abs(actual - expected) < 1e-6, `${message ?? ''} ${actual} is not ${expected}`)
const line = (points: number[][], closed = false): Sketch => ({ source: 'sample', closed, gate: null, points: points.map(([eastFt, northFt], i) => ({ id: `p${i}`, eastFt, northFt })) })
const kinds = (sketch: Sketch) => readRoute(sketch).issues.map((issue) => issue.kind)
const act = (project: Project, ...actions: PlanAction[]) => actions.reduce((state, action) => projectReducer(state, { type: 'plan', action }), project)
const route = (project: Project) => readRoute(project.plan.sketch)
const fresh = startProject(mangroveLine)

// The sample: 60 + 80 + 60, and the gate takes 4 ft out of the panels but not out of the total
const loaded = act(fresh, { type: 'load-sample' })
assert.deepEqual(route(loaded).runs.map((run) => [run.name, run.lengthFt]), [['A–B', 60], ['B–C', 80], ['C–D', 60]])
near(route(loaded).totalFt, 200)
near(route(loaded).netFt, 200, 'no gate placed yet')
assert.equal(loaded.plan.past.length, 1, 'loading is one step')
const first = route(loaded).runs[0].id
const gated = act(loaded, { type: 'place-gate', run: first, centerFt: SAMPLE_GATE_FT })
assert.deepEqual([route(gated).gate!.fromFt, route(gated).gate!.toFt], [13, 17])
near(route(gated).netFt, 196)
near(route(gated).totalFt, 200)
assert.equal(gated.design.design.gate, 'walk', 'a gate on the plan is a gate in the design')

// Material changes leave the line and the gate alone. The gate follows in both directions
const metal = projectReducer(gated, { type: 'design', action: { type: 'style', style: 'flat-top-aluminum' } })
assert.equal(metal.plan.sketch, gated.plan.sketch)
const noGate = projectReducer(gated, { type: 'design', action: { type: 'gate', gate: 'none' } })
assert.equal(noGate.plan.sketch.gate, null)
assert.equal(act(noGate, { type: 'undo' }).design.design.gate, 'walk')
near(route(act(noGate, { type: 'undo' })).gate!.centerFt, 15)
const asked = projectReducer(fresh, { type: 'design', action: { type: 'gate', gate: 'walk' } })
assert.deepEqual(asked.plan.sketch.gate, { widthFt: 4, placement: null }, 'asked for, not placed')
assert.equal(act(asked, { type: 'load-sample' }).plan.sketch.gate?.placement, null, 'no run is picked for the homeowner')

// Drag B, undo, redo
const b = loaded.plan.sketch.points[1].id
const dragged = act(gated, { type: 'move', id: b, to: { eastFt: 0, northFt: 70 } })
near(route(dragged).totalFt, 70 + Math.hypot(80, 10) + 60)
assert.equal(route(dragged).totalFt.toFixed(2), '210.62')
near(route(dragged).gate!.centerFt, 15)
assert.equal(dragged.plan.sketch.gate?.check, 'moved')
const undone = act(dragged, { type: 'undo' })
assert.equal(undone.plan.sketch, gated.plan.sketch, 'exactly what it was')
assert.equal(act(undone, { type: 'redo' }).plan.sketch, dragged.plan.sketch)

// Right angle, open and closed on purpose
const corner = act(fresh, { type: 'add', at: { eastFt: 0, northFt: 0 } }, { type: 'add', at: { eastFt: 30, northFt: 0 } }, { type: 'add', at: { eastFt: 30, northFt: 40 } }, { type: 'finish' })
near(route(corner).totalFt, 70, 'finishing closes nothing')
const loop = act(corner, { type: 'close', closed: true })
near(route(loop).totalFt, 120)
assert.equal(loop.plan.sketch.points.length, 3, 'no doubled point')
assert.equal(act(fresh, { type: 'add', at: { eastFt: 0, northFt: 0 } }, { type: 'finish' }).plan.finished, false)
assert.equal(act(corner, { type: 'remove', id: corner.plan.sketch.points[0].id }, { type: 'close', closed: true }).plan.sketch.closed, false, 'two points are not a loop')

// Shapes that can't be built
assert.deepEqual(kinds(line([[0, 0], [1, 0]])), ['short'])
assert.deepEqual(kinds(line([[0, 0], [0, 0]])), ['short'])
assert.deepEqual(kinds(line([[0, 0], [2, 0]])), [])
assert.deepEqual(kinds(line([[0, 0], [20, 20], [20, 0], [0, 20]])), ['crossing'])
assert.deepEqual(kinds(line([[0, 0], [20, 0], [5, 0]])), ['overlap'])
assert.deepEqual(kinds(line([[0, 0], [20, 0], [20, 20], [0.1, 0.1]])), ['touching'])
assert.ok(kinds(line([[0, 0], [20, 0], [40, 0]], true)).length > 0, 'a loop without space')
assert.deepEqual(kinds(line([[0, 0], [30, 0], [30, 30], [15, 10], [0, 30]], true)), [], 'concave is fine')
assert.deepEqual(kinds(line([[0, 0], [20, 0], [40, 0]])), [], 'straight on is fine')

// Gate edges: 1 ft beyond the opening on both sides, 6 ft at least
const six = act(fresh, { type: 'add', at: { eastFt: 0, northFt: 0 } }, { type: 'add', at: { eastFt: 6, northFt: 0 } })
near(route(act(six, { type: 'place-gate', run: route(six).runs[0].id, centerFt: 0 })).gate!.centerFt, 3)
const five = act(fresh, { type: 'add', at: { eastFt: 0, northFt: 0 } }, { type: 'add', at: { eastFt: 5.9, northFt: 0 } })
assert.equal(act(five, { type: 'place-gate', run: route(five).runs[0].id, centerFt: 3 }), five)
near(route(act(loaded, { type: 'place-gate', run: first, centerFt: 0 })).gate!.centerFt, 3)
near(route(act(loaded, { type: 'place-gate', run: first, centerFt: 60 })).gate!.centerFt, 57)

// Splitting, shortening and deleting under a gate
const split = act(gated, { type: 'split', run: first })
near(route(split).totalFt, 200)
assert.deepEqual([route(split).gate!.run.name, route(split).gate!.centerFt], ['A–B', 15], 'it stands where it stood')
const late = act(act(loaded, { type: 'place-gate', run: first, centerFt: 50 }), { type: 'split', run: first })
assert.deepEqual([route(late).gate!.run.name, route(late).gate!.centerFt], ['B–C', 20])
const through = act(act(loaded, { type: 'place-gate', run: first, centerFt: 30 }), { type: 'split', run: first })
assert.deepEqual(through.plan.sketch.gate, { widthFt: 4, placement: null, check: 'lost' })
near(route(through).netFt, 200, 'a gate without a place takes nothing off')
assert.equal(through.design.design.gate, 'walk')
for (const lost of [act(gated, { type: 'move', id: b, to: { eastFt: 0, northFt: 17.5 } }), act(gated, { type: 'remove', id: b })]) {
  assert.equal(lost.plan.sketch.gate?.check, 'lost')
  assert.equal(route(lost).gate, null)
  assert.equal(route(act(lost, { type: 'undo' })).gate!.centerFt, 15)
}
assert.equal(route(act(gated, { type: 'move', id: b, to: { eastFt: 0, northFt: 18 } })).gate!.centerFt, 15, 'just enough room')
assert.equal(act(gated, { type: 'gate', gate: 'on-site' }).plan.sketch.gate?.onSite, true)

// Limits, clearing, straightening
let many = line([])
for (let i = 0; i < 40; i++) many = addPoint(many, `q${i}`, { eastFt: i * 3, northFt: i % 2 })
assert.equal(many.points.length, MAX_POINTS)
assert.equal(readRoute(many).points[31].name, 'AF')
near(route(act(gated, { type: 'clear' }, { type: 'undo' })).netFt, 196)
assert.deepEqual(straighten([{ eastFt: 0, northFt: 0 }], { eastFt: 0.8, northFt: 40 }, 1.5), { eastFt: 0, northFt: 40 })
const elsewhere = act(gated, { type: 'new-place', source: 'live-map' })
assert.deepEqual([elsewhere.plan.sketch.points.length, elsewhere.plan.past.length, elsewhere.plan.sketch.gate?.placement, elsewhere.design.design.gate], [0, 0, null, 'walk'])

// 3D layout: every post once, nothing across the gate, good side out in both directions
const spotKey = (x: number, z: number) => `${x.toFixed(3)},${z.toFixed(3)}`
function postsOf(sketch: Sketch) {
  const layout = layoutRoute(readRoute(sketch), 0.1, 2.44)
  const at = [...layout.corners.map((post) => spotKey(post.x, post.z)), ...layout.runs.flatMap((run) => run.posts.map(({ s }) => spotKey(run.x + Math.cos(run.yaw) * s, run.z - Math.sin(run.yaw) * s)))]
  assert.equal(new Set(at).size, at.length, 'two posts in one spot')
  return { layout, at }
}
const flipped = { ...gated.plan.sketch, points: [...gated.plan.sketch.points].reverse(), gate: null }
for (const sketch of [gated.plan.sketch, loaded.plan.sketch, flipped, loop.plan.sketch, line([[0, 0], [30, 0], [30, 30], [15, 10], [0, 30]], true)]) {
  const { layout } = postsOf(sketch)
  const reading = readRoute(sketch)
  for (const run of layout.runs) {
    const bays = run.bays.reduce((sum, bay) => sum + bay.to - bay.from, 0)
    near(bays, run.length - (run.gate ? run.gate.to - run.gate.from : 0), 'bays fill the run')
    assert.ok(run.bays.every((bay) => bay.to > bay.from && bay.to - bay.from <= 2.44 + 1e-6))
    if (run.gate) assert.ok(run.bays.every((bay) => bay.to <= run.gate!.from + 1e-9 || bay.from >= run.gate!.to - 1e-9), 'nothing across the opening')
  }
  assert.equal(layout.corners.length, sketch.closed ? reading.runs.length : reading.runs.length + 1)
}
const left = postsOf(gated.plan.sketch).layout.runs.find((run) => run.gate)!
near(left.x, 0)
assert.ok(Math.sin(left.yaw) < 0, 'walked from B to A, so west is the good side')
near((left.length - (left.gate!.from + left.gate!.to) / 2) / 0.3048, 15, 'the gap sits on the mark')
near(left.gate!.to - left.gate!.from - 0.1, 4 * 0.3048, 'the clear opening')
const outward = (sketch: Sketch) => postsOf(sketch).layout.runs.map((run) => spotKey(Math.sin(run.yaw), Math.cos(run.yaw))).sort()
assert.deepEqual(outward(flipped), outward(loaded.plan.sketch), 'drawing it backwards turns no panel around')

// The open gate stays in the yard, and is held shut when something is in the way
assert.ok(gateSwing(route(gated).gate!, 'left').every((tip) => tip.eastFt >= -1e-9), 'opens into the yard')
assert.equal(gateCanSwing(route(gated), YARD.house), true)
const tight = act(fresh, { type: 'add', at: { eastFt: 0, northFt: 0 } }, { type: 'add', at: { eastFt: 0, northFt: 8 } }, { type: 'add', at: { eastFt: 3, northFt: -6 } })
assert.equal(gateCanSwing(route(act(tight, { type: 'place-gate', run: route(tight).runs[0].id, centerFt: 3 })), null), false)

// The flat view: there and back, and nothing measured in pixels
const view = fitBlock({ width: 390, height: 520 }, YARD.view, YARD.picture)
for (const at of [{ eastFt: 0, northFt: 0 }, { eastFt: 80, northFt: 60 }]) {
  for (const seen of [view, zoomAt(view, 2.3, 100, 300, YARD.picture), panBy(view, 40, -25, YARD.picture)]) {
    const back = toYard(seen, ...toScreen(seen, at))
    near(back.eastFt, at.eastFt)
    near(back.northFt, at.northFt)
  }
}
const spot = toYard(view, 100, 300)
const closer = zoomAt(view, 2, 100, 300, YARD.picture)
near(toScreen(closer, spot)[0], 100, 'zooming holds the spot under the finger')
near(toScreen(closer, spot)[1], 300)

// Real coordinates, tested with an invented origin near Tampa's latitude
const plane = localPlane({ longitude: -82.5, latitude: 27.95 })
const back = plane.toFeet(plane.toGeo({ eastFt: 80, northFt: 60 }))
near(back.eastFt, 80)
near(back.northFt, 60)
// One minute of arc along the ground at this latitude, from the ellipsoid.
assert.ok(Math.abs(plane.toFeet({ longitude: -82.5, latitude: 27.95 + 1 / 60 }).northFt * 0.3048 - 1846.7) < 0.6)
assert.ok(Math.abs(plane.toFeet({ longitude: -82.5 + 1 / 60, latitude: 27.95 }).eastFt * 0.3048 - 1640.2) < 1.5)
near(scaleForZoom(zoomForScale(4, 27.95), 27.95), 4)

// One length at a time
assert.equal(lengthSource(fresh), 'unknown')
const typed = projectReducer(gated, { type: 'yard', yard: { ...emptyYard, length: '150' } })
assert.equal(lengthSource(typed), 'manual', 'a drawing alone changes nothing')
const accepted = act(typed, { type: 'accept' })
assert.deepEqual([lengthSource(accepted), accepted.yard.length], ['sample', ''])
for (const edit of [{ type: 'move', id: b, to: { eastFt: 0, northFt: 70 } }, { type: 'place-gate', run: first, centerFt: 20 }, { type: 'clear' }, { type: 'undo' }] as PlanAction[]) assert.equal(lengthSource(act(accepted, edit)), 'unknown', `${edit.type} takes the acceptance back`)
assert.equal(lengthSource(projectReducer(accepted, { type: 'yard', yard: { ...accepted.yard, needsMeasuring: true } })), 'unknown')
assert.equal(lengthSource(projectReducer(accepted, { type: 'yard', yard: { ...accepted.yard, timing: 'soon' } })), 'sample')
assert.equal(lengthSource(projectReducer(accepted, { type: 'design', action: { type: 'finish', finish: 'sand' } })), 'sample')
const crossing = act(fresh, ...[[0, 0], [20, 20], [20, 0], [0, 20]].map(([eastFt, northFt]) => ({ type: 'add', at: { eastFt, northFt } }) as PlanAction), { type: 'accept' })
assert.equal(lengthSource(crossing), 'unknown', 'a broken line can not be accepted')

// What the installer gets
const cedar = projectReducer(accepted, { type: 'design', action: { type: 'preset', design: { style: 'horizontal-wood', finish: 'cedar', height: 6, gate: 'walk' } } })
const send = (project: Project, reference: string) => buildRequest({ business: mangroveLine, design: project.design.design, form: project.yard, picture: null, sketch: project.plan.sketch, reference })
const request = send(cedar, 'DEMO-PLAN1')
assert.deepEqual(planLines(request), [
  'Sample plan • 6 ft horizontal cedar',
  'Approx. 200 ft including gate • 196 ft excluding opening',
  'A–B 60 ft • B–C 80 ft • C–D 60 ft',
  'One 4 ft walk gate on A–B, center 15 ft from A',
  'Installer to confirm measurements and boundaries.',
])
assert.equal(requestSentence(request), '6 ft horizontal cedar, 4 ft walk gate, about 200 ft drawn.')
const changed = send(act(cedar, { type: 'move', id: b, to: { eastFt: 0, northFt: 70 } }), 'DEMO-PLAN2')
assert.equal(planLines(changed)[1], 'Approx. 210.6 ft including gate • 206.6 ft excluding opening')
assert.equal(planLines(request)[1], 'Approx. 200 ft including gate • 196 ft excluding opening', 'the sent one stays')
assert.throws(() => { (request.plan!.points[0] as { eastFt: number }).eastFt = 5 }, TypeError)
assert.ok(missingInfo(send(act(cedar, { type: 'gate', gate: 'on-site' }), 'DEMO-PLAN3')).includes('Where the gate should go'))
assert.ok(!('plan' in buildRequest({ business: mangroveLine, design: null, form: emptyYard, picture: null })), 'the quick request looks like before')
assert.ok(!/p\d|east|north|plan|route|15|200/.test(designQuery(cedar.design.design)), 'nothing of the drawing in a link')

// A line over a real map is never written to storage
const data = new Map<string, string>()
const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), removeItem: (key: string) => void data.delete(key) } as unknown as Storage
const inbox = sampleInbox('test', () => storage)
inbox.send(request)
const real = buildRequest({ business: mangroveLine, design: cedar.design.design, form: emptyYard, picture: null, sketch: { ...cedar.plan.sketch, source: 'live-map' }, reference: 'DEMO-LIVE1' })
assert.equal(inbox.send(real).length, 2)
assert.equal(inbox.send(real).length, 2)
assert.ok(!JSON.stringify(Array.from(data)).includes('DEMO-LIVE1'))
inbox.clear()
assert.equal(inbox.list().length, 0)

console.log('fence plan: all tests passed')
