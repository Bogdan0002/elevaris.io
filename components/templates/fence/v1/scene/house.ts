import * as THREE from 'three'
import type { House } from '@/lib/fence/property'
import type { XY } from '@/lib/fence/route'
import { Parts, type Shapes } from './kit'
import type { Materials } from './materials'

/** Houses: a detailed one from a description, and a plain one from the outline of a real building. */

const FT = 0.3048
const LAP = 0.172
const OVER = 0.46
type Side = 'front' | 'right' | 'back' | 'left'

export interface Opening {
  side: Side
  /** Middle of the opening from the left end of its wall, seen from outside, in meters. */
  at: number
  width: number
  /** In rows of siding, so the boards end where the frame begins. */
  sill: number
  rows: number
  kind: 'window' | 'slider' | 'door' | 'garage'
}

export interface HouseLook {
  /** Names the colors, so houses that share them share materials. */
  key: string
  siding: [number, number, number]
  roof: [[number, number, number], [number, number, number]]
  shutters?: [number, number, number]
  door?: [number, number, number]
}

export interface HousePlan {
  x0: number
  x1: number
  z0: number
  z1: number
  wall: number
  rise: number
  roof: 'hip' | 'gable'
  look: HouseLook
  openings: Opening[]
}

export const rowsHigh = (rows: number) => rows * LAP

export interface BuiltHouse { group: THREE.Group; dispose: () => void }

