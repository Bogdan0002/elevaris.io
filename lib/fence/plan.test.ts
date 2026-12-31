// npx -y tsx lib/fence/plan.test.ts
import assert from 'node:assert/strict'
import { mangroveLine } from './business'
import { designQuery, plainDesign } from './design'
import { localPlane, scaleForZoom, zoomForScale } from './geo'
import { sampleInbox } from './inbox'
import { layoutRoute } from './layout'
import { layoutOf, layoutReview, lengthSource, lookOf, projectReducer, startProject, type Project, type ProjectAction } from './project'
import { buildRequest, emptyYard, missingInfo, planLines, requestRows, requestSentence, requestText } from './request'
import { MAX_POINTS, addPoint, freeSpot, gateNotes, gateSwings, readRoute, slidePath, straighten, type Sketch, wallsOf, distanceFt } from './route'
import { fitBlock, panBy, toScreen, toYard, zoomAt } from './view'
import { SAMPLE_GATE_FT, YARD } from './yard'

const near = (actual: number, expected: number, message?: string) => assert.ok(Math.abs(actual - expected) < 1e-6, `${message ?? ''} ${actual} is not ${expected}`)
const line = (points: number[][], closed = false): Sketch => ({ source: 'sample', closed, skipped: [], gates: [], points: points.map(([eastFt, northFt], i) => ({ id: `p${i}`, eastFt, northFt })) })
const kinds = (sketch: Sketch) => readRoute(sketch).issues.map((issue) => issue.kind)
const reduce = projectReducer(mangroveLine)
const act = (project: Project, ...actions: ProjectAction[]) => actions.reduce(reduce, project)
const route = (project: Project) => readRoute(project.sketch)
const at = (eastFt: number, northFt: number) => ({ type: 'add', at: { eastFt, northFt } }) as const
const fresh = startProject(mangroveLine)
const gateId = (project: Project, i = 0) => project.sketch.gates[i].id

// The sample: 60 + 80 + 60, and the gate takes 4 ft out of the panels but not out of the total
const loaded = act(fresh, { type: 'gate-add', kind: 'walk' }, { type: 'load-sample' })
assert.deepEqual(route(loaded).runs.map((run) => [run.name, run.lengthFt]), [['A–B', 60], ['B–C', 80], ['C–D', 60]])
near(route(loaded).totalFt, 200)
near(route(loaded).netFt, 200, 'no gate placed yet')
assert.equal(loaded.sketch.gates[0].placement, null, 'no run is picked for the homeowner')
const [first, back, last] = route(loaded).runs.map((run) => run.id)
const g = gateId(loaded)
const gated = act(loaded, { type: 'gate-place', id: g, run: first, centerFt: SAMPLE_GATE_FT })
assert.deepEqual([route(gated).gates[0].fromFt, route(gated).gates[0].toFt], [13, 17])
near(route(gated).netFt, 196)
near(route(gated).totalFt, 200)

// A second, wide gate: 200 ft with a 4 ft and a 12 ft opening is 184 ft of panels
const asked = act(gated, { type: 'gate-add', kind: 'double' })
near(route(asked).netFt, 196, 'a gate without a place takes nothing off')
assert.equal(route(asked).unplaced.length, 1)
const two = act(asked, { type: 'gate-place', id: gateId(asked, 1), run: back, centerFt: 40 })
assert.deepEqual([route(two).totalFt, route(two).netFt, route(two).gates.length], [200, 184, 2])
assert.equal(route(two).gates[1].hingesFt.length, 2, 'both leaves have hinges')
const close = act(two, { type: 'gate-place', id: gateId(two, 1), run: first, centerFt: 22 })
assert.deepEqual(kinds(close.sketch), ['gates'])
assert.equal(layoutOf(act(close, { type: 'accept' })), 'edited', 'overlapping gates can not be accepted')
assert.match(layoutReview(close)!.problem!, /gate/i, 'and the review says why')
const free = freeSpot(close.sketch, gateId(close, 1), { run: first, centerFt: 22 })!
assert.equal(free.run, first)
assert.deepEqual(kinds(act(close, { type: 'gate-place', id: gateId(close, 1), ...free }).sketch), [], 'the suggested spot is free')
assert.equal(act(gated, { type: 'gate-change', id: g, change: { widthFt: 6 } }).sketch.gates[0].placement?.centerFromStartFt, 15)
near(route(act(gated, { type: 'gate-place', id: g, run: first, centerFt: 3 }, { type: 'gate-change', id: g, change: { widthFt: 6 } })).gates[0].centerFt, 4, 'a wider gate moves off the corner')

