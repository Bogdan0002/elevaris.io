// npx -y tsx lib/fence/suggest.test.ts
import assert from 'node:assert/strict'
import { localPlane } from './geo'
import { SAMPLE_PROPERTY, boxOfHouse, houseFromBox, type House, type Lot, type Source } from './property'
import { MAX_POINTS, distanceFt, readRoute, signedArea, type Sketch, type XY } from './route'
import { insideRing, lotProblem, lotStretches, ringDistance, simplifyRing, streetGuess, suggestRoute, type SuggestInput, type Suggestion } from './suggest'

// Every lot here is made up.
const invented: Source = { name: 'Invented test lot' }
const xy = (list: number[][]): XY[] => list.map(([eastFt, northFt]) => ({ eastFt, northFt }))
const lot = (list: number[][], holes: number[][][] = []): Lot => ({ ring: xy(list), holes: holes.map(xy), source: invented })
const house = (list: number[][]): House => ({ ring: xy(list), wallFt: null, ridgeFt: null, roof: null, source: invented })
const box = (west: number, south: number, east: number, north: number) => [[west, south], [east, south], [east, north], [west, north]]
const pairs = (points: XY[]) => points.map((p) => [Math.round(p.eastFt * 100) / 100 + 0, Math.round(p.northFt * 100) / 100 + 0])
const turned = (list: XY[], degrees: number, by: XY = { eastFt: 0, northFt: 0 }) => { const a = (degrees * Math.PI) / 180; return list.map((p) => ({ eastFt: p.eastFt * Math.cos(a) - p.northFt * Math.sin(a) + by.eastFt, northFt: p.eastFt * Math.sin(a) + p.northFt * Math.cos(a) + by.northFt })) }
const sketchOf = (line: Extract<Suggestion, { ok: true }>): Sketch => ({ source: 'sample', closed: line.closed, gates: [], points: line.points.map((p, i) => ({ id: `p${i}`, ...p })), skipped: line.skipped.map((i) => `p${i}>p${(i + 1) % line.points.length}`) })

/** Every good answer has to pass these, whatever the lot looks like. */
function good(input: SuggestInput) {
  const line = suggestRoute(input)
  assert.ok(line.ok, line.ok ? '' : line.text)
  const route = readRoute(sketchOf(line))
  assert.ok(route.ok, JSON.stringify(route.issues))
  assert.ok(line.points.length <= MAX_POINTS)
  for (const run of route.runs) for (let t = 0.01; t < 1; t += 0.01) {
    const at = { eastFt: run.from.eastFt + (run.to.eastFt - run.from.eastFt) * t, northFt: run.from.northFt + (run.to.northFt - run.from.northFt) * t }
    assert.ok(insideRing(input.lot.ring, at) || ringDistance(input.lot.ring, at) < 1.1, 'the line leaves the lot')
    for (const building of [input.house, ...(input.others ?? [])]) if (building) assert.ok(!insideRing(building.ring, at) || ringDistance(building.ring, at) < 0.3, 'the line crosses a building')
  }
  return { line, route }
}
const refused = (input: SuggestInput) => { const line = suggestRoute(input); assert.ok(!line.ok); assert.ok(line.text.length > 10); return line.reason }

// The sample: exactly the U everybody knows
const sample = { lot: SAMPLE_PROPERTY.lot!, house: SAMPLE_PROPERTY.house, street: SAMPLE_PROPERTY.street, choice: 'backyard' as const, otherStreets: [] }
const known = good(sample)
assert.deepEqual(known.line, { ok: true, points: xy([[0, 0], [0, 60], [80, 60], [80, 0]]), closed: false, skipped: [], notes: [], confident: true })
assert.deepEqual(known.route.runs.map((run) => run.lengthFt), [60, 80, 60])
assert.equal(known.route.totalFt, 200)
assert.deepEqual(pairs(good({ ...sample, returns: true }).line.points), [[15, 0], [0, 0], [0, 60], [80, 60], [80, 0], [65, 0]])
assert.deepEqual(pairs(good({ ...sample, choice: 'back' }).line.points), [[0, 60], [80, 60]])
assert.match(good({ ...sample, otherStreets: undefined }).line.notes.join(), /also runs along a street/, 'nobody asked about a second street, so it is mentioned')

