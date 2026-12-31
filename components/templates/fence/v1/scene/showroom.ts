import * as THREE from 'three'
import type { FenceGate } from '@/lib/fence/gates'
import { readRoute, type RouteReading } from '@/lib/fence/route'
import { FT } from './fence'
import { createPlanter, plainBox } from './garden'
import { buildHouse, type BuiltHouse, type HouseLook } from './house'
import { Parts, clearParts, seeded, type Shapes } from './kit'
import { lawnMaterial, mow } from './lawn'
import type { Materials } from './materials'

/** A home with a fence in front of it: where every design is tried on. */

const HOUSE_Z = -5
const RIGHT = 4.8
const WALK_X = 1.9
/** Wide gates stand beside the house, where a driveway goes. */
const DRIVE_RIGHT = -5.9

export interface ShowLine {
  route: RouteReading
  /** Middle and width of the walk gate, in meters. */
  walk: { x: number; width: number } | null
  drive: { x: number; width: number } | null
  left: number
}

/** The showroom has room for one walk gate and one wide gate. `focus` picks which ones when there are more. */
export function showLine(gates: readonly FenceGate[], focus: string | null): ShowLine {
  const pick = (wide: boolean) => {
    const some = gates.filter((gate) => (gate.kind !== 'walk') === wide)
    return some.find((gate) => gate.id === focus) ?? some[0] ?? null
  }
  const [walk, wide] = [pick(false), pick(true)]
  const width = wide ? wide.widthFt * FT : 0
  // Room for a gate that rolls to the left.
  const spare = wide?.kind === 'slide' && wide.slides === 'left' ? width : 0
  const left = wide ? DRIVE_RIGHT - width - 0.9 - spare : -RIGHT
  const back = wide ? -13 : HOUSE_Z + 0.06
  const ft = (meters: number) => meters / FT
  const points = [[left, back], [left, 0], [RIGHT, 0], [RIGHT, HOUSE_Z + 0.06]].map(([x, z], i) => ({ id: `s${i}`, eastFt: ft(x), northFt: ft(-z) }))
  const at = (gate: FenceGate, x: number): FenceGate => ({ ...gate, placement: { fromId: 's1', toId: 's2', centerFromStartFt: ft(x - left) } })
  const driveX = DRIVE_RIGHT - width / 2
  const route = readRoute({ source: 'sample', closed: false, skipped: [], points, gates: [...(walk ? [at(walk, WALK_X)] : []), ...(wide ? [at(wide, driveX)] : [])] })
  return { route, walk: walk && { x: WALK_X, width: walk.widthFt * FT }, drive: wide && { x: driveX, width }, left }
}

export interface Showroom {
  group: THREE.Group
  arrange: (line: ShowLine) => void
  dispose: () => void
}

const SAGE: HouseLook = { key: 'sage', siding: [0.345, 0.36, 0.315], roof: [[0.15, 0.145, 0.14], [0.075, 0.073, 0.074]], door: [0.27, 0.1, 0.045] }
export const LOOKS: HouseLook[] = [
  { key: 'cream', siding: [0.63, 0.575, 0.465], roof: [[0.2, 0.155, 0.12], [0.1, 0.077, 0.06]], shutters: [0.05, 0.095, 0.085], door: [0.05, 0.12, 0.11] },
  { key: 'slate', siding: [0.235, 0.29, 0.345], roof: [[0.15, 0.15, 0.155], [0.075, 0.076, 0.08]], door: [0.42, 0.13, 0.07] },
  { key: 'white', siding: [0.68, 0.685, 0.67], roof: [[0.135, 0.13, 0.128], [0.066, 0.064, 0.064]], shutters: [0.045, 0.055, 0.065], door: [0.09, 0.2, 0.26] },
  { key: 'clay', siding: [0.45, 0.32, 0.225], roof: [[0.17, 0.142, 0.12], [0.085, 0.07, 0.06]], door: [0.1, 0.11, 0.1] },
]