// One timeline for style, gates and line
const metal = act(gated, { type: 'design', action: { type: 'style', style: 'flat-top-aluminum' } })
assert.equal(metal.sketch, gated.sketch)
assert.equal(act(metal, { type: 'undo' }).design, gated.design)
const noGate = act(gated, { type: 'gate-remove', id: g })
assert.equal(noGate.sketch.gates.length, 0)
near(route(act(noGate, { type: 'undo' })).gates[0].centerFt, 15)
const b = loaded.sketch.points[1].id
const dragged = act(gated, { type: 'move', id: b, to: { eastFt: 0, northFt: 70 } })
near(route(dragged).totalFt, 70 + Math.hypot(80, 10) + 60)
assert.equal(route(dragged).totalFt.toFixed(2), '210.62')
near(route(dragged).gates[0].centerFt, 15)
assert.equal(dragged.sketch.gates[0].check, 'moved')
const undone = act(dragged, { type: 'undo' })
assert.equal(undone.sketch, gated.sketch, 'exactly what it was')
assert.equal(act(undone, { type: 'redo' }).sketch, dragged.sketch)

// Looks from the homepage: they bring a gate, but never take away one that was asked for
const card = act(fresh, { type: 'look', look: { design: plainDesign('horizontal-wood'), gates: [{ kind: 'walk', widthFt: 4 }] } })
assert.deepEqual([card.design.style, card.sketch.gates.length], ['horizontal-wood', 1])
assert.equal(act(two, { type: 'look', look: { design: plainDesign('vinyl-picket'), gates: [] } }).sketch, two.sketch)

// Right angle, open and closed on purpose
const corner = act(fresh, at(0, 0), at(30, 0), at(30, 40), { type: 'finish' })
near(route(corner).totalFt, 70, 'finishing closes nothing')
const loop = act(corner, { type: 'close', closed: true })
near(route(loop).totalFt, 120)
assert.equal(loop.sketch.points.length, 3, 'no doubled point')
assert.equal(act(fresh, at(0, 0), { type: 'finish' }).finished, false)
assert.equal(act(corner, { type: 'remove', id: corner.sketch.points[0].id }, { type: 'close', closed: true }).sketch.closed, false, 'two points are not a loop')

// Taking single runs away: the rest stays where it is
const lot = act(fresh, at(0, 0), at(80, 0), at(80, 60), at(0, 60), { type: 'close', closed: true })
const front = route(lot).runs[0].id
const open = act(lot, { type: 'remove-run', run: front })
assert.deepEqual([route(open).runs.length, route(open).totalFt, route(open).open.length, open.sketch.points.length], [3, 200, 1, 4])
near(route(act(open, { type: 'restore-run', run: front })).totalFt, 280)
const apart = act(open, { type: 'remove-run', run: route(lot).runs[2].id })
assert.deepEqual([route(apart).totalFt, route(apart).ok], [120, true], 'two separate sides')
assert.equal(act(gated, { type: 'remove-run', run: last }).sketch.points.length, 3, 'a loose end takes its corner along')
const lostGate = act(gated, { type: 'remove-run', run: first })
assert.deepEqual([lostGate.sketch.gates[0].placement, lostGate.sketch.gates[0].check], [null, 'lost'])
const shifted = act(gated, { type: 'move-run', run: back, by: { eastFt: 0, northFt: -10 } })
assert.deepEqual(route(shifted).runs.map((run) => run.lengthFt), [50, 80, 50])