// Names, and picking sides by any stretch of them
const names = lotStretches(sample.lot, 0)
assert.deepEqual(names.map((side) => side.name), ['Street side', 'Right side', 'Back', 'Left side'])
assert.deepEqual(names.map((side) => side.index), [0, 1, 2, 3])
assert.deepEqual(names[2].middle, { eastFt: 40, northFt: 60 })
assert.deepEqual(lotStretches(sample.lot).map((side) => side.name), ['Side 1', 'Side 2', 'Side 3', 'Side 4'], 'no side is called back before someone says where the street is')
const twoSides = good({ ...sample, choice: 'sides', sides: [1, 3] })
assert.deepEqual([pairs(twoSides.line.points), twoSides.line.skipped, twoSides.route.totalFt], [[[0, 0], [0, 60], [80, 60], [80, 0]], [1], 120], 'the back stays open')
assert.deepEqual(good({ ...sample, choice: 'sides', sides: [1, 2, 3] }).line.points, known.line.points)
const around = good({ ...sample, choice: 'sides', sides: [0, 1, 2, 3] })
assert.ok(around.line.closed)
assert.equal(around.route.totalFt, 2 * (80 + 122))
assert.match(around.line.notes.join(), /along a street/)
assert.equal(refused({ ...sample, choice: 'sides', sides: [] }), 'unusual')

// North is not the back. The same lot, seen from every side, always gives the same fence
assert.equal(refused({ ...sample, street: null }), 'needs-street')
assert.equal(refused({ ...sample, street: 17 }), 'needs-street')
for (const degrees of [30, 90, 137, 180, 251]) {
  const place = { eastFt: 40, northFt: -25 }
  const { line, route } = good({ ...sample, lot: { ...sample.lot, ring: turned(sample.lot.ring, degrees, place) }, house: { ...sample.house!, ring: turned(sample.house!.ring, degrees, place) } })
  const expected = turned(known.line.points, degrees, place)
  line.points.forEach((p, i) => assert.ok(distanceFt(p, expected[i]) < 1e-5, `${degrees} degrees`))
  assert.ok(Math.abs(route.totalFt - 200) < 1e-5)
}

// Clockwise, doubled first corner, points on straight lines: the same yard and the same numbers as before
const clockwise = { ...sample, lot: lot([[0, 0], [0, 60], [80, 60], [80, -62], [0, -62]]), street: 3 }
assert.ok(signedArea(clockwise.lot.ring) < 0)
assert.deepEqual(good(clockwise).line.points, known.line.points)
assert.deepEqual(lotStretches(clockwise.lot, 3).map((side) => side.name).sort(), ['Back', 'Left side', 'Right side', 'Street side'])
const dotted = { ...sample, lot: lot([[0, -62], [20, -62], [40, -62], [80, -62], [80, -20], [80, 60], [41, 60], [40, 60.1], [0, 60], [0, 10], [0, -62]]) }
for (const street of [0, 1, 2]) assert.deepEqual(good({ ...dotted, street }).line.points, known.line.points, 'any piece of the street side will do')
assert.equal(simplifyRing(dotted.lot.ring).length, 4)
assert.deepEqual(simplifyRing(xy([[40, 0], [80, 0], [80, 50], [0, 50], [0, 0]])).length, 4, 'also when the first point is not a corner')

// No house: asks, then uses what the homeowner set
assert.equal(refused({ ...sample, house: null }), 'needs-depth')
const set = good({ ...sample, house: null, startFt: 62 })
assert.deepEqual(set.line.points, known.line.points)
assert.match(set.line.notes.join(), /62 ft back from the street/)
assert.equal(good({ ...sample, house: null, choice: 'back' }).route.totalFt, 80, 'the back alone needs no house')
assert.equal(refused({ ...sample, house: null, startFt: 118 }), 'too-small')
assert.equal(refused({ ...sample, house: house(box(200, 200, 240, 240)) }), 'needs-depth', 'a house on some other lot is no help')
assert.ok(good({ ...sample, house: null, startFt: 62, returns: true }).line.notes.some((note) => /no pieces to the house/.test(note)))