export function buildShowroom(shapes: Shapes, materials: Materials, small: boolean): Showroom {
  const group = new THREE.Group()
  const always = new Parts()
  const soft = new Parts()
  const { setting } = materials
  const random = seeded(20270104)
  const loose: { dispose: () => void }[] = []
  const houses: BuiltHouse[] = []
  const planter = createPlanter({ shapes, materials, small, random, soft, always })
  const { shrub, tuft, palm, tree, blossoms, broad, between } = planter

  // ---- Ground and horizon ----
  const grass = lawnMaterial(materials)
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), grass)
  lawn.rotation.x = -Math.PI / 2
  lawn.receiveShadow = true
  const trees = new THREE.Mesh(new THREE.CylinderGeometry(66, 66, 7, 64, 1, true), setting.treeline())
  trees.position.y = 3
  loose.push(lawn.geometry, grass, trees.geometry)
  group.add(lawn, trees)

  // ---- Houses ----
  const place = (house: BuiltHouse) => { houses.push(house); group.add(house.group) }
  place(buildHouse({
    x0: -5.6, x1: 9.4, z0: HOUSE_Z - 8.4, z1: HOUSE_Z, wall: 2.95, rise: 2.35, roof: 'hip', look: SAGE,
    openings: [
      { side: 'front', at: 4.7, width: 2.5, sill: 0, rows: 12, kind: 'slider' },
      { side: 'front', at: 1.7, width: 1.05, sill: 5, rows: 7, kind: 'window' },
      { side: 'front', at: 8.3, width: 2.1, sill: 5, rows: 7, kind: 'window' },
      { side: 'front', at: 12.4, width: 1.05, sill: 5, rows: 7, kind: 'window' },
      { side: 'left', at: 6.2, width: 1.05, sill: 5, rows: 7, kind: 'window' },
      { side: 'left', at: 2.6, width: 1.05, sill: 5, rows: 7, kind: 'window' },
    ],
  }, { shapes, materials }))
  // Across the street and next door.
  const drives: number[] = []
  const facing = (x0: number, look: HouseLook, roof: 'hip' | 'gable') => {
    drives.push(x0 + 11.4)
    place(buildHouse({
    x0, x1: x0 + 14, z0: 27, z1: 36, wall: 2.9, rise: 2.7, roof, look,
    openings: [
      { side: 'back', at: 2.6, width: 4.4, sill: 0, rows: 13, kind: 'garage' },
      { side: 'back', at: 7, width: 1, sill: 0, rows: 12, kind: 'door' },
      { side: 'back', at: 9.4, width: 1.05, sill: 5, rows: 7, kind: 'window' },
      { side: 'back', at: 12, width: 1.05, sill: 5, rows: 7, kind: 'window' },
    ],
  }, { shapes, materials }))
  }
  facing(-23, LOOKS[2], 'gable')
  facing(-2.5, LOOKS[0], 'hip')
  facing(18, LOOKS[1], 'gable')
  place(buildHouse({ x0: -31, x1: -20, z0: -15, z1: -3, wall: 2.9, rise: 2.6, roof: 'gable', look: LOOKS[0], openings: [{ side: 'right', at: 3, width: 1.05, sill: 5, rows: 7, kind: 'window' }, { side: 'right', at: 8, width: 1.05, sill: 5, rows: 7, kind: 'window' }, { side: 'front', at: 4, width: 2.1, sill: 5, rows: 7, kind: 'window' }] }, { shapes, materials }))
  place(buildHouse({ x0: 16, x1: 27, z0: -15, z1: -4, wall: 2.9, rise: 2.6, roof: 'hip', look: LOOKS[3], openings: [{ side: 'left', at: 3, width: 1.05, sill: 5, rows: 7, kind: 'window' }, { side: 'front', at: 4, width: 2.1, sill: 5, rows: 7, kind: 'window' }] }, { shapes, materials }))

  // ---- Paving ----
  const concrete = setting.concrete()
  const joint = setting.plain('joint', new THREE.Color(0.16, 0.15, 0.125), 1)
  function slabs(target: Parts, x0: number, x1: number, z0: number, z1: number, size: number, light = 1) {
    const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / size)), Math.max(1, Math.round((z1 - z0) / size))]
    const [w, d] = [(x1 - x0) / nx, (z1 - z0) / nz]
    target.add(plainBox(shapes, x1 - x0, 0.03, z1 - z0), joint, { x: (x0 + x1) / 2, y: 0.008, z: (z0 + z1) / 2 })
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) target.add(shapes.box(w - 0.012, 0.05, d - 0.012, 0.008), concrete, { x: x0 + w * (i + 0.5), y: 0.018, z: z0 + d * (j + 0.5), tint: new THREE.Color().setScalar(between(0.93, 1.05) * light) })
  }
  const PATIO = { x0: -3.2, x1: 3.3, z0: HOUSE_Z + 0.02, z1: -2.95 }
  slabs(always, PATIO.x0, PATIO.x1, PATIO.z0, PATIO.z1, 0.62)
  slabs(always, -70, 70, 9.6, 11.1, 1.5, 0.95)
  always.add(plainBox(shapes, 140, 0.03, 7), setting.plain('asphalt', new THREE.Color(0.085, 0.086, 0.09), 0.95), { x: 0, y: 0.006, z: 16.2 })
  for (const z of [12.62, 19.78]) always.add(shapes.box(140, 0.1, 0.18, 0.02), concrete, { y: 0.03, z })
  for (const x of drives) slabs(always, x - 2.4, x + 2.4, 19.9, 27, 2.4, 0.97)

  // ---- On the patio ----
  const teak = materials.wood('cedar')
  const pale = new THREE.Color(0.86, 0.9, 1)
  const plank = (x: number, y: number, z: number, long: number, wide: number, thick: number, turn: { yaw?: number; pitch?: number; roll?: number } = {}) => always.add(shapes.box(long, wide, thick, 0.004, true), teak, { x, y, z, tint: pale, ...turn })
  const cushion = setting.plain('cushion', new THREE.Color(0.6, 0.58, 0.52), 0.95)
  const [sofaX, sofaZ] = [1.75, HOUSE_Z + 0.62]
  for (let i = 0; i < 6; i++) plank(sofaX, 0.3, sofaZ - 0.28 + i * 0.112, 1.72, 0.095, 0.022, { pitch: Math.PI / 2 })
  for (let i = 0; i < 4; i++) plank(sofaX, 0.45 + i * 0.105, sofaZ - 0.35, 1.72, 0.082, 0.022)
  for (const side of [-1, 1]) {
    for (const z of [-0.33, 0.3]) plank(sofaX + side * 0.84, 0.3, sofaZ + z, 0.6, 0.06, 0.06, { roll: Math.PI / 2 })
    plank(sofaX + side * 0.84, 0.61, sofaZ, 0.72, 0.075, 0.03, { yaw: Math.PI / 2, pitch: Math.PI / 2 })
    always.add(shapes.box(0.78, 0.13, 0.62, 0.04), cushion, { x: sofaX + side * 0.4, y: 0.385, z: sofaZ + 0.01 })
    always.add(shapes.box(0.76, 0.4, 0.13, 0.045), cushion, { x: sofaX + side * 0.4, y: 0.62, z: sofaZ - 0.24, pitch: -0.16 })
  }
  for (let i = 0; i < 5; i++) plank(sofaX, 0.36, sofaZ + 0.72 + i * 0.1, 0.92, 0.09, 0.022, { pitch: Math.PI / 2 })
  for (const x of [-0.4, 0.4]) for (const z of [0.74, 1.1]) plank(sofaX + x, 0.175, sofaZ + z, 0.35, 0.05, 0.05, { roll: Math.PI / 2 })
  const pot = shapes.once('pot', () => new THREE.LatheGeometry([[0, 0], [0.15, 0], [0.2, 0.34], [0.225, 0.35], [0.225, 0.4], [0.195, 0.4], [0.18, 0.36], [0, 0.36]].map(([x, y]) => new THREE.Vector2(x, y)), 28))
  const clay = setting.plain('clay', new THREE.Color(0.3, 0.145, 0.08), 0.85)
  for (const [x, z, size] of [[-2.65, HOUSE_Z + 0.5, 1.15], [0.42, HOUSE_Z + 0.42, 0.9], [2.98, HOUSE_Z + 0.45, 1.1]]) {
    always.add(pot, clay, { x, y: 0.04, z, scale: size })
    shrub(x, 0.42 * size + 0.24, z, [0.27 * size, 0.3 * size, 0.27 * size], 420, { geometry: broad, scale: 0.7 })
  }

  // ---- Planting beds along the outside and by the house ----
  const beds: [number, number, number, number][] = []
  function bed(x0: number, x1: number, z0: number, z1: number) {
    beds.push([x0, x1, z0, z1])
    const outline = new THREE.Shape()
    const [w, d] = [(x1 - x0) / 2, (z1 - z0) / 2]
    for (let i = 0; i <= 48; i++) {
      const turn = (i / 48) * Math.PI * 2
      const round = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.42)
      const wave = 1 + 0.04 * Math.sin(turn * 5 + x0)
      outline.lineTo(round(Math.cos(turn)) * w * wave, round(Math.sin(turn)) * d * wave)
    }
    const geometry = new THREE.ExtrudeGeometry(outline, { depth: 0.03, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.025, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2)
    const mesh = new THREE.Mesh(geometry, setting.mulch())
    mesh.receiveShadow = true
    loose.push(geometry)
    group.add(mesh)
  }
  bed(-4.55, 0.35, 0.24, 1.05)
  bed(3.15, 4.9, 0.24, 1.0)
  bed(3.6, 9.2, HOUSE_Z + 0.1, HOUSE_Z + 1.05)
  const white = new THREE.Color(0.72, 0.7, 0.64)
  const violet = new THREE.Color(0.24, 0.13, 0.42)
  tuft(-4.15, 0.62, 0.66, 260)
  tuft(-2.35, 0.55, 0.56, 220)
  tuft(-0.35, 0.6, 0.5, 190)
  tuft(4.35, 0.6, 0.62, 230)
  for (const [x, z, r, color] of [[-3.45, 0.68, 0.32, white], [-1.75, 0.72, 0.27, violet], [-1.1, 0.6, 0.3, white], [3.6, 0.66, 0.29, violet]] as const) {
    shrub(x, r * 0.62, z, [r * 1.25, r * 0.72, r], 2600 * r, { warm: 0.15, scale: 0.62 })
    blossoms(x, r * 1.05, z, r * 1.05, 58, color)
  }
  for (const [x, size] of [[4.4, 0.42], [5.5, 0.48], [6.6, 0.4], [7.7, 0.5], [8.6, 0.42]]) shrub(x, size * 0.74, HOUSE_Z + 0.58, [size * 0.95, size * 0.85, size * 0.78], 1500 * size, { warm: random() * 0.5, geometry: broad, scale: 0.62 })

  // ---- Everything further away ----
  tree(-11.5, -19, 4.4, 2400)
  tree(12.4, -18, 4, 2200, 0.5)
  tree(12.6, 6.6, 2.5, 1600, 0.4)
  tree(-30, 8, 3.8, 500)
  tree(31, 10, 4, 400)
  tree(-9, 41, 5, 340)
  tree(14, 42, 5.2, 340)
  tree(37, 40, 5, 300)
  tree(-37, 34, 5, 300)
  for (const [x, z, tall, spread] of [[-9.4, 6.4, 4.5, 0.95], [3.8, 23.4, 5.6, 1.15], [-26, -20, 6.4, 1.15], [15, -9, 6, 1.1], [15.2, 25.5, 6.6, 1.15]]) palm(x, z, tall, spread)
  for (const [x, z, long, across] of [[11.2, 0.5, 0.55, 5.6], [21.5, 26.2, 3, 0.45], [-19.5, 26.2, 3, 0.45], [1, 26.2, 3, 0.45]]) shrub(x, 0.7, z, [long, 0.7, across], Math.round(5200 * Math.max(long, across) / 6), { boxy: true, scale: 1.4, geometry: broad })
  always.build(group)
  soft.build(group)

  // ---- What depends on the gates ----
  const changing = new THREE.Group()
  const cover = new THREE.Group()
  group.add(changing, cover)
  const inside = (x: number, z: number, [x0, x1, z0, z1]: [number, number, number, number]) => x > x0 && x < x1 && z > z0 && z < z1
  let shown = ''
  function arrange({ walk, drive, left }: ShowLine) {
    const key = `${walk?.width} ${drive?.width} ${left}`
    if (key === shown) return
    shown = key
    clearParts(changing)
    clearParts(cover)
    const paving = new Parts()
    const bare: [number, number, number, number][] = [...beds, [PATIO.x0, PATIO.x1, PATIO.z0, PATIO.z1], [-40, 40, 9.6, 30]]
    if (walk) {
      const half = Math.min(0.62, walk.width / 2 - 0.04)
      for (let i = 0; i < 16; i++) {
        const z = -2.55 + i * 0.79
        if (z > 9.4) break
        paving.add(shapes.box(half * 2, 0.06, 0.66, 0.012), concrete, { x: walk.x + between(-0.01, 0.01), y: 0.008, z, yaw: between(-0.01, 0.01), tint: new THREE.Color().setScalar(between(0.9, 1.04)) })
        bare.push([walk.x - half, walk.x + half, z - 0.33, z + 0.33])
      }
    }
    if (drive) {
      const strip: [number, number, number, number] = [drive.x - drive.width / 2 + 0.12, drive.x + drive.width / 2 - 0.12, -12.5, 9.6]
      slabs(paving, ...strip, 2.6, 0.97)
      slabs(paving, strip[0], strip[1], 11.1, 12.6, 2.6, 0.97)
      bare.push(strip)
    }
    paving.build(changing)
    // Most blades go where the eye is: along the fence and towards the viewer.
    const x0 = Math.min(-6.6, left - 1)
    mow(cover, { shapes, materials, small }, Math.round((small ? 22000 : 95000) * ((6.6 - x0) / 13.2)), 41, (pick) => {
      const x = x0 + pick() * (6.6 - x0)
      const z = pick() < 0.42 ? -0.55 + pick() * 1.65 : -3.4 + pick() * 8.8
      return bare.some((area) => inside(x, z, area)) ? null : { x, z }
    })
  }

  return {
    group,
    arrange,
    dispose() {
      houses.forEach((house) => { house.dispose(); clearParts(house.group) })
      clearParts(changing)
      clearParts(cover)
      clearParts(group)
      loose.forEach((item) => item.dispose())
    },
  }
}