// A proposal is one step, stays available, and is taken back like anything else
const proposed = act(fresh, { type: 'propose', points: [{ eastFt: 0, northFt: 0 }, { eastFt: 80, northFt: 0 }, { eastFt: 80, northFt: 60 }, { eastFt: 0, northFt: 60 }], closed: true, skipped: [0] })
near(route(proposed).totalFt, 200)
const bent = act(proposed, { type: 'move', id: proposed.sketch.points[2].id, to: { eastFt: 90, northFt: 70 } })
near(route(act(bent, { type: 'restore-proposal' })).totalFt, 200)
assert.equal(act(proposed, { type: 'undo' }).sketch.points.length, 0)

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

// Gate edges: 1 ft beyond the opening on both sides
const withGate = (...points: [number, number][]) => { const drawn = act(fresh, { type: 'gate-add', kind: 'walk' }, ...points.map(([e, n]) => at(e, n))); return { drawn, id: gateId(drawn), run: route(drawn).runs[0].id } }
const six = withGate([0, 0], [6, 0])
near(route(act(six.drawn, { type: 'gate-place', id: six.id, run: six.run, centerFt: 0 })).gates[0].centerFt, 3)
const five = withGate([0, 0], [5.9, 0])
assert.equal(act(five.drawn, { type: 'gate-place', id: five.id, run: five.run, centerFt: 3 }), five.drawn)
near(route(act(loaded, { type: 'gate-place', id: g, run: first, centerFt: 0 })).gates[0].centerFt, 3)
near(route(act(loaded, { type: 'gate-place', id: g, run: first, centerFt: 60 })).gates[0].centerFt, 57)

// Splitting, shortening and deleting under a gate
const split = act(gated, { type: 'split', run: first })
near(route(split).totalFt, 200)
assert.deepEqual([route(split).gates[0].run.name, route(split).gates[0].centerFt], ['A–B', 15], 'it stands where it stood')
const late = act(loaded, { type: 'gate-place', id: g, run: first, centerFt: 50 }, { type: 'split', run: first })
assert.deepEqual([route(late).gates[0].run.name, route(late).gates[0].centerFt], ['B–C', 20])
const through = act(loaded, { type: 'gate-place', id: g, run: first, centerFt: 30 }, { type: 'split', run: first })
assert.deepEqual([through.sketch.gates[0].placement, through.sketch.gates[0].check, route(through).netFt], [null, 'lost', 200])
for (const lost of [act(gated, { type: 'move', id: b, to: { eastFt: 0, northFt: 17.5 } }), act(gated, { type: 'remove', id: b })]) {
  assert.equal(lost.sketch.gates[0].check, 'lost')
  assert.equal(route(act(lost, { type: 'undo' })).gates[0].centerFt, 15)
}
assert.equal(route(act(gated, { type: 'move', id: b, to: { eastFt: 0, northFt: 18 } })).gates[0].centerFt, 15, 'just enough room')

// Limits, clearing, straightening, another property
let many = line([])
for (let i = 0; i < 40; i++) many = addPoint(many, `q${i}`, { eastFt: i * 3, northFt: i % 2 })
assert.equal(many.points.length, MAX_POINTS)
assert.equal(readRoute(many).points[31].name, 'AF')
near(route(act(gated, { type: 'clear' }, { type: 'undo' })).netFt, 196)
assert.deepEqual(straighten([{ eastFt: 0, northFt: 0 }], { eastFt: 0.8, northFt: 40 }, 1.5), { eastFt: 0, northFt: 40 })
const elsewhere = act(metal, { type: 'new-place', source: 'live-map' })
assert.deepEqual([elsewhere.sketch.points.length, elsewhere.past.length, elsewhere.sketch.gates[0].placement, elsewhere.design.style], [0, 0, null, 'flat-top-aluminum'])