/** `batch` collects the repeated pieces of several houses, to be built by the caller. */
export function buildHouse(plan: HousePlan, { shapes, materials }: { shapes: Shapes; materials: Materials }, batch?: Parts): BuiltHouse {
  const { x0, x1, z0, z1, wall, look } = plan
  const { setting } = materials
  const group = new THREE.Group()
  const parts = batch ?? new Parts()
  const loose: THREE.BufferGeometry[] = []
  const trim = setting.plain('house-trim', new THREE.Color(0.7, 0.695, 0.67), 0.55)
  const siding = setting.siding(look.key, new THREE.Color(...look.siding))
  const roof = setting.shingle(look.key, new THREE.Color(...look.roof[0]), new THREE.Color(...look.roof[1]))
  const [wide, deep] = [x1 - x0, z1 - z0]
  const sides: Record<Side, { length: number; frame: THREE.Matrix4; gable: boolean }> = {
    front: { length: wide, frame: new THREE.Matrix4().setPosition(x0, 0, z1), gable: false },
    right: { length: deep, frame: new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x1, 0, z1), gable: plan.roof === 'gable' },
    back: { length: wide, frame: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(x1, 0, z0), gable: false },
    left: { length: deep, frame: new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x0, 0, z0), gable: plan.roof === 'gable' },
  }

  const boards = new Faces()
  for (const [side, { length, frame, gable }] of Object.entries(sides) as [Side, (typeof sides)[Side]][]) {
    const openings = plan.openings.filter((item) => item.side === side)
    boards.frame = frame
    const top = gable ? wall + plan.rise * (deep / 2 / (deep / 2 + OVER)) : wall
    const rows = Math.ceil((top - 0.12) / LAP)
    for (let row = 0; row < rows; row++) {
      const [y0, y1] = [0.12 + row * LAP, Math.min(top, 0.12 + (row + 1) * LAP)]
      const inset = (y: number) => (y > wall ? ((y - wall) / (top - wall)) * (length / 2) : 0)
      let cuts: [number, number][] = [[0, length]]
      for (const item of openings) if (row >= item.sill && row < item.sill + item.rows) {
        const [a, b] = [item.at - item.width / 2, item.at + item.width / 2]
        cuts = cuts.flatMap(([from, to]): [number, number][] => (b <= from || a >= to ? [[from, to]] : [[from, a], [b, to]])).filter(([from, to]) => to - from > 0.005)
      }
      for (const [a, b] of cuts) {
        const [a0, a1, b0, b1] = [Math.max(a, inset(y0)), Math.max(a, inset(y1)), Math.min(b, length - inset(y0)), Math.min(b, length - inset(y1))]
        if (b0 - a0 < 0.01) continue
        boards.quad([a0, y0, 0.024], [b0, y0, 0.024], [Math.max(b1, a1), y1, 0.007], [a1, y1, 0.007], [[a0, y0], [b0, y0], [b1, y1], [a1, y1]])
        boards.quad([a0, y0, 0.004], [b0, y0, 0.004], [b0, y0, 0.024], [a0, y0, 0.024], [[a0, y0], [b0, y0], [b0, y0], [a0, y0]])
      }
    }
    parts.frame = frame
    // Foundation, corner boards and a board under the eaves.
    parts.add(shapes.box(length + 0.02, 0.17, 0.05, 0.004), setting.concrete(), { x: length / 2, y: 0.075, z: 0.008, tint: new THREE.Color(0.75, 0.75, 0.74) })
    for (const x of [0.055, length - 0.055]) parts.add(shapes.box(0.12, wall - 0.12, 0.034, 0.003), trim, { x, y: 0.12 + (wall - 0.12) / 2, z: 0.022 })
    if (!gable) parts.add(shapes.box(length, 0.16, 0.034, 0.003), trim, { x: length / 2, y: wall - 0.08, z: 0.024 })
    openings.forEach(opening)
  }
  const cladding = boards.geometry()
  loose.push(cladding)
  mesh(cladding, siding)
  // Closes the walls behind the boards and the glass.
  parts.frame = new THREE.Matrix4()
  parts.add(shapes.once(`core ${wide.toFixed(2)} ${deep.toFixed(2)} ${wall.toFixed(2)}`, () => new THREE.BoxGeometry(wide - 0.24, wall, deep - 0.24)), setting.plain('inside', new THREE.Color(0.02, 0.02, 0.02), 1), { x: (x0 + x1) / 2, y: wall / 2, z: (z0 + z1) / 2 })

  function opening({ at, width, sill, rows, kind }: Opening) {
    const [low, tall] = [0.12 + sill * LAP, rows * LAP]
    const middle = low + tall / 2
    const board = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material = trim) => parts.add(shapes.box(w, h, d, 0.004), material, { x: at + x, y, z })
    // Casing, then a frame that goes back into the wall.
    for (const side of [-1, 1]) board(0.1, tall + 0.11, 0.032, side * (width / 2 + 0.045), middle + 0.05, 0.036)
    board(width + 0.27, 0.13, 0.042, 0, low + tall + 0.06, 0.04)
    board(width + 0.31, 0.03, 0.07, 0, low + tall + 0.13, 0.05)
    for (const side of [-1, 1]) board(0.035, tall, 0.12, side * (width / 2 - 0.0175), middle, -0.035)
    board(width, 0.035, 0.12, 0, low + tall - 0.0175, -0.035)
    if (kind === 'window') {
      board(width + 0.28, 0.045, 0.11, 0, low - 0.022, 0.055)
      const units = Math.max(1, Math.round(width / 1.05))
      for (let i = 0; i < units; i++) {
        const [w, x] = [width / units, -width / 2 + (width / units) * (i + 0.5)]
        glass(at + x, middle, w - 0.05, tall - 0.05, -0.085)
        // The lower sash sits in front of the upper one.
        for (const [y, z] of [[low + tall * 0.75, -0.066], [low + tall * 0.26, -0.044]]) {
          for (const side of [-1, 1]) board(0.045, tall / 2, 0.026, x + side * (w / 2 - 0.05), y, z)
          for (const edge of [-1, 1]) board(w - 0.06, 0.045, 0.026, x, y + (edge * (tall / 2 - 0.045)) / 2, z)
        }
        for (const side of [-1, 1]) board(0.016, tall / 2 - 0.05, 0.012, x + (side * w) / 6, low + tall * 0.75, -0.07)
        board(w - 0.1, 0.016, 0.012, x, low + tall * 0.75, -0.07)
        // A blind behind the glass, let down a little.
        parts.add(shapes.box(w - 0.14, tall * 0.3, 0.004, 0.001), setting.plain('blind', new THREE.Color(0.42, 0.41, 0.38), 0.9), { x: at + x, y: low + tall * 0.83, z: -0.082 })
        if (i) board(0.07, tall, 0.05, x - w / 2, middle, -0.03)
      }
      if (look.shutters && width < 1.9) {
        const paint = setting.plain(`shutter-${look.key}`, new THREE.Color(...look.shutters), 0.6)
        for (const side of [-1, 1]) {
          const x = side * (width / 2 + 0.29)
          board(0.37, tall + 0.06, 0.026, x, middle, 0.036, paint)
          for (let i = 0; i < Math.floor(tall / 0.055); i++) parts.add(shapes.box(0.27, 0.04, 0.008, 0.001), paint, { x: at + x, y: low + 0.05 + i * 0.055, z: 0.054, pitch: 0.5 })
        }
      }
    } else if (kind === 'slider') {
      board(width + 0.1, 0.05, 0.14, 0, low - 0.012, 0.01)
      const units = Math.max(2, Math.round(width / 1.2))
      for (let i = 0; i < units; i++) {
        const [w, x, z] = [width / units, -width / 2 + (width / units) * (i + 0.5), i % 2 ? -0.045 : -0.075]
        glass(at + x, middle, w - 0.1, tall - 0.12, z - 0.004)
        for (const side of [-1, 1]) board(0.07, tall - 0.03, 0.032, x + side * (w / 2 - 0.03), middle, z)
        for (const edge of [-1, 1]) board(w, 0.08, 0.032, x, middle + edge * (tall / 2 - 0.055), z)
      }
      parts.add(shapes.box(0.02, 0.26, 0.035, 0.006), materials.metal('hardware'), { x: at + 0.05, y: 1.05, z: -0.02 })
    } else if (kind === 'door') {
      const paint = setting.plain(`door-${look.key}`, new THREE.Color(...(look.door ?? [0.05, 0.12, 0.11])), 0.5)
      board(width - 0.06, tall - 0.03, 0.045, 0, middle - 0.01, -0.05, paint)
      for (const [y, h] of [[0.24, 0.3], [0.62, 0.32]]) for (const side of [-1, 1]) board(width * 0.32, tall * h, 0.014, side * width * 0.21, low + tall * y, -0.024, paint)
      glass(at, low + tall * 0.87, width * 0.7, tall * 0.13, -0.024)
      parts.add(shapes.once('knob', () => new THREE.SphereGeometry(0.03, 16, 12)), materials.hardware('steel'), { x: at + width * 0.38, y: 1.02, z: 0.012 })
      board(width + 0.5, 0.14, 0.7, 0, 0.05, 0.36, setting.concrete())
    } else {
      const paint = setting.plain('garage', new THREE.Color(0.62, 0.61, 0.58), 0.6)
      const [columns, lines] = [Math.round(width / 0.62), 4]
      board(width - 0.05, tall - 0.02, 0.03, 0, middle - 0.01, -0.06, paint)
      for (let r = 0; r < lines; r++) for (let c = 0; c < columns; c++) {
        const [x, y] = [-width / 2 + (width / columns) * (c + 0.5), low + (tall / lines) * (r + 0.5)]
        if (r === lines - 1) glass(at + x, y, width / columns - 0.16, tall / lines - 0.2, -0.04)
        else board(width / columns - 0.1, tall / lines - 0.12, 0.012, x, y, -0.042, paint)
      }
    }
  }
  function glass(x: number, y: number, w: number, h: number, z: number) {
    parts.add(shapes.box(w, h, 0.008, 0.001), setting.glass(), { x, y, z })
  }

  // ---- Roof ----
  parts.frame = new THREE.Matrix4()
  const middle = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }
  const eave = wall + 0.02
  const cover = new Faces()
  const caps: [THREE.Vector3, THREE.Vector3][] = []
  const [hw, hd] = [wide / 2 + OVER, deep / 2 + OVER]
  cover.frame = new THREE.Matrix4().setPosition(middle.x, eave + 0.17, middle.z)
  hipOrGable(cover, caps, hw, hd, plan.rise, plan.roof)
  const shell = cover.geometry()
  loose.push(shell)
  mesh(shell, roof)
  const soffit = setting.plain('soffit', new THREE.Color(0.66, 0.65, 0.63), 0.9)
  soffit.emissive.setRGB(0.08, 0.075, 0.066)
  for (const side of [-1, 1]) {
    parts.add(shapes.box(hw * 2, 0.02, OVER + 0.02, 0.002), soffit, { x: middle.x, y: eave, z: middle.z + side * (hd - OVER / 2) })
    parts.add(shapes.box(hw * 2 + 0.03, 0.18, 0.028, 0.004), trim, { x: middle.x, y: eave + 0.085, z: middle.z + side * hd })
    parts.add(gutter(hw * 2), trim, { x: middle.x, y: eave + 0.115, z: middle.z + side * (hd + 0.068), yaw: side > 0 ? 0 : Math.PI })
    if (plan.roof === 'hip') {
      parts.add(shapes.box(OVER + 0.02, 0.02, hd * 2, 0.002), soffit, { x: middle.x + side * (hw - OVER / 2), y: eave, z: middle.z })
      parts.add(shapes.box(0.028, 0.18, hd * 2 + 0.03, 0.004), trim, { x: middle.x + side * hw, y: eave + 0.085, z: middle.z })
      parts.add(gutter(hd * 2), trim, { x: middle.x + side * (hw + 0.068), y: eave + 0.115, z: middle.z, yaw: side > 0 ? Math.PI / 2 : -Math.PI / 2 })
    } else {
      const slope = Math.hypot(hd, plan.rise)
      for (const way of [-1, 1]) parts.add(shapes.box(0.03, 0.19, slope + 0.03, 0.004), trim, { x: middle.x + side * (hw - 0.012), y: eave + 0.08 + plan.rise / 2, z: middle.z + (way * hd) / 2, pitch: way * Math.atan2(plan.rise, hd) })
    }
  }
  function gutter(length: number) {
    return shapes.once(`gutter ${length.toFixed(2)}`, () => {
      const points = [[-0.055, 0.05], [-0.055, -0.045], [0.02, -0.045], [0.05, 0.01], [0.055, 0.05], [0.045, 0.05], [0.038, 0.012], [0.014, -0.035], [-0.045, -0.035], [-0.045, 0.05]].map(([x, y]) => new THREE.Vector2(x, y))
      return new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2).rotateY(-Math.PI / 2).rotateY(Math.PI)
    })
  }
  drawCaps(parts, shapes, caps.map(([a, b]) => [a.applyMatrix4(cover.frame), b.applyMatrix4(cover.frame)]), setting.plain(`cap-${look.key}`, new THREE.Color(...look.roof[0]).lerp(new THREE.Color(...look.roof[1]), 0.5).multiplyScalar(0.9), 0.95))
  if (!batch) parts.build(group)

  function mesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
    const made = new THREE.Mesh(geometry, material)
    made.castShadow = made.receiveShadow = true
    group.add(made)
  }
  return { group, dispose: () => loose.forEach((geometry) => geometry.dispose()) }
}

