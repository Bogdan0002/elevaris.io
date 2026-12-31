import * as THREE from 'three'
import type { Ground } from '@/lib/fence/layout'
import { groundFt, type Property } from '@/lib/fence/property'
import type { Block, XY } from '@/lib/fence/route'
import { YARD } from '@/lib/fence/yard'
import { FT } from './fence'
import { createPlanter, plainBox } from './garden'
import { buildHouse, buildMassing, type BuiltHouse, type HouseLook, type Opening } from './house'
import { Parts, clearParts, seeded, type Shapes } from './kit'
import { lawnMaterial } from './lawn'
import type { Materials } from './materials'
import { LOOKS } from './showroom'

/** Where a spot in feet stands in the scene. North is away from us. */
export const at = (eastFt: number, northFt: number) => ({ x: eastFt * FT, z: -northFt * FT })

const WALL = 2.9
const RISE = 3.1
/** Height of the sample house, for the camera and the ghost. */
export const SAMPLE_HOUSE = { wallFt: WALL / FT, ridgeFt: (WALL + RISE + 0.2) / FT }

export interface Yard {
  group: THREE.Group
  /** The home itself, and the veil that takes its place when it would hide the fence. */
  house: THREE.Group
  ghost: THREE.Group
  ground: Ground
  dispose: () => void
}

/** Ground height in meters for a property. Flat when nothing is known about it. */
export function groundOf(property: Property): Ground {
  const { terrain } = property
  return terrain ? (x, z) => groundFt(terrain, { eastFt: x / FT, northFt: -z / FT }) * FT : () => 0
}