// Gates that move: into the yard, both leaves, and the room a slider needs
const inYard = gateSwings(route(gated).gates[0], 'left')
assert.ok(inYard[0].arc.every((tip) => tip.eastFt >= -1e-9), 'opens into the yard')
const outwards = act(gated, { type: 'gate-change', id: g, change: { opens: 'out' } })
assert.ok(gateSwings(route(outwards).gates[0], 'left')[0].arc.every((tip) => tip.eastFt <= 1e-9))
near(route(outwards).gates[0].hingesFt[0], 17, 'left hinges seen from outside')
near(route(act(gated, { type: 'gate-change', id: g, change: { hinge: 'right' } })).gates[0].hingesFt[0], 13)
assert.deepEqual(gateNotes(route(gated), YARD.house), [])
const tight = act(fresh, { type: 'gate-add', kind: 'walk' }, at(0, 0), at(0, 8), at(3, -6))
assert.deepEqual(gateNotes(route(act(tight, { type: 'gate-place', id: gateId(tight), run: route(tight).runs[0].id, centerFt: 3 }))).map((note) => note.kind), ['swing'])
const slider = act(loaded, { type: 'gate-change', id: g, change: { kind: 'slide' } }, { type: 'gate-place', id: g, run: first, centerFt: 10 })
const path = slidePath(route(slider).gates[0], 'left')!
assert.deepEqual([path.fromFt, path.toFt, path.fits], [-8, 4, false], 'right, seen from the west, is towards A')
assert.deepEqual(gateNotes(route(slider)).map((note) => note.kind), ['travel'])
assert.deepEqual(gateNotes(route(act(slider, { type: 'gate-change', id: g, change: { slides: 'left' } }))), [])

// 3D layout: every post once, nothing across a gate, good side out in both directions
const spotKey = (x: number, z: number) => `${x.toFixed(3)},${z.toFixed(3)}`
function postsOf(sketch: Sketch) {
  const layout = layoutRoute(readRoute(sketch), 0.1, 2.44)
  const spots = [...layout.corners.map((post) => spotKey(post.x, post.z)), ...layout.runs.flatMap((run) => run.posts.map(({ s }) => spotKey(run.x + Math.cos(run.yaw) * s, run.z - Math.sin(run.yaw) * s)))]
  assert.equal(new Set(spots).size, spots.length, 'two posts in one spot')
  return layout
}
const flipped: Sketch = { ...gated.sketch, points: [...gated.sketch.points].reverse(), gates: [] }
for (const [sketch, corners] of [[gated.sketch, 4], [two.sketch, 4], [loaded.sketch, 4], [flipped, 4], [loop.sketch, 3], [open.sketch, 4], [apart.sketch, 4], [line([[0, 0], [30, 0], [30, 30], [15, 10], [0, 30]], true), 5]] as [Sketch, number][]) {
  const layout = postsOf(sketch)
  for (const run of layout.runs) {
    const bays = run.bays.reduce((sum, bay) => sum + bay.to - bay.from, 0)
    near(bays, run.length - run.gates.reduce((sum, gate) => sum + gate.to - gate.from, 0), 'bays fill the run')
    assert.ok(run.bays.every((bay) => bay.to > bay.from && bay.to - bay.from <= 2.44 + 1e-6))
    for (const gate of run.gates) assert.ok(run.bays.every((bay) => bay.to <= gate.from + 1e-9 || bay.from >= gate.to - 1e-9), 'nothing across the opening')
  }
  assert.equal(layout.corners.length, corners)
}
assert.equal(postsOf(apart.sketch).corners.filter((post) => post.loose).length, 4, 'two separate sides have four loose ends')
const left = postsOf(gated.sketch).runs.find((run) => run.gates.length)!
assert.ok(Math.sin(left.yaw) < 0, 'walked from B to A, so west is the good side')
near((left.length - (left.gates[0].from + left.gates[0].to) / 2) / 0.3048, 15, 'the gap sits on the mark')
near(left.gates[0].to - left.gates[0].from - 0.1, 4 * 0.3048, 'the clear opening')
const outward = (sketch: Sketch) => postsOf(sketch).runs.map((run) => spotKey(Math.sin(run.yaw), Math.cos(run.yaw))).sort()
assert.deepEqual(outward(flipped), outward(loaded.sketch), 'drawing it backwards turns no panel around')