/** Collects flat faces with texture coordinates in meters. */
class Faces {
  frame = new THREE.Matrix4()
  private points: number[] = []
  private uvs: number[] = []
  triangle(a: number[], b: number[], c: number[], uv: number[][]) {
    for (const p of [a, b, c]) this.points.push(...new THREE.Vector3(...(p as [number, number, number])).applyMatrix4(this.frame).toArray())
    this.uvs.push(...uv.flat())
  }
  quad(a: number[], b: number[], c: number[], d: number[], uv: number[][]) {
    this.triangle(a, b, c, [uv[0], uv[1], uv[2]])
    this.triangle(a, c, d, [uv[0], uv[2], uv[3]])
  }
  geometry() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.points, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    geometry.computeVertexNormals()
    return geometry
  }
}

/** Roof planes around the middle. The longer side carries the ridge; a gable's ridge always runs along x. */
function hipOrGable(faces: Faces, caps: [THREE.Vector3, THREE.Vector3][], hw: number, hd: number, rise: number, kind: 'hip' | 'gable' | 'flat') {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const gable = kind === 'gable'
  const run = gable ? hd : Math.min(hw, hd)
  const [rx, rz] = [gable ? hw : hw - run, hd - run]
  const slope = Math.hypot(run, rise)
  for (const [turn, half, reach, ridge] of [[0, hw, hd, rx], [Math.PI, hw, hd, rx], [Math.PI / 2, hd, hw, rz], [-Math.PI / 2, hd, hw, rz]] as const) {
    if (gable && Math.abs(turn) === Math.PI / 2) continue
    const kept = faces.frame
    faces.frame = kept.clone().multiply(new THREE.Matrix4().makeRotationY(turn))
    const back = reach - run
    if (ridge > 0.01) faces.quad([-half, 0, reach], [half, 0, reach], [ridge, rise, back], [-ridge, rise, back], [[-half, 0], [half, 0], [ridge, slope], [-ridge, slope]])
    else faces.triangle([-half, 0, reach], [half, 0, reach], [0, rise, back], [[-half, 0], [half, 0], [0, slope]])
    faces.frame = kept
  }
  const [r1, r2] = rx > rz ? [v(-rx, rise, 0), v(rx, rise, 0)] : [v(0, rise, -rz), v(0, rise, rz)]
  if (r1.distanceTo(r2) > 0.05) caps.push([r1, r2])
  if (!gable) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) caps.push([v(sx * hw, 0, sz * hd), v(sx * rx, rise, sz * rz)])
}

