// npx -y tsx lib/fence/map/map.test.ts
import assert from 'node:assert/strict'
import { mangroveLine } from '../business'
import { writeGlb } from '../glb'
import { HOME_POSE, SHAPE_IDS, facing, gateSpot, nudged, placeAt, placeSketch, shapeOf, shapePoints, sizeOf, turned } from '../placement'
import { readRoute } from '../route'
import { cameraFor } from './camera'
import { draftReducer, startDraft } from './draft'
import type { CameraId } from './types'
import { DAILY, createMeter } from './usage'

const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`)
const reduce = draftReducer(mangroveLine)

// ---- Layouts and where they stand ----
{
  const start = startDraft(mangroveLine)
  const route = readRoute(start.sketch)
  assert.equal(route.ok, true)
  near(route.totalFt, 160)
  near(route.netFt, 156)
  assert.equal(route.gates.length, 1)
  assert.equal(start.past.length, 0)

  const totals = { backyard: 160, straight: 70, corner: 115, rectangle: 230 }
  for (const shape of SHAPE_IDS) {
    const next = reduce(start, { type: 'layout', shape, wideFt: 70, deepFt: 45 })
    const now = readRoute(next.sketch)
    near(now.totalFt, totals[shape])
    assert.equal(now.ok, true, shape)
    assert.equal(now.gates.length, 1, `${shape} keeps its gate`)
    assert.equal(next.past.length, 1, 'one tap is one step')
    assert.deepEqual(reduce(next, { type: 'undo' }).sketch, start.sketch)
    assert.equal(shapeOf(next.sketch)?.shape, shape)
  }
  // The gate keeps its share of the side.
  const moved = reduce(start, { type: 'gate-place', id: start.sketch.gates[0].id, run: route.runs[1].id, centerFt: 17.5 })
  const wider = readRoute(reduce(moved, { type: 'layout', shape: 'backyard', wideFt: 100, deepFt: 45 }).sketch)
  near(wider.gates[0].centerFt, 25)
  assert.equal(wider.gates[0].run.id, wider.runs[1].id)
  // Too short for the gate: it waits instead of breaking the line.
  const tiny = readRoute(reduce(start, { type: 'layout', shape: 'straight', wideFt: 8, deepFt: 45 }).sketch)
  near(tiny.totalFt, 8)
  const two = reduce(start, { type: 'gate-add', kind: 'double' })
  assert.equal(readRoute(two.sketch).gates.length, 2)
  assert.equal(two.past.length, 1)
  // A corner moved by hand makes it someone's own shape.
  assert.equal(shapeOf(reduce(start, { type: 'move', id: start.sketch.points[1].id, to: { eastFt: -50, northFt: 60 } }).sketch), null)

  // Moving and turning never change a length or a gate.
  const pose = turned({ eastFt: 31, northFt: -12, turn: 0 }, 37)
  const placed = readRoute(placeSketch(start.sketch, pose))
  near(placed.totalFt, 160)
  near(placed.netFt, 156)
  near(placed.gates[0].centerFt, route.gates[0].centerFt)
}
{
  near(turned(HOME_POSE, -15).turn, 345)
  const east = nudged(HOME_POSE, 0, 2, 90)
  near(east.eastFt, 2); near(east.northFt, 0)
  const right = nudged(HOME_POSE, 2, 0, 90)
  near(right.eastFt, 0); near(right.northFt, -2)
  // The back of the yard points to the second tap.
  for (const [eastFt, northFt] of [[0, 30], [30, 0], [-20, -20], [5, -40]]) {
    const pose = facing({ eastFt: 10, northFt: 10, turn: 77 }, { eastFt: 10 + eastFt, northFt: 10 + northFt })
    const back = placeAt(pose, { eastFt: 0, northFt: 10 })
    const long = Math.hypot(eastFt, northFt)
    near(back.eastFt, 10 + (eastFt / long) * 10); near(back.northFt, 10 + (northFt / long) * 10)
  }
  assert.deepEqual(facing(HOME_POSE, { eastFt: 0.2, northFt: 0 }), HOME_POSE)
  assert.equal(sizeOf(2, 50), 8)
  assert.equal(sizeOf(999, 50), 300)
  assert.equal(sizeOf(NaN, 50), 50)
  assert.equal(gateSpot(3, 4, 0.5), null)
  assert.equal(shapePoints('corner', 10, 10).length, 3)
}

// ---- Cameras ----
for (const shape of SHAPE_IDS) for (const upright of [true, false]) for (const id of ['satellite', 'aerial', 'angled', 'detail', 'yard'] as CameraId[]) {
  const route = readRoute(reduce(startDraft(mangroveLine), { type: 'layout', shape, wideFt: 60, deepFt: 40 }).sketch)
  const { at, range, tilt, heading, up } = cameraFor(id, route, { eastFt: 500, northFt: 300, turn: 200 }, upright)
  for (const value of [at.eastFt, at.northFt, range, tilt, heading, up]) assert.ok(Number.isFinite(value), `${shape} ${id}`)
  assert.ok(heading >= 0 && heading < 360 && tilt >= 0 && tilt < 90 && range > 15)
  assert.ok(Math.hypot(at.eastFt - 500, at.northFt - 300) < 80, 'looks at the fence, wherever it stands')
}

// ---- The daily count ----
{
  const kept = new Map<string, string>()
  const store = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) }
  let now = new Date('2027-01-01T20:00:00Z')
  const meter = createMeter(store, () => now)
  assert.equal(meter.spend('map-3d'), true)
  assert.equal(meter.left('map-2d'), DAILY.maps - 1, 'both maps share one limit')
  assert.equal(meter.left('address-session'), DAILY.address)
  while (meter.spend('map-2d')) { /* until it says no */ }
  assert.equal(meter.left('map-3d'), 0)
  assert.equal(meter.spend('map-3d'), false)
  now = new Date('2027-01-02T07:59:00Z')
  assert.equal(meter.left('map-3d'), 0, 'still the same day in California')
  now = new Date('2027-01-02T08:01:00Z')
  assert.equal(meter.left('map-3d'), DAILY.maps)
  assert.deepEqual(Object.keys(JSON.parse(kept.get('fence-map-use')!)).sort(), ['day', 'used'], 'nothing but numbers')
  kept.set('fence-map-use', 'broken')
  assert.equal(meter.spend('map-3d'), true)
  assert.equal(createMeter({ getItem() { throw new Error() }, setItem() { throw new Error() } }).spend('map-3d'), true)
}

// ---- The model file ----
{
  const file = writeGlb([{
    positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 2, 0]), normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), uvs: new Float32Array(6), colors: new Float32Array(9).fill(1), indices: new Uint32Array([0, 1, 2]),
    material: { name: 'board', color: [1, 1, 1, 1], metallic: 0, roughness: 1, glow: 0.4 },
  }])
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength)
  assert.equal(view.getUint32(0, true), 0x46546c67)
  assert.equal(view.getUint32(4, true), 2)
  assert.equal(view.getUint32(8, true), file.byteLength)
  const length = view.getUint32(12, true)
  assert.equal(length % 4, 0)
  const json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + length)))
  assert.equal(json.asset.version, '2.0')
  assert.equal(json.extensionsUsed, undefined, 'only what every viewer reads')
  assert.deepEqual(json.accessors.find((item: { max?: number[] }) => item.max)?.max, [1, 2, 0])
  assert.equal(20 + length + 8 + view.getUint32(20 + length, true), file.byteLength)
}
console.log('map: all good')