// The flat view: there and back, and nothing measured in pixels
const view = fitBlock({ width: 390, height: 520 }, YARD.view, YARD.picture)
for (const point of [{ eastFt: 0, northFt: 0 }, { eastFt: 80, northFt: 60 }]) for (const seen of [view, zoomAt(view, 2.3, 100, 300, YARD.picture), panBy(view, 40, -25, YARD.picture)]) {
  const again = toYard(seen, ...toScreen(seen, point))
  near(again.eastFt, point.eastFt)
  near(again.northFt, point.northFt)
}
const spot = toYard(view, 100, 300)
const closer = zoomAt(view, 2, 100, 300, YARD.picture)
near(toScreen(closer, spot)[0], 100, 'zooming holds the spot under the finger')
near(toScreen(closer, spot)[1], 300)

// Real coordinates, tested with an invented origin near Tampa's latitude
const plane = localPlane({ longitude: -82.5, latitude: 27.95 })
const returned = plane.toFeet(plane.toGeo({ eastFt: 80, northFt: 60 }))
near(returned.eastFt, 80)
near(returned.northFt, 60)
// One minute of arc along the ground at this latitude, from the ellipsoid.
assert.ok(Math.abs(plane.toFeet({ longitude: -82.5, latitude: 27.95 + 1 / 60 }).northFt * 0.3048 - 1846.7) < 0.6)
assert.ok(Math.abs(plane.toFeet({ longitude: -82.5 + 1 / 60, latitude: 27.95 }).eastFt * 0.3048 - 1640.2) < 1.5)
near(scaleForZoom(zoomForScale(4, 27.95), 27.95), 4)

// One length at a time
assert.equal(lengthSource(fresh), 'unknown')
const typed = act(gated, { type: 'yard', yard: { ...emptyYard, length: '150' } })
assert.equal(lengthSource(typed), 'manual', 'a drawing alone changes nothing')
const onSample = act(typed, { type: 'accept' })
assert.deepEqual([layoutOf(onSample), lengthSource(onSample), onSample.yard.length], ['confirmed', 'manual', '150'], 'the sample yard never replaces what the homeowner said')
// The same line over a real place
const onSite = (project: Project): Project => ({ ...project, sketch: { ...project.sketch, source: 'live-map' } })
const accepted = act(onSite(typed), { type: 'accept' })
assert.deepEqual([lengthSource(accepted), accepted.yard.length], ['mapped', ''])
for (const edit of [{ type: 'move', id: b, to: { eastFt: 0, northFt: 70 } }, { type: 'gate-place', id: g, run: first, centerFt: 20 }, { type: 'gate-change', id: g, change: { widthFt: 5 } }, { type: 'clear' }, { type: 'undo' }] as ProjectAction[]) assert.equal(lengthSource(act(accepted, edit)), 'unknown', `${edit.type} takes the acceptance back`)
assert.equal(lengthSource(act(accepted, { type: 'yard', yard: { ...accepted.yard, needsMeasuring: true } })), 'unknown')
assert.equal(lengthSource(act(accepted, { type: 'yard', yard: { ...accepted.yard, timing: 'soon' } })), 'mapped')
const recolored = act(accepted, { type: 'design', action: { type: 'finish', finish: 'sand' } })
assert.equal(lengthSource(recolored), 'mapped', 'a new color leaves the measurements alone')
assert.equal(lengthSource(act(recolored, { type: 'undo' })), 'mapped', 'and so does undoing it')
assert.equal(lengthSource(act(fresh, at(0, 0), at(20, 20), at(20, 0), at(0, 20), { type: 'accept' })), 'unknown', 'a broken line can not be accepted')