export function buildYard(shapes: Shapes, materials: Materials, small: boolean, property: Property): Yard {
  const group = new THREE.Group()
  const house = new THREE.Group()
  const ghost = new THREE.Group()
  const ground = groundOf(property)
  const loose: { dispose: () => void }[] = []
  group.add(house, ghost)
  ghost.visible = false

  const grass = lawnMaterial(materials)
  const lawn = new THREE.Mesh(groundGeometry(property, ground), grass)
  lawn.receiveShadow = true
  loose.push(lawn.geometry, grass)
  group.add(lawn)

  const low = (ring: XY[]) => Math.min(...ring.map((p) => ground(p.eastFt * FT, -p.northFt * FT)))
  const kit = { shapes, materials }
  const add = (target: THREE.Group, built: BuiltHouse) => { loose.push(built); target.add(built.group) }
  if (property.house) add(ghost, buildMassing({ ...property.house, ...(property.kind === 'sample' ? SAMPLE_HOUSE : {}) }, low(property.house.ring), kit, true))

  if (property.kind === 'real') {
    // Only what the records say: the outline of the lot and plain volumes for the buildings on it.
    if (property.house) add(house, buildMassing(property.house, low(property.house.ring), kit))
    for (const other of property.others) add(group, buildMassing(other, low(other.ring), kit))
  } else fillSample()

  if (property.lot) {
    const points = property.lot.ring.flatMap((p, i, ring) => {
      const q = ring[(i + 1) % ring.length]
      const steps = Math.max(1, Math.ceil(Math.hypot(q.eastFt - p.eastFt, q.northFt - p.northFt) / 4))
      return Array.from({ length: steps }, (_, k) => {
        const spot = at(p.eastFt + ((q.eastFt - p.eastFt) * k) / steps, p.northFt + ((q.northFt - p.northFt) * k) / steps)
        return new THREE.Vector3(spot.x, ground(spot.x, spot.z) + 0.07, spot.z)
      })
    })
    points.push(points[0])
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const material = new THREE.LineDashedMaterial({ color: new THREE.Color(0.92, 0.94, 0.86), dashSize: 0.9, gapSize: 0.6, transparent: true, opacity: 0.75 })
    const line = new THREE.Line(geometry, material)
    line.computeLineDistances()
    line.name = 'lot'
    line.visible = property.kind === 'real'
    loose.push(geometry, material)
    group.add(line)
  }

  function fillSample() {
    const always = new Parts()
    const soft = new Parts()
    const homes = new Parts()
    const { setting } = materials
    const random = seeded(20270119)
    const { shrub, palm, tree, tuft, blossoms, broad, between } = createPlanter({ shapes, materials, small, random, soft, always })

    // ---- Houses. Streets run east to west, so fronts face south or north. ----
    const own = new Parts()
    const box = (block: Block) => ({ x0: block.west * FT, x1: block.east * FT, z0: -block.north * FT, z1: -block.south * FT })
    const windowAt = (side: Opening['side'], along: number, width = 1.05): Opening => ({ side, at: along, width, sill: 5, rows: 7, kind: 'window' })
    const front = (side: 'front' | 'back', wide: number): Opening[] => [
      { side, at: wide - 3.1, width: 4.6, sill: 0, rows: 13, kind: 'garage' },
      { side, at: wide - 7.4, width: 1, sill: 0, rows: 12, kind: 'door' },
      windowAt(side, wide - 9.4), windowAt(side, 2.4, 2.1),
    ]
    const wide = (block: Block) => (block.east - block.west) * FT
    const sample: HouseLook = { key: 'home', siding: [0.36, 0.385, 0.355], roof: [[0.165, 0.158, 0.15], [0.082, 0.079, 0.078]], door: [0.27, 0.1, 0.045] }
    // Measured from the west: a big slider to the patio, windows on both sides of it. Seen from the yard, left is east.
    const fromEast = (eastFt: number) => (YARD.house.east - eastFt) * FT
    add(house, buildHouse({
      ...box(YARD.house), wall: WALL, rise: RISE, roof: 'hip', look: sample,
      openings: [
        { side: 'back', at: fromEast(36), width: 3.6, sill: 0, rows: 12, kind: 'slider' },
        windowAt('back', fromEast(21)), windowAt('back', fromEast(54), 2.1), windowAt('back', fromEast(61.5)),
        ...front('front', wide(YARD.house)), windowAt('left', 3), windowAt('left', 7.2), windowAt('right', 3), windowAt('right', 7.2),
      ],
    }, kit, own))
    own.build(house)

    const row = (west: number, south: number, facing: 'front' | 'back', i: number, long = 50, deep = 32) => {
      const block = { west, east: west + long, south, north: south + deep }
      const roof = i % 3 === 1 ? 'gable' : 'hip'
      const back = facing === 'front' ? 'back' : 'front'
      add(group, buildHouse({
        ...box(block), wall: WALL, rise: 2.7 + (i % 2) * 0.3, roof, look: LOOKS[i % LOOKS.length],
        openings: [...front(facing, wide(block)), windowAt(back, 3), windowAt(back, 11.5, 2.1), { side: back, at: 7.2, width: 2.4, sill: 0, rows: 12, kind: 'slider' }, windowAt('left', 4.4), windowAt('right', 4.4)],
      }, kit, homes))
      // Its driveway goes to the street it faces.
      const middle = facing === 'front' ? block.east - 3.1 / FT : block.west + 3.1 / FT
      if (facing === 'front') slabs({ west: middle - 8, east: middle + 8, south: streetNorth(south), north: south }, 2.6, 0.96)
      else slabs({ west: middle - 8, east: middle + 8, south: block.north, north: block.north + 26 }, 2.6, 0.96)
    }
    const streetNorth = (south: number) => south - (YARD.house.south - YARD.street.north)

    // ---- Paving ----
    const concrete = setting.concrete()
    function slabs(block: Block, size: number, light = 1) {
      const [w, d] = [(block.east - block.west) * FT, (block.north - block.south) * FT]
      const [nx, nz] = [Math.max(1, Math.round(w / size)), Math.max(1, Math.round(d / size))]
      const corner = at(block.west, block.north)
      always.add(plainBox(shapes, w, 0.03, d), setting.plain('joint', new THREE.Color(0.16, 0.15, 0.125), 1), { x: corner.x + w / 2, y: 0.012, z: corner.z + d / 2 })
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) always.add(shapes.box(w / nx - 0.018, 0.05, d / nz - 0.018, 0.008), concrete, { x: corner.x + (i + 0.5) * (w / nx), y: 0.022, z: corner.z + (j + 0.5) * (d / nz), tint: new THREE.Color().setScalar(between(0.93, 1.05) * light) })
    }
    const asphalt = setting.plain('asphalt', new THREE.Color(0.085, 0.086, 0.09), 0.95)
    function street(southFt: number, northFt: number) {
      const deep = (northFt - southFt) * FT
      always.add(plainBox(shapes, 340, 0.03, deep), asphalt, { x: 12, y: 0.012, z: -((southFt + northFt) / 2) * FT })
      for (const edge of [southFt, northFt]) {
        always.add(plainBox(shapes, 340, 0.1, 0.18), concrete, { x: 12, y: 0.03, z: -edge * FT })
        const walk = edge === northFt ? edge + 4 : edge - 8
        slabs({ west: -300, east: 380, south: walk, north: walk + 4.5 }, 1.5, 0.95)
      }
    }
    street(YARD.street.south - 4, YARD.street.north)
    street(148, 170)
    slabs(YARD.patio, 0.6)
    slabs({ ...YARD.driveway, south: YARD.street.north }, 2.6, 0.97)
    slabs({ west: 40.5, east: 44.5, south: YARD.street.north + 8, north: YARD.house.south }, 1.2, 0.98)

    // Next door on both sides, the backs behind, and across both streets.
    row(118, -34, 'front', 1); row(-102, -34, 'front', 2, 52); row(218, -34, 'front', 3); row(-206, -34, 'front', 0)
    row(-104, 92, 'back', 3, 50); row(8, 92, 'back', 0, 52); row(122, 92, 'back', 2, 48); row(232, 92, 'back', 1); row(-214, 92, 'back', 2)
    row(-122, 198, 'front', 1); row(-6, 198, 'front', 3); row(110, 198, 'front', 0); row(222, 198, 'front', 2)
    row(-138, -146, 'back', 0); row(-20, -146, 'back', 3); row(96, -146, 'back', 2); row(212, -146, 'back', 1)

    // Stepping stones along the side of the house, through the usual gate spot at y=15 and on to the patio.
    const stone = shapes.box(0.86, 0.05, 0.42, 0.012)
    const step = (eastFt: number, northFt: number, turned = false) => always.add(stone, concrete, { ...at(eastFt, northFt), y: 0.012, yaw: turned ? Math.PI / 2 : 0, tint: new THREE.Color(0.68, 0.65, 0.6).multiplyScalar(between(0.9, 1.08)) })
    for (let north = -51; north < 16; north += 2) step(-5.5, north)
    for (let east = -3; east < 25; east += 2) step(east, YARD.path.gateNorth - (east > 21 ? 4 : 0) - (east > 23 ? 1 : 0), true)

    // ---- On the patio ----
    const teak = materials.wood('cedar')
    const pale = new THREE.Color(0.86, 0.9, 1)
    const cushion = setting.plain('cushion', new THREE.Color(0.6, 0.58, 0.52), 0.95)
    const table = at(41, 7)
    always.add(shapes.once('table', () => new THREE.CylinderGeometry(0.62, 0.62, 0.035, 36)), setting.plain('stone-top', new THREE.Color(0.5, 0.48, 0.43), 0.5), { ...table, y: 0.74 })
    always.add(shapes.once('mast', () => new THREE.CylinderGeometry(0.024, 0.024, 2.5, 12)), materials.metal('hardware'), { ...table, y: 1.27 })
    const cloth = setting.plain('cloth', new THREE.Color(0.66, 0.61, 0.5), 0.95)
    cloth.side = THREE.DoubleSide
    always.add(shapes.once('umbrella', () => {
      const geometry = new THREE.ConeGeometry(1.45, 0.5, 8, 1, true).toNonIndexed()
      geometry.computeVertexNormals()
      return geometry
    }), cloth, { ...table, y: 2.42, yaw: 0.3 })
    for (let i = 0; i < 4; i++) {
      const turn = i * (Math.PI / 2) + 0.5
      always.frame = new THREE.Matrix4().makeRotationY(turn).setPosition(table.x + Math.sin(turn) * 1.02, 0, table.z + Math.cos(turn) * 1.02)
      always.add(shapes.box(0.46, 0.04, 0.46, 0.008), teak, { y: 0.46, tint: pale })
      always.add(shapes.box(0.46, 0.4, 0.035, 0.008), teak, { y: 0.72, z: 0.22, pitch: 0.12, tint: pale })
      for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) always.add(shapes.box(0.04, 0.46, 0.04, 0.004), teak, { x, y: 0.23, z, tint: pale })
    }
    always.frame = new THREE.Matrix4()
    for (const east of [28.2, 32]) {
      const spot = at(east, 7.4)
      always.add(shapes.box(0.64, 0.1, 1.3, 0.03), cushion, { ...spot, y: 0.36, z: spot.z + 0.2 })
      always.add(shapes.box(0.64, 0.1, 0.72, 0.03), cushion, { ...spot, y: 0.55, z: spot.z - 0.72, pitch: 0.6 })
      always.add(shapes.box(0.7, 0.06, 1.95, 0.008), teak, { ...spot, y: 0.28, z: spot.z - 0.08, tint: pale })
      for (const x of [-0.3, 0.3]) for (const z of [-0.95, 0.8]) always.add(shapes.box(0.05, 0.27, 0.05, 0.004), teak, { x: spot.x + x, y: 0.135, z: spot.z + z, tint: pale })
    }

    // ---- Beds along the house and in one corner, never where a fence usually goes ----
    function bed(west: number, east: number, south: number, north: number) {
      const spot = at((west + east) / 2, (south + north) / 2)
      const shape = new THREE.Shape()
      const [w, d] = [((east - west) / 2) * FT, ((north - south) / 2) * FT]
      for (let i = 0; i <= 40; i++) {
        const turn = (i / 40) * Math.PI * 2
        const round = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.42)
        shape.lineTo(round(Math.cos(turn)) * w, round(Math.sin(turn)) * d)
      }
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(spot.x, 0, spot.z)
      const mesh = new THREE.Mesh(geometry, setting.mulch())
      mesh.receiveShadow = true
      loose.push(geometry)
      group.add(mesh)
    }
    bed(15.5, 24.2, 0.2, 4.2)
    bed(47.8, 64.8, 0.2, 4.2)
    bed(15.4, 39, YARD.house.south - 4.4, YARD.house.south - 0.2)
    const low = (east: number, north: number, size: number) => {
      const spot = at(east, north)
      shrub(spot.x, size * 0.72, spot.z, [size * 1.1, size * 0.9, size * 0.9], 1300 * size, { warm: random() * 0.5, geometry: broad, scale: 0.8 })
    }
    for (const [east, size] of [[17, 0.46], [20, 0.4], [23, 0.42], [49.5, 0.44], [52.8, 0.38], [56.2, 0.44], [59.6, 0.4], [63, 0.48]]) low(east, 2.3, size)
    for (const [east, size] of [[17, 0.5], [21, 0.44], [25, 0.5], [29, 0.4], [33, 0.5], [37, 0.42]]) low(east, YARD.house.south - 2.3, size)
    const flowers = [new THREE.Color(0.72, 0.7, 0.64), new THREE.Color(0.24, 0.13, 0.42), new THREE.Color(0.62, 0.2, 0.16)]
    for (const [east, i] of [[18.5, 0], [21.6, 1], [51.2, 0], [54.6, 2], [58, 0], [61.4, 1]]) {
      const spot = at(east, 3.4)
      shrub(spot.x, 0.16, spot.z, [0.26, 0.17, 0.24], 260, { scale: 0.6 })
      blossoms(spot.x, 0.26, spot.z, 0.27, 44, flowers[i])
    }

    const grow = (east: number, north: number, radiusFt: number, count: number, warm?: number) => { const spot = at(east, north); tree(spot.x, spot.z, radiusFt * FT, count, warm) }
    const home = at(YARD.tree.eastFt, YARD.tree.northFt)
    grow(YARD.tree.eastFt, YARD.tree.northFt, YARD.tree.radius, 2600)
    for (let i = 0; i < 7; i++) tuft(home.x + Math.sin(i * 0.9) * 0.75, home.z + Math.cos(i * 0.9) * 0.75, 0.42, 60)
    // Around the yard, well clear of the back and the sides.
    grow(134, 40, 12, 1000); grow(-52, 74, 11, 1000, 0.5); grow(98, 122, 10, 900); grow(-24, -46, 8, 900); grow(104, -52, 9, 800, 0.5); grow(-24, 126, 9, 700)
    for (const [east, north, tall, spread] of [[100, -20, 5.6, 1.1], [-26, 98, 6.2, 1.15], [112, 78, 6.4, 1.2], [8, -50, 4.6, 0.95], [70, -50, 5, 1], [200, 40, 6.4, 1.2], [-60, -52, 5.6, 1.1], [70, 180, 6.2, 1.2], [-40, 184, 6.4, 1.2], [178, 184, 6, 1.1], [60, -118, 6, 1.1]]) {
      const spot = at(east, north)
      palm(spot.x, spot.z, tall, spread)
    }
    const distant: [number, number, number][] = [[-160, 50, 14], [-128, 134, 13], [196, 134, 14], [180, 20, 11], [-34, 250, 15], [84, 256, 16], [190, 258, 15], [310, 60, 15], [-170, 250, 16], [-70, -110, 12], [60, -170, 14], [180, -110, 13], [300, 230, 17], [-150, -100, 13], [-250, -60, 15], [290, -90, 15], [30, 330, 20], [150, 340, 20], [-90, 340, 21], [-270, 300, 22], [300, 350, 22], [-60, -220, 17], [110, -224, 18], [250, -230, 18], [-200, -210, 18]]
    for (const [east, north, radius] of distant) grow(east, north, radius, 260, random() * 0.6)
    // Hedges along the neighbors' own lines, away from where this fence stands.
    for (const [east, north, long, across] of [[106, 20, 0.5, 8], [-30, 24, 0.45, 9], [40, 84, 9, 0.5]]) {
      const spot = at(east, north)
      shrub(spot.x, 0.6, spot.z, [long, 0.62, across], 3200, { boxy: true, scale: 1.6, geometry: broad })
    }

    // A row of far trees closes the horizon.
    const line = new THREE.Mesh(new THREE.CylinderGeometry(190, 190, 10, 96, 1, true), setting.treeline())
    line.position.y = 4.2
    loose.push(line.geometry)
    group.add(line)
    homes.build(group)
    always.build(group)
    soft.build(group)
  }

  return {
    group,
    house,
    ghost,
    ground,
    dispose() {
      clearParts(house)
      clearParts(ghost)
      clearParts(group)
      loose.forEach((item) => item.dispose())
    },
  }
}

/** A wide sheet, finest around the lot, that follows the ground where that is known. */
function groundGeometry(property: Property, ground: Ground) {
  if (!property.terrain) return new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2)
  const { west, south, columns, rows, stepFt } = property.terrain
  const middle = at(west + ((columns - 1) * stepFt) / 2, south + ((rows - 1) * stepFt) / 2)
  const geometry = new THREE.PlaneGeometry(2, 2, 180, 180).rotateX(-Math.PI / 2)
  const { position } = geometry.attributes
  const spread = (v: number) => v * 60 + Math.sign(v) * Math.pow(Math.abs(v), 6) * 390
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [middle.x + spread(position.getX(i)), middle.z + spread(position.getZ(i))]
    position.setXYZ(i, x, ground(x, z), z)
  }
  geometry.computeVertexNormals()
  return geometry
}