function drawCaps(parts: Parts, shapes: Shapes, lines: [THREE.Vector3, THREE.Vector3][], material: THREE.Material) {
  for (const [from, to] of lines) {
    const long = from.distanceTo(to)
    const count = Math.max(1, Math.round(long / 0.22))
    const [yaw, pitch] = [Math.atan2(to.x - from.x, to.z - from.z), -Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z))]
    for (let i = 0; i < count; i++) {
      const spot = from.clone().lerp(to, (i + 0.5) / count)
      parts.add(shapes.box(0.24, 0.022, 0.3, 0.006), material, { x: spot.x, y: spot.y + 0.012, z: spot.z, yaw, pitch: pitch + 0.03, tint: new THREE.Color().setScalar(0.88 + ((i * 7) % 5) * 0.06) })
    }
  }
}

// ---- Real buildings: only what the outline and the heights say, in one calm color ----

/** Largest blocks that together cover a building with square corners, in the building's own direction. */
function blocksOf(ring: XY[]): { turn: number; blocks: [number, number, number, number][]; share: number } {
  // The longest wall gives the direction.
  let [turn, best] = [0, 0]
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const long = Math.hypot(q.eastFt - p.eastFt, q.northFt - p.northFt)
    if (long > best) [best, turn] = [long, Math.atan2(q.northFt - p.northFt, q.eastFt - p.eastFt)]
  })
  const [c, s] = [Math.cos(-turn), Math.sin(-turn)]
  const local = ring.map(({ eastFt, northFt }) => [eastFt * c - northFt * s, eastFt * s + northFt * c])
  const lines = (values: number[]) => values.sort((a, b) => a - b).filter((value, i, all) => !i || value - all[i - 1] > 0.8)
  const [xs, ys] = [lines(local.map(([x]) => x)), lines(local.map(([, y]) => y))]
  const inside = (x: number, y: number) => local.reduce((odd, [ax, ay], i) => {
    const [bx, by] = local[(i + 1) % local.length]
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd
  }, false)
  const cells = xs.slice(0, -1).map((x, i) => ys.slice(0, -1).map((y, j) => inside((x + xs[i + 1]) / 2, (y + ys[j + 1]) / 2)))
  const open = new Set<string>()
  cells.forEach((column, i) => column.forEach((full, j) => full && open.add(`${i},${j}`)))
  const total = open.size
  const blocks: [number, number, number, number][] = []
  while (open.size && blocks.length < 8) {
    let pick: { area: number; at: [number, number, number, number] } | null = null
    for (let i = 0; i < cells.length; i++) for (let k = i; k < cells.length; k++) for (let j = 0; j < ys.length - 1; j++) for (let l = j; l < ys.length - 1; l++) {
      let [full, fresh] = [true, false]
      for (let a = i; a <= k && full; a++) for (let b = j; b <= l && full; b++) {
        full = cells[a][b]
        fresh = fresh || open.has(`${a},${b}`)
      }
      const area = (xs[k + 1] - xs[i]) * (ys[l + 1] - ys[j])
      if (full && fresh && (!pick || area > pick.area)) pick = { area, at: [i, k, j, l] }
    }
    if (!pick) break
    const [i, k, j, l] = pick.at
    for (let a = i; a <= k; a++) for (let b = j; b <= l; b++) open.delete(`${a},${b}`)
    if (Math.min(xs[k + 1] - xs[i], ys[l + 1] - ys[j]) > 3) blocks.push([xs[i], xs[k + 1], ys[j], ys[l + 1]])
  }
  const area = Math.abs(local.reduce((sum, [x, y], i) => { const [u, v] = local[(i + 1) % local.length]; return sum + x * v - u * y }, 0) / 2)
  const covered = blocks.reduce((sum, [a, b, d, e]) => sum + (b - a) * (e - d), 0)
  return { turn, blocks, share: total ? covered / Math.max(1, area) : 0 }
}