// The one question before a request. It comes back after every change and never for a line that was decided about
{
  assert.equal(layoutReview(fresh), null, 'nothing drawn, nothing to ask')
  const open = layoutReview(gated)!
  assert.deepEqual([layoutOf(gated), open.problem, Math.round(open.grossFt), Math.round(open.netFt), open.example, open.changed], ['edited', null, 200, 196, true, false])
  assert.equal(layoutReview(onSample), null)
  const moved = act(onSample, { type: 'move', id: b, to: { eastFt: 0, northFt: 70 } })
  assert.deepEqual([layoutOf(moved), layoutReview(moved)!.changed, Math.round(layoutReview(moved)!.grossFt)], ['edited', true, 211], 'the review shows the new line, not the confirmed one')
  assert.equal(layoutOf(act(moved, { type: 'undo' })), 'edited', 'undo does not bring an old yes back')
  assert.equal(layoutOf(act(onSample, { type: 'gate-change', id: g, change: { widthFt: 5 } })), 'edited', 'a wider gate changes the net length')
  assert.equal(layoutOf(act(onSample, { type: 'design', action: { type: 'style', style: 'vinyl-privacy' } })), 'confirmed', 'a new style after the map keeps the yes')
  assert.equal(layoutReview(act(gated, { type: 'clear' })), null, 'a deleted line is gone')
  const out = act(gated, { type: 'exclude' })
  assert.deepEqual([layoutOf(out), layoutReview(out)], ['excluded', null])
  assert.equal(layoutOf(act(out, { type: 'exclude' })), 'excluded', 'twice is the same as once')
  assert.equal(layoutOf(act(onSample, { type: 'accept' })), 'confirmed')
  assert.equal(layoutReview(act(out, { type: 'move', id: b, to: { eastFt: 0, northFt: 70 } }))!.changed, false, 'a new line is a new question')
  assert.equal(layoutOf(act(out, { type: 'accept' })), 'confirmed', 'and a no can become a yes')
  const help = act(typed, { type: 'exclude', help: true })
  assert.deepEqual([help.yard.needsMeasuring, help.yard.length, help.design, help.sketch.gates], [true, '', typed.design, typed.sketch.gates], 'asking for help keeps the design and the gates')
  const one = act(fresh, at(0, 0))
  assert.match(layoutReview(one)!.problem!, /one corner/)
  assert.equal(layoutReview(act(accepted, { type: 'new-place', source: 'live-map', invented: true })), null)
  const madeUp = act(fresh, { type: 'new-place', source: 'live-map', invented: true }, { type: 'propose', points: [{ eastFt: 0, northFt: 0 }, { eastFt: 0, northFt: 50 }], closed: false, skipped: [] })
  assert.deepEqual([layoutOf(madeUp), layoutReview(madeUp)!.example], ['suggested', true], 'a made-up address is an example too')
}