// A turned house and an L-shaped one: each side starts at its own rear corner
const askew = good({ ...sample, house: { ...sample.house!, ring: turned(xy(box(-22, -15, 22, 15)), 12, { eastFt: 40, northFt: -15 }) }, returns: true })
assert.equal(askew.line.points.length, 6)
assert.ok(askew.line.points[1].northFt < askew.line.points[4].northFt)
const winged = good({ ...sample, house: house([[15, -40], [65, -40], [65, 0], [40, 0], [40, -25], [15, -25]]), returns: true })
assert.deepEqual(pairs(winged.line.points)[0], [40, 0], 'a deep recess is not the rear wall')

// Corner lots
const round = lot([[0, 0], [70, 0], [80, 3], [88, 9], [94, 18], [96, 28], [96, 120], [0, 120]])
const cornerHouse = house(box(20, 25, 70, 60))
assert.deepEqual(lotStretches(round, 0).map((side) => side.name), ['Street side', 'Right side', 'Back', 'Left side'])
const corner = good({ lot: round, house: cornerHouse, street: 0, choice: 'backyard' })
assert.deepEqual(pairs(corner.line.points), [[0, 60], [0, 120], [96, 120]])
assert.ok(!corner.line.confident)
assert.match(corner.line.notes.join(), /second street/)
const told = good({ ...sample, otherStreets: [3] })
assert.deepEqual(pairs(told.line.points), [[0, 60], [80, 60], [80, 0]])
assert.match(told.line.notes.join(), /second street/)
assert.match(good({ ...sample, otherStreets: [3], choice: 'sides', sides: [2, 3] }).line.notes.join(), /runs along a street/, 'their own pick stays, with a word of caution')
const cutCorner = good({ lot: lot([[0, 0], [70, 0], [90, 20], [90, 120], [0, 120]]), house: cornerHouse, street: 0, choice: 'backyard' })
assert.match(cutCorner.line.notes.join(), /may be a corner lot/)
assert.ok(!cutCorner.line.confident)

// Flag lot: a long entrance, and nothing along it
const flag = lot([[0, 0], [20, 0], [20, 110], [100, 110], [100, 210], [0, 210]])
const flagHouse = house(box(30, 125, 75, 160))
const flagged = good({ lot: flag, house: flagHouse, street: 0, choice: 'backyard', returns: true })
assert.deepEqual(pairs(flagged.line.points), [[30, 160], [0, 160], [0, 210], [100, 210], [100, 160], [75, 160]])
assert.equal(refused({ lot: flag, house: null, street: 0, choice: 'backyard', startFt: 40 }), 'needs-depth')
assert.equal(good({ lot: flag, house: null, street: 0, choice: 'backyard', startFt: 160 }).route.totalFt, 200)

// Which side is the street: only a lot that shows it
assert.equal(streetGuess(sample.lot, sample.house), null, 'a plain lot has two ends that look alike')
assert.equal(streetGuess(flag, flagHouse), 0)
const wedgeFront = [[0, 0], [6, 6], [14, 10], [24, 12], [34, 10], [42, 6], [48, 0]]
const wedge = lot([...wedgeFront, [96, 100], [-48, 100]])
assert.equal(lotStretches(wedge).length, 4, 'the curve is one side')
assert.ok([0, 1, 2, 3, 4, 5].includes(streetGuess(wedge, null)!))
const wedgeHouse = house(box(2, 32, 46, 62))
const pie = good({ lot: wedge, house: wedgeHouse, street: 0, choice: 'backyard', returns: true })
assert.equal(pie.line.points.length, 6)
assert.ok(pie.line.points[0].eastFt === 2 && pie.line.points[1].eastFt < -20)

