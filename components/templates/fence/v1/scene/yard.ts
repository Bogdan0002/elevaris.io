import * as THREE from 'three'
import type { Block } from '@/lib/fence/route'
import { YARD } from '@/lib/fence/yard'
import { FT } from './fence'
import { createPlanter, plainBox } from './garden'
import { Parts, clearParts, seeded, type Shapes } from './kit'
import type { Materials } from './materials'

/** Where a spot in feet stands in the scene. North is away from us. */
export const at = (eastFt: number, northFt: number) => ({ x: eastFt * FT, z: -northFt * FT })

export const WALL = 2.95
const EAVE = 0.62
const PITCH = Math.atan(5 / 12)
/** Height of the ridge above the ground. */
export const ridgeOf = (block: Block) => WALL + 0.2 + (Math.min(block.north - block.south, block.east - block.west) * FT / 2 + EAVE) * Math.tan(PITCH)

export interface Yard {
  group: THREE.Group
  /** The sample house. Hidden when it stands between the visitor and the fence; its outline stays on the ground. */
  house: THREE.Group
  dispose: () => void
}

/** Grass from above: the showroom's lawn, laid so its repeats don't show, with large lighter and drier patches. */
function lawnMaterial(materials: Materials) {
  const base = materials.setting.lawn()
  const material = base.clone()
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround=(modelMatrix*vec4(position,1.)).xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec2 vGround;
        float gh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
        float gn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 g1=texture2D(map,vGround/3.75).rgb;
        vec3 g2=texture2D(map,mat2(.8,-.6,.6,.8)*vGround/5.3+.37).rgb;
        float patchy=gn(vGround*.16+3.)*.6+gn(vGround*.47+9.)*.4;
        vec3 grass=mix(g1,g2,smoothstep(.3,.7,gn(vGround*.7)));
        grass*=.84+.36*patchy;
        grass=mix(vec3(dot(grass,vec3(.3,.6,.1))),grass,.84)*vec3(1.02,.96,1.06);
        grass=mix(grass,grass*vec3(1.22,1.05,.8),smoothstep(.5,.9,gn(vGround*.13+20.))*.45);
        // Mown in stripes, barely.
        grass*=1.+.045*smoothstep(-.4,.4,sin(vGround.x*3.6+gn(vGround*.4)));
        diffuseColor.rgb*=grass;`)
  }
  material.customProgramCacheKey = () => 'yard-lawn'
  return material
}

export function buildYard(shapes: Shapes, materials: Materials, small: boolean, kind: 'sample' | 'neutral'): Yard {
  const group = new THREE.Group()
  const house = new THREE.Group()
  const always = new Parts()
  const soft = new Parts()
  const { setting } = materials
  const random = seeded(20270119)
  const planter = createPlanter({ shapes, materials, small, random, soft, always })
  const { shrub, palm, broad, between } = planter
  const loose: { dispose: () => void }[] = []

  const grass = lawnMaterial(materials)
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), grass)
  lawn.rotation.x = -Math.PI / 2
  lawn.receiveShadow = true
  loose.push(lawn.geometry, grass)
  group.add(lawn)

  if (kind === 'neutral') {
    // A real property: nothing here pretends to know what stands around the line.
    const grid = new THREE.GridHelper(240, 80, 0xe9efe2, 0xe9efe2)
    const lines = grid.material as THREE.LineBasicMaterial
    Object.assign(lines, { transparent: true, opacity: 0.16, depthWrite: false })
    grid.position.y = 0.012
    loose.push(grid.geometry, lines)
    group.add(grid)
    return { group, house, dispose: () => { loose.forEach((item) => item.dispose()) } }
  }

  // ---- Buildings ----
  const stucco = setting.stucco()
  const trim = setting.plain('trim', new THREE.Color(0.72, 0.7, 0.65), 0.6)
  const roof = setting.plain('yard-roof', new THREE.Color(0.3, 0.262, 0.225), 0.9)
  const under = setting.plain('yard-roof-under', new THREE.Color(0.14, 0.12, 0.1), 0.95)

  function building(target: THREE.Group, block: Block, options: { tiles: boolean; tint: [number, number, number]; walls: [number, number, number] }) {
    const parts = new Parts()
    const [wide, deep] = [(block.east - block.west) * FT, (block.north - block.south) * FT]
    const middle = at((block.west + block.east) / 2, (block.south + block.north) / 2)
    parts.add(plainBox(shapes, wide, WALL, deep), stucco, { ...middle, y: WALL / 2, tint: new THREE.Color(...options.walls) })
    parts.add(plainBox(shapes, wide + EAVE * 2, 0.17, deep + EAVE * 2), trim, { ...middle, y: WALL + 0.085 })

    // Hip roof: a solid shape underneath, tiles in rows on top of it.
    const [halfWide, halfDeep] = [wide / 2 + EAVE, deep / 2 + EAVE]
    const run = Math.min(halfWide, halfDeep)
    const rise = run * Math.tan(PITCH)
    const [ridgeX, ridgeZ] = [halfWide - run, halfDeep - run]
    const base = WALL + 0.17
    const p = (x: number, y: number, z: number) => [middle.x + x, base + y, middle.z + z]
    const [a, b, c, d] = [p(-halfWide, 0, halfDeep), p(halfWide, 0, halfDeep), p(halfWide, 0, -halfDeep), p(-halfWide, 0, -halfDeep)]
    const [r1, r2, r3, r4] = [p(-ridgeX, rise, ridgeZ), p(ridgeX, rise, ridgeZ), p(ridgeX, rise, -ridgeZ), p(-ridgeX, rise, -ridgeZ)]
    const faces = [a, b, r2, a, r2, r1, b, c, r3, b, r3, r2, c, d, r4, c, r4, r3, d, a, r1, d, r1, r4]
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(faces.flat(), 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((faces.length) * 2).fill(0), 2))
    geometry.computeVertexNormals()
    const solid = new THREE.Mesh(geometry, options.tiles ? under : roof)
    solid.castShadow = solid.receiveShadow = true
    loose.push(geometry)
    target.add(solid)

    const tileWide = options.tiles ? 0.42 : 0.9
    const slope = run / Math.cos(PITCH)
    const rows = Math.ceil(slope / (options.tiles ? 0.4 : 0.8))
    const step = slope / rows
    const tile = shapes.box(tileWide - 0.012, 0.034, step + 0.07, 0.01)
    const [tr, tg, tb] = options.tint
    for (const [yaw, half, reach] of [[0, halfWide, halfDeep], [Math.PI, halfWide, halfDeep], [Math.PI / 2, halfDeep, halfWide], [-Math.PI / 2, halfDeep, halfWide]] as const) {
      parts.frame = new THREE.Matrix4().makeRotationY(yaw).setPosition(middle.x, 0, middle.z)
      for (let row = 0; row < rows; row++) {
        const up = (row + 0.5) * step
        const inward = up * Math.cos(PITCH)
        const edge = Math.max(half - inward, 0.1)
        const count = Math.ceil((edge * 2) / tileWide)
        for (let i = 0; i < count; i++) {
          const x = -edge + ((edge * 2) / count) * (i + 0.5)
          const light = between(0.8, 1.2)
          parts.add(tile, roof, { x, y: base + up * Math.sin(PITCH) + 0.028, z: reach - inward, pitch: PITCH + 0.045, tint: new THREE.Color(light * tr, light * between(0.96, 1.03) * tg, light * between(0.92, 1.04) * tb) })
        }
      }
    }
    // Hips and ridge get a cap each.
    parts.frame = new THREE.Matrix4()
    const cap = (from: number[], to: number[]) => {
      const [u, v] = [new THREE.Vector3(...from), new THREE.Vector3(...to)]
      const long = u.distanceTo(v)
      if (long < 0.05) return
      const flat = Math.hypot(v.x - u.x, v.z - u.z)
      const pieces = Math.ceil(long / 0.42)
      for (let i = 0; i < pieces; i++) {
        const spot = u.clone().lerp(v, (i + 0.5) / pieces)
        parts.add(shapes.box(0.2, 0.05, long / pieces + 0.05, 0.016), roof, { x: spot.x, y: spot.y + 0.055, z: spot.z, yaw: Math.atan2(v.x - u.x, v.z - u.z), pitch: -Math.atan2(v.y - u.y, flat) + 0.03, tint: new THREE.Color().setScalar(between(0.88, 1.12)).multiply(new THREE.Color(tr, tg, tb)) })
      }
    }
    cap(a, r1); cap(b, r2); cap(c, r3); cap(d, r4)
    if (ridgeX > 0.05) cap(r1, r2)
    else if (ridgeZ > 0.05) cap(r1, r4)
    return parts
  }

  const own = building(house, YARD.house, { tiles: true, tint: [1, 1, 1], walls: [1, 1, 1] })
  const back = at(0, YARD.house.north).z
  const opening = (eastFt: number, width: number, height: number, low: number) => {
    const x = eastFt * FT
    own.add(plainBox(shapes, width, height, 0.03), setting.glass(), { x, y: low + height / 2, z: back - 0.012 + 0.016 })
    for (const side of [-1, 1]) own.add(shapes.box(0.09, height + 0.18, 0.07, 0.01), trim, { x: x + side * (width / 2 + 0.03), y: low + height / 2, z: back + 0.03 })
    for (const y of [low - 0.045, low + height + 0.045]) own.add(shapes.box(width + 0.16, 0.09, 0.08, 0.01), trim, { x, y, z: back + 0.032 })
    const panes = Math.round(width / 0.95)
    for (let i = 1; i < panes; i++) own.add(shapes.box(0.05, height, 0.05, 0.006), trim, { x: x - width / 2 + (width / panes) * i, y: low + height / 2, z: back + 0.03 })
  }
  opening(36, 3.6, 2.15, 0.08)
  opening(21, 1.5, 1.2, 0.95)
  opening(54, 1.7, 1.2, 0.95)
  own.build(house)
  group.add(house)

  building(group, YARD.neighbors[0], { tiles: true, tint: [0.92, 0.86, 0.8], walls: [0.98, 1, 1.02] }).build(group)
  building(group, YARD.neighbors[1], { tiles: true, tint: [1.12, 0.84, 0.66], walls: [1.02, 0.98, 0.9] }).build(group)
  // Further away: roofs and walls only, enough for a neighborhood.
  const far: [number, number, number, number][] = [[118, 92, 48, 32], [-112, 96, 52, 32], [230, 88, 50, 34], [232, -34, 50, 36], [-120, 215, 50, 34], [6, 215, 54, 34], [124, 212, 50, 34], [246, 208, 52, 34], [-236, 150, 50, 34], [60, 330, 60, 36], [-70, 330, 54, 34], [190, 332, 54, 34], [-150, -170, 52, 34], [-20, -176, 52, 34], [108, -172, 50, 34]]
  far.forEach(([west, south, wide, deep], i) => {
    const warm = [[1, 1, 1], [1.14, 0.88, 0.7], [0.8, 0.82, 0.86], [1.05, 0.95, 0.85]][i % 4] as [number, number, number]
    building(group, { west, south, east: west + wide, north: south + deep }, { tiles: false, tint: warm, walls: [1, 0.98 - (i % 3) * 0.03, 0.95] }).build(group)
  })

  // ---- Paving ----
  const concrete = setting.concrete()
  function slabs(block: Block, size: number, light = 1) {
    const [wide, deep] = [(block.east - block.west) * FT, (block.north - block.south) * FT]
    const [nx, nz] = [Math.max(1, Math.round(wide / size)), Math.max(1, Math.round(deep / size))]
    const corner = at(block.west, block.north)
    always.add(plainBox(shapes, wide, 0.03, deep), setting.plain('joint', new THREE.Color(0.2, 0.18, 0.15), 1), { x: corner.x + wide / 2, y: 0.012, z: corner.z + deep / 2 })
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) always.add(shapes.box(wide / nx - 0.022, 0.05, deep / nz - 0.022, 0.008), concrete, { x: corner.x + (i + 0.5) * (wide / nx), y: 0.022, z: corner.z + (j + 0.5) * (deep / nz), tint: new THREE.Color().setScalar(between(0.93, 1.06) * light) })
  }
  slabs(YARD.patio, 0.95)
  slabs({ ...YARD.driveway, south: YARD.street.north }, 2.6, 0.96)
  slabs({ west: 28, east: 33, south: YARD.street.north + 8, north: YARD.house.south }, 1.5, 0.98)
  slabs({ west: -260, east: 260, south: YARD.street.north + 3, north: YARD.street.north + 8 }, 1.6, 0.94)
  const asphalt = setting.plain('asphalt', new THREE.Color(0.085, 0.086, 0.09), 0.95)
  const road = (YARD.street.north - YARD.street.south) * FT * 1.35
  always.add(plainBox(shapes, 320, 0.03, road), asphalt, { x: 12, y: 0.012, z: -YARD.street.north * FT + road / 2 })
  always.add(plainBox(shapes, 320, 0.09, 0.2), concrete, { x: 12, y: 0.03, z: -YARD.street.north * FT })
  // Stepping stones along the side of the house, through the usual gate spot at y=15 and on to the patio.
  const stone = shapes.box(0.86, 0.05, 0.42, 0.012)
  const step = (eastFt: number, northFt: number, turned = false) => always.add(stone, concrete, { ...at(eastFt, northFt), y: 0.012, yaw: turned ? Math.PI / 2 : 0, tint: new THREE.Color(0.66, 0.62, 0.56).multiplyScalar(between(0.88, 1.08)) })
  for (let north = -51; north < 16; north += 2) step(-5.5, north)
  for (let east = -3; east < 25; east += 2) step(east, YARD.path.gateNorth - (east > 21 ? 4 : 0) - (east > 23 ? 1 : 0), true)

  // ---- On the patio ----
  const teak = materials.wood('cedar')
  const pale = new THREE.Color(0.86, 0.9, 1)
  const table = at(41, 7)
  always.add(shapes.once('table', () => new THREE.CylinderGeometry(0.62, 0.62, 0.035, 36)), setting.plain('stone-top', new THREE.Color(0.6, 0.57, 0.51), 0.5), { ...table, y: 0.74 })
  always.add(shapes.once('mast', () => new THREE.CylinderGeometry(0.024, 0.024, 2.5, 12)), materials.metal('hardware'), { ...table, y: 1.27 })
  const umbrella = shapes.once('umbrella', () => {
    const geometry = new THREE.ConeGeometry(1.45, 0.5, 8, 1, true).toNonIndexed()
    geometry.computeVertexNormals()
    return geometry
  })
  const cloth = setting.plain('cloth', new THREE.Color(0.74, 0.68, 0.56), 0.95)
  cloth.side = THREE.DoubleSide
  always.add(umbrella, cloth, { ...table, y: 2.42, yaw: 0.3 })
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
    always.add(shapes.box(0.64, 0.1, 1.3, 0.03), setting.plain('cushion', new THREE.Color(0.7, 0.67, 0.6), 0.95), { ...spot, y: 0.36, z: spot.z - 0.2 })
    always.add(shapes.box(0.64, 0.1, 0.72, 0.03), setting.plain('cushion', new THREE.Color(0.7, 0.67, 0.6), 0.95), { ...spot, y: 0.55, z: spot.z + 0.72, pitch: 0.6 })
    always.add(shapes.box(0.7, 0.06, 1.95, 0.008), teak, { ...spot, y: 0.28, z: spot.z + 0.08, tint: pale })
    for (const x of [-0.3, 0.3]) for (const z of [-0.8, 0.95]) always.add(shapes.box(0.05, 0.27, 0.05, 0.004), teak, { x: spot.x + x, y: 0.135, z: spot.z + z, tint: pale })
  }

  // ---- Plants. Low along the house, one tree, nothing where a fence usually goes ----
  for (const [east, size] of [[17, 0.5], [19.5, 0.42], [23.5, 0.44], [49.5, 0.48], [52.5, 0.4], [56, 0.46], [59.5, 0.42], [63, 0.52]]) {
    const spot = at(east, 2.6)
    shrub(spot.x, size * 0.72, spot.z, [size * 1.1, size * 0.9, size * 0.9], 900 * size, { warm: random() * 0.5, geometry: broad, scale: 0.8 })
  }
  for (const [east, size] of [[17, 0.5], [21, 0.44], [25, 0.5], [36, 0.5], [40, 0.42]]) {
    const spot = at(east, YARD.house.south - 2.6)
    shrub(spot.x, size * 0.72, spot.z, [size * 1.1, size * 0.9, size * 0.9], 700 * size, { warm: random() * 0.5, geometry: broad, scale: 0.8 })
  }

  function tree(eastFt: number, northFt: number, radius: number, count: number) {
    const spot = at(eastFt, northFt)
    const r = radius * FT
    always.add(shapes.once('tree-trunk', () => new THREE.CylinderGeometry(0.12, 0.2, 1, 12)), setting.plain('bark', new THREE.Color(0.25, 0.205, 0.155), 0.95), { ...spot, y: r * 0.42, scale: [r * 0.55, r * 0.95, r * 0.55] })
    for (let i = 0; i < 9; i++) {
      const turn = i * 2.4
      const out = i ? r * (0.34 + 0.24 * random()) : 0
      const size = r * (i ? 0.42 + 0.14 * random() : 0.62)
      shrub(spot.x + Math.sin(turn) * out, r * (i ? 0.98 + 0.34 * random() : 1.32), spot.z + Math.cos(turn) * out, [size, size * 0.78, size], count, { warm: 0.35 + random() * 0.45, geometry: broad, crown: true, scale: count > 1000 ? 2.1 : count > 300 ? 2.6 : 5.4 })
    }
  }
  tree(YARD.tree.eastFt, YARD.tree.northFt, YARD.tree.radius, 2600)
  // Around the yard, well clear of the back and the sides.
  tree(134, 40, 12, 1000)
  tree(-52, 84, 11, 1000)
  tree(96, 104, 10, 900)
  tree(-58, -44, 9, 900)
  for (const [east, north, tall, spread] of [[100, -44, 5.6, 1.1], [-34, 104, 6.2, 1.15], [142, 82, 6.4, 1.2], [8, -50, 4.6, 0.95]]) {
    const spot = at(east, north)
    palm(spot.x, spot.z, tall, spread)
  }
  const distant: [number, number, number][] = [[-170, 60, 16], [-110, 160, 15], [70, 176, 15], [196, 150, 16], [196, 30, 14], [-40, 190, 13], [0, 290, 17], [140, 290, 17], [290, 100, 16], [-230, 250, 18], [-60, -120, 14], [60, -126, 13], [180, -130, 15], [280, 260, 18], [-150, 20, 13], [-190, -60, 15], [260, -60, 15], [30, 420, 20], [180, 420, 20], [-120, 430, 22], [-300, 330, 22], [330, 380, 22]]
  for (const [east, north, radius] of distant) tree(east, north, radius, 240)
  // Hedges on the far side of both neighbors' yards.
  for (const [east, north, long, across] of [[108, 40, 0.55, 9], [-46, 20, 0.5, 9]]) {
    const spot = at(east, north)
    shrub(spot.x, 0.6, spot.z, [long, 0.62, across], 2600, { boxy: true, scale: 1.8, geometry: broad })
  }

  // A row of far trees closes the horizon.
  const line = new THREE.Mesh(new THREE.CylinderGeometry(190, 190, 24, 96, 1, true), setting.treeline())
  line.position.y = 11
  loose.push(line.geometry)
  group.add(line)

  // What is left of the house when it is out of the way.
  const footprint = new Parts()
  const { house: block } = YARD
  const middle = at((block.west + block.east) / 2, (block.south + block.north) / 2)
  footprint.add(plainBox(shapes, (block.east - block.west) * FT - 0.02, 0.1, (block.north - block.south) * FT - 0.02), concrete, { ...middle, y: 0.05, tint: new THREE.Color(0.95, 0.96, 1) })
  footprint.build(group)

  always.build(group)
  soft.build(group)

  return {
    group,
    house,
    dispose() {
      clearParts(house)
      clearParts(group)
      loose.forEach((item) => item.dispose())
    },
  }
}