// What the installer gets
const cedar = act(onSample, { type: 'look', look: { design: plainDesign('horizontal-wood'), gates: [] } })
const send = (project: Project, reference: string) => buildRequest({ business: mangroveLine, design: project.design, form: project.yard, picture: null, sketch: project.sketch, accepted: layoutOf(project) === 'confirmed', house: YARD.house, reference })
const request = send(act(cedar, { type: 'yard', yard: emptyYard }), 'DEMO-PLAN1')
assert.deepEqual(planLines(request), [
  'Sample yard · illustrative only. Not the homeowner’s lot, so none of these lengths are measurements.',
  'About 200 ft of fence line, 196 ft of it without the gate openings.',
  'A–B 60 ft, B–C 80 ft, C–D 60 ft.',
  '4 ft walk gate on A–B, center 15 ft from A. Hinges on the left, opens into the yard.',
  'The real yard still has to be measured.',
])
assert.equal(requestSentence(request), '6 ft horizontal cedar, 4 ft walk gate, actual length unknown.')
assert.deepEqual([request.yard.lengthFt, request.yard.lengthStatus], [null, 'not-given'])
assert.deepEqual(requestRows(request).filter(([label]) => /Length|Sample/.test(label)), [['Length', 'Actual length unknown'], ['Sample yard · illustrative only', '200 ft of line, 196 ft without the gates']])
assert.equal(requestSentence(send(cedar, 'DEMO-PLAN6')), '6 ft horizontal cedar, 4 ft walk gate, about 150 ft.', 'what they typed stays their length')
const site = send(act(onSite(cedar), { type: 'accept' }), 'DEMO-PLAN7')
assert.equal(requestSentence(site), '6 ft horizontal cedar, 4 ft walk gate, about 200 ft drawn.')
assert.equal(planLines(site)[planLines(site).length - 1], 'The installer confirms measurements and boundaries on site.')
const both = send(act(two, { type: 'accept' }), 'DEMO-PLAN4')
assert.deepEqual([both.plan!.netFt, both.gates.length], [184, 2])
const changed = send(act(cedar, { type: 'move', id: b, to: { eastFt: 0, northFt: 70 } }, { type: 'accept' }), 'DEMO-PLAN2')
assert.equal(planLines(changed)[1], 'About 210.6 ft of fence line, 206.6 ft of it without the gate openings.')
assert.equal(planLines(request)[1], 'About 200 ft of fence line, 196 ft of it without the gate openings.', 'the sent one stays')
assert.throws(() => { (request.plan!.points[0] as { eastFt: number }).eastFt = 5 }, TypeError)
assert.ok(missingInfo(send(act(cedar, { type: 'gate-on-site', id: g }, { type: 'accept' }), 'DEMO-PLAN3')).includes('Where the 4 ft walk gate should go'))
const without = send(act(cedar, { type: 'yard', yard: emptyYard }, { type: 'exclude' }), 'DEMO-PLAN5')
assert.ok(!('plan' in without), 'only an accepted line is sent')
assert.doesNotMatch(requestText(without), /200|196|15 ft|A–B|Sample yard/, 'and nothing of it is left in the text')
assert.deepEqual(without.gates.map((gate) => [gate.label, gate.position]), [['4 ft walk gate', null]], 'the gate stays as a wish')
assert.ok(!/p\d|east|north|plan|route|15|200/.test(designQuery(lookOf(cedar))), 'nothing of the drawing in a link')

// A line over a real map is never written to storage
const data = new Map<string, string>()
const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), removeItem: (key: string) => void data.delete(key) } as unknown as Storage
const inbox = sampleInbox('test', () => storage)
inbox.send(request)
const real = buildRequest({ business: mangroveLine, design: cedar.design, form: emptyYard, picture: null, sketch: { ...cedar.sketch, source: 'live-map' }, accepted: true, reference: 'DEMO-LIVE1' })
assert.equal(real.plan!.origin, 'drawn')
assert.equal(inbox.send(real).length, 2)
assert.ok(!JSON.stringify(Array.from(data)).includes('DEMO-LIVE1'))

// The plain wall for Google's 3D view: the openings stay open, and the pieces add up to the net length
{
  const base: Sketch = { source: 'sample', closed: false, points: [{ id: 'a', eastFt: 0, northFt: 0 }, { id: 'b', eastFt: 0, northFt: 60 }, { id: 'c', eastFt: 80, northFt: 60 }, { id: 'd', eastFt: 80, northFt: 0 }], gates: [], skipped: [] }
  assert.equal(wallsOf(readRoute(base)).length, 3)
  const gate = (id: string, kind: 'walk' | 'double', widthFt: number, centerFromStartFt: number) => ({ id, kind, widthFt, hinge: 'left', opens: 'in', slides: 'left', powered: false, placement: { fromId: 'a', toId: 'b', centerFromStartFt } }) as unknown as Sketch['gates'][number]
  const two = readRoute({ ...base, gates: [gate('g2', 'double', 12, 40), gate('g1', 'walk', 4, 15)] })
  const walls = wallsOf(two)
  assert.equal(two.netFt, 184)
  assert.equal(walls.length, 5)
  assert.ok(Math.abs(walls.reduce((sum, wall) => sum + distanceFt(wall.from, wall.to), 0) - 184) < 1e-9)
}
console.log('fence plan: all tests passed')