// A rear made of several edges, and one with a curve
const jagged = good({ ...sample, lot: lot([[0, -62], [80, -62], [80, 40], [55, 40], [50, 62], [22, 70], [0, 58]]) })
assert.equal(jagged.route.runs.length, 6)
assert.equal(good({ ...sample, lot: lot([[0, -62], [80, -62], [80, 40], [55, 40], [50, 62], [22, 70], [0, 58]]), choice: 'back' }).line.points[0].eastFt, 0)
const arc = Array.from({ length: 61 }, (_, i) => [80 - i * (80 / 60), 60 + 14 * Math.sin((i / 60) * Math.PI)])
const curved = good({ ...sample, lot: lot([[0, -62], [80, -62], ...arc]) })
assert.ok(curved.line.points.length <= 20)
assert.ok(curved.route.totalFt > 200 && curved.route.totalFt < 210)

// Triangles have no back
const triangle = lot([[0, 0], [100, 0], [50, 120]])
assert.equal(refused({ lot: triangle, house: null, street: 0, choice: 'back' }), 'unusual')
assert.deepEqual(good({ lot: triangle, house: null, street: 0, choice: 'backyard', startFt: 60 }).line.points[1], { eastFt: 50, northFt: 120 })

// Houses on or over the lot line, sheds, narrow side yards
const flush = good({ ...sample, house: house(box(0, -34, 65, 0)), returns: true })
assert.deepEqual(pairs(flush.line.points)[0], [0, 0])
assert.match(flush.line.notes.join(), /only 0 ft between the house and the left side/)
const over = good({ ...sample, house: house(box(-6, -34, 60, 0)) })
assert.match(over.line.notes.join(), /crosses the lot line/)
assert.ok(!over.line.confident)
const narrow = good({ ...sample, house: house(box(3, -34, 65, 0)), returns: true })
assert.match(narrow.line.notes.join(), /left side yard is only 3 ft wide/)
assert.equal(good({ ...sample, house: house(box(1, -34, 65, 0)), returns: true }).line.points.length, 5, 'one foot is no fence')
const shed = house(box(30, 52, 42, 64))
const shedded = good({ ...sample, others: [shed] })
assert.equal(shedded.line.skipped.length, 1)
assert.ok(!shedded.line.confident)
assert.match(shedded.line.notes.join(), /building stands on the lot line/)
assert.ok(shedded.route.totalFt < 189 && shedded.route.totalFt > 186)
const blocked = good({ ...sample, others: [house(box(2, -6, 12, 8))], returns: true })
assert.match(blocked.line.notes.join(), /stands between the house and the left side/)
assert.equal(blocked.line.points.length, 5)

// Holes, and lots that can't be read
const holed = good({ ...sample, lot: { ...sample.lot, holes: [xy(box(30, 20, 50, 40))] } })
assert.deepEqual(holed.line.points, known.line.points)
assert.ok(!holed.line.confident)
assert.match(holed.line.notes.join(), /lies inside this lot/)
assert.equal(good({ ...sample, lot: { ...sample.lot, holes: [xy(box(30, 50, 50, 60))] } }).line.skipped.length, 1, 'a hole at the lot line breaks the fence')
assert.equal(lotProblem(sample.lot), null)
assert.equal(lotProblem(lot([[0, 0], [100, 100], [100, 0], [0, 100]]))?.reason, 'unusual')
assert.equal(lotProblem(lot(box(0, 0, 20, 20)))?.reason, 'too-small')
assert.equal(lotProblem(lot(box(0, 0, 2000, 2000)))?.reason, 'unusual')
assert.equal(lotProblem(lot([[0, 0], [50, 0]]))?.reason, 'unusual')
assert.equal(lotProblem(lot([[0, 0], [NaN, 0], [50, 50]]))?.reason, 'unusual')