/**
 * `ground` is the height the building stands at, in meters. As a ghost it is only edges and a veil, for when the
 * building would stand between the visitor and the fence.
 */
export function buildMassing(house: House, ground: number, { shapes, materials }: { shapes: Shapes; materials: Materials }, ghost = false): BuiltHouse {
  const group = new THREE.Group()
  const parts = new Parts()
  const { setting } = materials
  const loose: THREE.BufferGeometry[] = []
  const wall = (house.wallFt ?? 9) * FT
  const rise = house.ridgeFt ? Math.max(0, house.ridgeFt * FT - wall) : null
  const walls = ghost ? setting.ghost() : setting.plain('massing-wall', new THREE.Color(0.62, 0.615, 0.59), 0.9)
  const top = ghost ? setting.ghost() : setting.plain('massing-roof', new THREE.Color(0.29, 0.3, 0.3), 0.95)
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = !ghost
    loose.push(geometry)
    group.add(mesh)
    if (!ghost) return
    const edges = new THREE.EdgesGeometry(geometry, 12)
    loose.push(edges)
    group.add(new THREE.LineSegments(edges, setting.edge()))
  }
  const outline = new THREE.Shape(house.ring.map(({ eastFt, northFt }) => new THREE.Vector2(eastFt * FT, northFt * FT)))
  add(new THREE.ExtrudeGeometry(outline, { depth: wall + 0.6, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, ground - 0.6, 0), walls)
  const { turn, blocks, share } = blocksOf(house.ring)
  const square = share > 0.85 && share < 1.6
  if (house.roof !== 'flat' && square) {
    const cover = new Faces()
    const caps: [THREE.Vector3, THREE.Vector3][] = []
    for (const [a, b, d, e] of blocks) {
      const [hw, hd] = [((b - a) / 2) * FT + 0.4, ((e - d) / 2) * FT + 0.4]
      const own: typeof caps = []
      const kind = house.roof === 'gable' ? 'gable' : 'hip'
      cover.frame = new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeTranslation(((a + b) / 2) * FT, ground + wall, -((d + e) / 2) * FT))
      // A gable follows the longer side.
      const sideways = kind === 'gable' && hd > hw
      if (sideways) cover.frame.multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))
      const run = Math.min(hw, hd)
      const [long, deep, up] = [sideways ? hd : hw, sideways ? hw : hd, rise === null ? run * 0.42 : Math.min(rise, run * 0.9)]
      hipOrGable(cover, own, long, deep, up, kind)
      if (kind === 'gable') for (const side of [-1, 1]) {
        // The wall goes on up to the ridge, below the roof's overhang.
        const eave = (up * 0.4) / deep
        const end = new THREE.Shape([[-deep + 0.4, -0.02], [deep - 0.4, -0.02], [deep - 0.4, eave], [0, up], [-deep + 0.4, eave]].map(([x, y]) => new THREE.Vector2(x, y - 0.02)))
        add(new THREE.ExtrudeGeometry(end, { depth: 0.06, bevelEnabled: false }).translate(0, 0, -0.03).rotateY(Math.PI / 2).translate(side * (long - 0.43), 0, 0).applyMatrix4(cover.frame), walls)
      }
      for (const [p, q] of own) caps.push([p.applyMatrix4(cover.frame), q.applyMatrix4(cover.frame)])
    }
    const shell = cover.geometry()
    add(shell, top)
    top.side = THREE.DoubleSide
    if (!ghost) for (const [from, to] of caps) {
      const spot = from.clone().lerp(to, 0.5)
      parts.add(shapes.box(0.16, 0.05, 1, 0.01), top, { x: spot.x, y: spot.y + 0.005, z: spot.z, yaw: Math.atan2(to.x - from.x, to.z - from.z), pitch: -Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z)), scale: [1, 1, from.distanceTo(to)] })
    }
  } else add(new THREE.ExtrudeGeometry(outline, { depth: 0.25, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, ground + wall, 0), top)
  parts.build(group)
  return { group, dispose: () => loose.forEach((geometry) => geometry.dispose()) }
}