// Lengths against a calculation of their own: great-circle math on the globe, nothing shared with geo.ts
function onTheGlobe(a: { longitude: number; latitude: number }, b: { longitude: number; latitude: number }) {
  // Vincenty's formula on WGS84, in feet.
  const [A, f] = [6378137, 1 / 298.257223563]
  const B = A * (1 - f)
  const rad = Math.PI / 180
  const L = (b.longitude - a.longitude) * rad
  const [u, v] = [a, b].map((p) => Math.atan((1 - f) * Math.tan(p.latitude * rad)))
  let lambda = L
  for (let i = 0; i < 50; i++) {
    const s = Math.hypot(Math.cos(v) * Math.sin(lambda), Math.cos(u) * Math.sin(v) - Math.sin(u) * Math.cos(v) * Math.cos(lambda))
    const c = Math.sin(u) * Math.sin(v) + Math.cos(u) * Math.cos(v) * Math.cos(lambda)
    const sigma = Math.atan2(s, c)
    const sinAlpha = (Math.cos(u) * Math.cos(v) * Math.sin(lambda)) / s
    const cos2 = 1 - sinAlpha ** 2
    const mid = c - (2 * Math.sin(u) * Math.sin(v)) / cos2
    const C = (f / 16) * cos2 * (4 + f * (4 - 3 * cos2))
    const next = L + (1 - C) * f * sinAlpha * (sigma + C * s * (mid + C * c * (-1 + 2 * mid ** 2)))
    if (Math.abs(next - lambda) < 1e-14) {
      const w = (cos2 * (A * A - B * B)) / (B * B)
      const K = 1 + (w / 16384) * (4096 + w * (-768 + w * (320 - 175 * w)))
      const M = (w / 1024) * (256 + w * (-128 + w * (74 - 47 * w)))
      const d = M * s * (mid + (M / 4) * (c * (-1 + 2 * mid ** 2) - (M / 6) * mid * (-3 + 4 * s ** 2) * (-3 + 4 * mid ** 2)))
      return (B * K * (sigma - d)) / 0.3048
    }
    lambda = next
  }
  throw new Error('no distance')
}
const plane = localPlane({ longitude: -82.5, latitude: 27.95 })
for (const [name, points, feetLong] of [
  ['100 ft baseline', xy([[0, 0], [100, 0]]), 100],
  ['L', xy([[0, 0], [30, 0], [30, 40]]), 70],
  ['turned U', turned(xy([[0, 0], [0, 60], [80, 60], [80, 0]]), 33, { eastFt: 120, northFt: -45 }), 200],
] as const) {
  const total = points.slice(1).reduce((sum, p, i) => sum + onTheGlobe(plane.toGeo(points[i]), plane.toGeo(p)), 0)
  assert.ok(Math.abs(total - feetLong) < 0.002, `${name}: ${total}`)
  const route = readRoute({ source: 'live-map', closed: false, skipped: [], gates: [], points: points.map((p, i) => ({ id: `p${i}`, ...plane.toFeet(plane.toGeo(p)) })) })
  assert.ok(Math.abs(route.totalFt - total) < 0.002, name)
}

// A house placed by hand: turning, moving and resizing come back as entered, and the suggestion uses it
for (const turn of [0, 17, 90, 233.5]) {
  const placed = { at: { eastFt: 41.5, northFt: -18 }, wideFt: 24, deepFt: 60, turn }
  const back = boxOfHouse({ house: houseFromBox(placed), lot: SAMPLE_PROPERTY.lot, street: 0 })
  assert.deepEqual([back.wideFt, back.deepFt, back.turn], [24, 60, turn])
  assert.ok(distanceFt(back.at, placed.at) < 1e-9)
}
const guess = boxOfHouse({ house: null, lot: SAMPLE_PROPERTY.lot, street: 0 })
assert.deepEqual([guess.wideFt, guess.turn], [50, 0])
assert.equal(boxOfHouse({ house: null, lot: null, street: null }).wideFt, 50)
const byHand = good({ ...sample, house: houseFromBox({ at: { eastFt: 40, northFt: -17 }, wideFt: 50, deepFt: 34, turn: 0 }) })
assert.ok(byHand.route.totalFt > 190 && byHand.route.totalFt < 290)
console.log('fence suggest: all tests passed')
