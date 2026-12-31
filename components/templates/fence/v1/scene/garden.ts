import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { DEPTH, GATE_CENTER } from './fence'
import { Parts, clearParts, seeded, type Shapes } from './kit'
import type { Materials } from './materials'

const WALL_Z = -DEPTH
const PATH_HALF = 0.62

export const SKY = /* glsl */ `
vec3 skyColor(vec3 dir){
  float h=clamp(dir.y,0.,1.);
  vec3 c=mix(vec3(.80,.86,.92),vec3(.44,.58,.80),pow(h,.55));
  c=mix(c,vec3(.20,.36,.64),smoothstep(.35,1.,h));
  float glow=pow(max(dot(dir,normalize(vec3(-.62,.62,.56))),0.),6.);
  return c+vec3(.34,.25,.13)*glow;
}
`

/** The same sky lights the scene and stands behind it. */
export function createSky(forLight: boolean) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(forLight ? 10 : 80, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        ${SKY}
        float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
        float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }
        void main(){
          vec3 dir=normalize(vDir);
          vec3 c=skyColor(dir);
          ${forLight ? `
          vec3 ground=vec3(.27,.27,.15);
          c=mix(ground,c,smoothstep(-.03,.03,dir.y));` : `
          c*=vec3(.60,.80,1.04);
          vec2 p=dir.xz/(dir.y+.16)*1.25;
          float cloud=smoothstep(.5,.86,fbm(p+vec2(3.4,1.2)));
          float body=fbm(p*2.4+9.);
          c=mix(c,vec3(1.0,.985,.96)*(.86+.26*body),cloud*.82*smoothstep(.02,.2,dir.y));`}
          gl_FragColor=vec4(c,1.);
        }`,
    }),
  )
}

export interface Garden {
  group: THREE.Group
  setPath: (visible: boolean) => void
  dispose: () => void
}

/** Everything that grows, for the showroom and for the yard. `random` decides each leaf, so the call order matters. */
export function createPlanter({ shapes, materials, small, random, soft, always }: { shapes: Shapes; materials: Materials; small: boolean; random: () => number; soft: Parts; always: Parts }) {
  const { setting } = materials
  const between = (from: number, to: number) => from + random() * (to - from)
  const dense = small ? 0.55 : 1
  const leaf = shapes.once('leaf', () => leafGeometry(0.036, 0.085))
  const broad = shapes.once('broad-leaf', () => leafGeometry(0.06, 0.15))
  const green = (light: number, warm = 0) => new THREE.Color((0.075 + warm * 0.09) * light, (0.165 + warm * 0.05) * light, 0.036 * light)

  /** Leaves over the surface of a rounded shape, darker towards the inside. */
  function shrub(x: number, y: number, z: number, radius: [number, number, number], count: number, options: { geometry?: THREE.BufferGeometry; warm?: number; boxy?: boolean; scale?: number; /** Leaves lie down on top, for crowns that are seen from above. */ crown?: boolean } = {}) {
    const total = Math.round(count * dense)
    const grow = (small ? 1.28 : 1) * (options.scale ?? 1)
    for (let i = 0; i < total; i++) {
      const direction = new THREE.Vector3(between(-1, 1), between(-0.98, 1), between(-1, 1))
      if (options.boxy) {
        // Pick a side by its size, so long hedges are as full as short ones.
        const [ax, ay, az] = [radius[1] * radius[2], radius[0] * radius[2] * 0.6, radius[0] * radius[1]]
        const pick = random() * (ax + ay + az)
        if (pick < ax) direction.x = Math.sign(direction.x)
        else if (pick < ax + ay) direction.y = 1
        else direction.z = Math.sign(direction.z)
      }
      else direction.normalize()
      const deep = Math.pow(random(), 0.55)
      const reach = (0.72 + 0.3 * deep) * (options.boxy ? 1 : 0.88 + 0.16 * Math.sin(direction.x * 5 + x * 3) * Math.cos(direction.z * 4 + direction.y * 3))
      const light = (0.35 + 0.95 * deep) * between(0.75, 1.3)
      soft.add(options.geometry ?? leaf, setting.leaf(), {
        x: x + direction.x * radius[0] * reach,
        y: Math.max(0.03, y + direction.y * radius[1] * reach),
        z: z + direction.z * radius[2] * reach,
        yaw: Math.atan2(direction.x, direction.z) + between(-0.9, 0.9),
        pitch: (options.crown ? 1.05 + direction.y * 0.25 : 0.75 - direction.y * 0.9) + between(-0.6, 0.6),
        roll: between(-0.8, 0.8),
        scale: grow * between(0.75, 1.3),
        tint: green(light, (options.warm ?? 0) + random() * 0.35),
      })
    }
    const core = options.crown ? setting.plain('crown', new THREE.Color(0.06, 0.1, 0.026), 1) : setting.plain('core', new THREE.Color(0.026, 0.056, 0.014), 1)
    // Reaches almost to the ends of long hedges, so the leaves there have something behind them.
    const inner = (r: number) => Math.max(r * 1.45, r * 2 - 0.5)
    if (options.boxy) always.add(plainBox(shapes, inner(radius[0]), radius[1] * 1.55, inner(radius[2])), core, { x, y: y * 0.96, z })
    else always.add(shapes.once('core', () => new THREE.IcosahedronGeometry(1, 2)), core, { x, y, z, scale: radius.map((r) => r * 0.62) as [number, number, number] })
  }

  const reed = shapes.once('reed', () => reedGeometry())
  function tuft(x: number, z: number, size: number, count: number) {
    for (let i = 0; i < count * dense; i++) {
      const angle = random() * Math.PI * 2
      const lean = Math.pow(random(), 0.7)
      const light = between(0.7, 1.35)
      soft.add(reed, setting.leaf(), { x: x + Math.sin(angle) * 0.07 * lean, y: 0, z: z + Math.cos(angle) * 0.07 * lean, yaw: angle, pitch: lean * 0.62, scale: [size * 1.1, size * between(0.75, 1.15), size], tint: green(light, 0.35 + random() * 0.4) })
    }
  }
  const frond = shapes.once('frond', () => frondGeometry(small ? 22 : 34))
  const trunk = shapes.once('trunk', () => trunkGeometry())
  const bark = setting.plain('bark', new THREE.Color(0.25, 0.205, 0.155), 0.95)

  function palm(x: number, z: number, tall: number, spread: number) {
    const bend = between(-0.05, 0.05)
    always.add(trunk, bark, { x, y: 0, z, scale: [1, tall, 1], roll: bend })
    const top = new THREE.Vector3(x - Math.sin(bend) * tall, Math.cos(bend) * tall, z)
    const fronds = 24
    for (let i = 0; i < fronds; i++) {
      const ring = i / fronds
      soft.add(frond, setting.leaf(), {
        x: top.x, y: top.y - ring * 0.12, z: top.z,
        yaw: i * 2.39996 + between(-0.15, 0.15),
        pitch: -0.95 + ring * 1.5 + between(-0.1, 0.1),
        scale: spread * between(0.85, 1.12),
        tint: green(between(0.8, 1.35) * (1 - ring * 0.25), 0.2 + ring * 0.4),
      })
    }
  }

  return { shrub, tuft, palm, broad, dense, between, green }
}

/** A box with sharp edges and texture coordinates in meters. */
export function plainBox(shapes: Shapes, width: number, height: number, depth: number) {
  return shapes.once(`plain ${width.toFixed(3)} ${height.toFixed(3)} ${depth.toFixed(3)}`, () => {
    const geometry = new THREE.BoxGeometry(width, height, depth)
    const { position, normal, uv } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const along = Math.abs(normal.getX(i)) > 0.5 ? position.getZ(i) : position.getX(i)
      uv.setXY(i, along + width, Math.abs(normal.getY(i)) > 0.5 ? position.getZ(i) : position.getY(i) + height)
    }
    return geometry
  })
}

export function buildGarden(shapes: Shapes, materials: Materials, small: boolean): Garden {
  const group = new THREE.Group()
  const always = new Parts()
  const soft = new Parts()
  const { setting } = materials
  const random = seeded(20270104)
  const between = (from: number, to: number) => from + random() * (to - from)
  const loose: THREE.BufferGeometry[] = []

  // ---- Ground ----
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), setting.lawn())
  lawn.rotation.x = -Math.PI / 2
  lawn.receiveShadow = true
  loose.push(lawn.geometry)
  group.add(lawn)

  const trees = new THREE.Mesh(new THREE.CylinderGeometry(44, 44, 9, 64, 1, true), setting.treeline())
  trees.position.y = 4.1
  loose.push(trees.geometry)
  group.add(trees)

  // ---- House ----
  const stucco = setting.stucco()
  const trim = setting.plain('trim', new THREE.Color(0.72, 0.7, 0.65), 0.6)
  const wallHeight = 2.95
  const [wallLeft, wallRight] = [-5.7, 9]
  const pane = { x: -0.95, y: 1.45, width: 1.7, height: 1.35 }
  // The wall is built around the window, so the glass sits back in a real opening.
  const wall = (x0: number, x1: number, y0: number, y1: number) => always.add(plainBox(shapes, x1 - x0, y1 - y0, 0.24), stucco, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: WALL_Z - 0.12 })
  const [wx0, wx1, wy0, wy1] = [pane.x - pane.width / 2, pane.x + pane.width / 2, pane.y - pane.height / 2, pane.y + pane.height / 2]
  wall(wallLeft, wx0, 0, wallHeight)
  wall(wx1, wallRight, 0, wallHeight)
  wall(wx0, wx1, 0, wy0)
  wall(wx0, wx1, wy1, wallHeight)
  always.add(plainBox(shapes, 0.24, wallHeight, 8), stucco, { x: wallLeft + 0.12, y: wallHeight / 2, z: WALL_Z - 4 })
  always.add(shapes.box(wallRight - wallLeft, 0.16, 0.03, 0.006), trim, { x: (wallLeft + wallRight) / 2, y: 0.08, z: WALL_Z + 0.006, tint: new THREE.Color(0.7, 0.68, 0.64) })

  const glassZ = WALL_Z - 0.13
  always.add(plainBox(shapes, pane.width, pane.height, 0.012), setting.glass(), { x: pane.x, y: pane.y, z: glassZ })
  const curtain = setting.plain('curtain', new THREE.Color(0.62, 0.58, 0.5), 0.95)
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
    always.add(shapes.once('curtain', () => new THREE.CylinderGeometry(0.036, 0.036, 1.3, 10)), curtain, { x: pane.x + side * (pane.width / 2 - 0.05 - i * 0.052), y: pane.y, z: glassZ + 0.012, scale: [1, 1, 0.24] })
  }
  const bar = (w: number, h: number, x: number, y: number, d = 0.06) => always.add(shapes.box(w, h, d, 0.006), trim, { x: pane.x + x, y: pane.y + y, z: glassZ + 0.04 })
  for (const side of [-1, 1]) {
    bar(0.065, pane.height, side * (pane.width / 2 - 0.032), 0)
    bar(pane.width, 0.065, 0, side * (pane.height / 2 - 0.032))
  }
  bar(0.05, pane.height, 0, 0)
  bar(pane.width, 0.03, 0, 0.2, 0.05)
  always.add(shapes.box(pane.width + 0.26, 0.09, 0.14, 0.012), trim, { x: pane.x, y: wy0 - 0.045, z: WALL_Z + 0.03 })
  for (const side of [-1, 1]) always.add(shapes.box(0.12, pane.height + 0.12, 0.05, 0.012), trim, { x: pane.x + side * (pane.width / 2 + 0.06), y: pane.y + 0.06, z: WALL_Z + 0.02 })
  always.add(shapes.box(pane.width + 0.24, 0.14, 0.06, 0.012), trim, { x: pane.x, y: wy1 + 0.07, z: WALL_Z + 0.025 })

  // Eave, gutter board and flat clay-gray roof tiles.
  const eave = 0.62
  // Lit by the pale patio and wall below it, which the sky light alone doesn't know about.
  const soffit = setting.plain('soffit', new THREE.Color(0.7, 0.68, 0.66), 0.9)
  soffit.emissive.setRGB(0.085, 0.074, 0.062)
  always.add(plainBox(shapes, wallRight - wallLeft + eave, 0.03, eave + 0.3), soffit, { x: (wallLeft + wallRight - eave) / 2, y: wallHeight - 0.015, z: WALL_Z + eave / 2 - 0.1 })
  always.add(shapes.box(wallRight - wallLeft + eave, 0.19, 0.035, 0.006), trim, { x: (wallLeft + wallRight - eave) / 2, y: wallHeight + 0.07, z: WALL_Z + eave })
  always.add(shapes.box(0.035, 0.19, 8, 0.006), trim, { x: wallLeft - eave, y: wallHeight + 0.07, z: WALL_Z + eave - 4 })
  const slope = Math.atan(5 / 12)
  const tile = shapes.box(0.325, 0.03, 0.43, 0.009)
  const roof = setting.plain('roof', new THREE.Color(0.24, 0.17, 0.125), 0.86)
  const columns = Math.ceil((wallRight - wallLeft + eave) / 0.33)
  for (let row = 0; row < 9; row++) {
    const along = row * 0.36
    // A hip on the left: each row starts a little further in.
    const start = wallLeft - eave + along * Math.cos(slope)
    for (let column = 0; column < columns; column++) {
      const x = wallLeft - eave + 0.165 + column * 0.33 + (row % 2) * 0.165
      if (x < start || x > wallRight) continue
      const light = between(0.78, 1.2)
      always.add(tile, roof, { x, y: wallHeight + 0.2 + along * Math.sin(slope), z: WALL_Z + eave - 0.12 - along * Math.cos(slope), pitch: slope + 0.05, tint: new THREE.Color(light, light * between(0.94, 1.02), light * between(0.88, 1)) })
    }
  }

  // ---- Something worth keeping private: a bench and two pots by the window ----
  const teak = materials.wood('cedar')
  const benchX = pane.x
  const benchZ = WALL_Z + 0.85
  always.add(plainBox(shapes, 4.3, 0.05, 1.7), setting.concrete(), { x: benchX, y: 0.02, z: WALL_Z + 0.87 })
  const pale = new THREE.Color(0.86, 0.9, 1)
  for (let i = 0; i < 5; i++) always.add(shapes.box(1.42, 0.085, 0.024, 0.004, true), teak, { x: benchX, y: 0.46, z: benchZ - 0.18 + i * 0.095, pitch: Math.PI / 2, tint: pale })
  for (let i = 0; i < 4; i++) always.add(shapes.box(1.42, 0.075, 0.022, 0.004, true), teak, { x: benchX, y: 0.6 + i * 0.1, z: benchZ - 0.245 - i * 0.018, pitch: -0.18, tint: pale })
  for (const side of [-1, 1]) {
    for (const z of [-0.23, 0.22]) always.add(shapes.box(z < 0 ? 0.92 : 0.62, 0.06, 0.06, 0.004, true), teak, { x: benchX + side * 0.7, y: z < 0 ? 0.5 : 0.35, z: benchZ + z, roll: Math.PI / 2, tint: pale })
    always.add(shapes.box(0.5, 0.05, 0.06, 0.004, true), teak, { x: benchX + side * 0.7, y: 0.66, z: benchZ, yaw: Math.PI / 2, tint: pale })
  }
  const pot = shapes.once('pot', () => {
    const profile = [[0.0, 0], [0.15, 0], [0.2, 0.34], [0.225, 0.35], [0.225, 0.4], [0.195, 0.4], [0.18, 0.36], [0, 0.36]].map(([x, y]) => new THREE.Vector2(x, y))
    return new THREE.LatheGeometry(profile, 28)
  })
  const clay = setting.plain('clay', new THREE.Color(0.42, 0.185, 0.095), 0.85)
  const pots = [benchX - 1.35, benchX + 1.35]
  for (const x of pots) always.add(pot, clay, { x, y: 0.045, z: benchZ - 0.15 })

  // ---- Path. Only there when the gate is. ----
  const path = new THREE.Group()
  const slabs = new Parts()
  for (let i = 0; i < 13; i++) {
    const z = -2.72 + i * 0.78
    slabs.add(shapes.box(1.02, 0.07, 0.64, 0.012), setting.concrete(), { x: GATE_CENTER + between(-0.012, 0.012), y: 0.006, z, yaw: between(-0.012, 0.012), tint: new THREE.Color().setScalar(between(0.9, 1.06)) })
  }
  slabs.build(path)
  group.add(path)

  // ---- Plants ----
  const { shrub, tuft, palm, broad } = createPlanter({ shapes, materials, small, random, soft, always })

  for (const x of pots) shrub(x, 0.64, benchZ - 0.15, [0.27, 0.31, 0.27], 420, { geometry: broad, scale: 0.74 })
  // Low planting against the house, leaving the window clear.
  for (const [x, size] of [[-4.6, 0.5], [-3.8, 0.42], [1.75, 0.44], [2.7, 0.54], [3.7, 0.46]]) shrub(x, size * 0.72, WALL_Z + 0.55, [size * 0.95, size * 0.85, size * 0.72], 1500 * size, { warm: random() * 0.5, geometry: broad, scale: 0.62 })
  // Hedges close off the neighbors and the street.
  for (const [x, z, long, across] of [[-9.6, -1, 0.7, 6.6], [-9.6, 9.4, 0.7, 4.8], [10, 5.2, 0.7, 8.8], [0, 14, 11, 0.7]]) shrub(x, 0.95, z, [long, 0.95, across], 7000, { boxy: true, scale: 1.6, geometry: broad })

  tuft(-4.15, 0.62, 0.72, 210)
  tuft(-3.62, 0.72, 0.52, 150)
  tuft(4.35, 0.66, 0.66, 190)
  tuft(-2.5, WALL_Z + 0.4, 0.8, 120)

  // Palms: one out of sight on the left throws its shade across the fence, the rest stand in the background.
  for (const [x, z, tall, spread] of [[-8.5, 4.7, 4.7, 0.95], [-17, -10.5, 5.2, 1.15], [-20.5, -14.5, 6.4, 1.2], [-14.2, -17, 6.2, 1.15], [15, -4, 6.2, 1.1], [-10, 27, 5.4, 1.2], [6.5, 33, 6.4, 1.3]]) palm(x, z, tall, spread)

  always.build(group)
  soft.build(group)

  // ---- Grass ----
  const blade = shapes.once('blade', () => bladeGeometry())
  const covered = new THREE.Group()
  function mow(target: THREE.Object3D, count: number, x0: number, x1: number, keep: (x: number, z: number) => boolean) {
    const blades = new Parts()
    let placed = 0
    for (let tries = 0; placed < count && tries < count * 4; tries++) {
      const x = between(x0, x1)
      // Most blades go where the eye is: along the fence and towards the viewer.
      const z = random() < 0.42 ? between(-0.55, 1.1) : between(-3.4, 5.2)
      if (!keep(x, z)) continue
      placed++
      const light = between(0.7, 1.45)
      const dry = random() < 0.07 ? 0.5 : random() * 0.12
      blades.add(blade, setting.blade(), {
        x, z, y: -0.004,
        yaw: random() * Math.PI * 2,
        pitch: between(-0.1, 0.62),
        scale: [between(1, 1.7) * (small ? 1.6 : 1), between(0.5, 1.05), 1],
        tint: new THREE.Color((0.15 + dry * 0.2) * light, (0.245 + dry * 0.08) * light, 0.055 * light),
      })
    }
    blades.build(target, { cast: false })
  }
  const onPath = (x: number) => Math.abs(x - GATE_CENTER) < PATH_HALF
  const onSlab = (x: number, z: number) => Math.abs(x - GATE_CENTER) < 0.53 && Math.abs(((z + 2.72 + 0.39 + 78) % 0.78) - 0.39) < 0.335
  const total = small ? 20000 : 90000
  mow(group, total, -6.6, 6.4, (x) => !onPath(x))
  mow(covered, total * 0.09, GATE_CENTER - PATH_HALF, GATE_CENTER + PATH_HALF, () => true)
  mow(path, total * 0.03, GATE_CENTER - PATH_HALF, GATE_CENTER + PATH_HALF, (x, z) => !onSlab(x, z))
  group.add(covered)

  return {
    group,
    setPath(visible) {
      path.visible = visible
      covered.visible = !visible
    },
    dispose() {
      clearParts(group)
      loose.forEach((geometry) => geometry.dispose())
    },
  }
}

// ---- Plant shapes. Real geometry, so there are no cut-out edges to shimmer. -----------------------

function shape(points: number[][], triangles: number[], normals?: number[][], colors?: number[][]) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap(([x, y]) => [x, y]), 2))
  if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors.flat(), 3))
  geometry.setIndex(triangles)
  if (normals) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals.flat(), 3))
  else geometry.computeVertexNormals()
  return geometry
}

function leafGeometry(width: number, length: number) {
  const w = width / 2
  return shape([[0, 0, 0], [-w, length * 0.45, 0.008], [0, length * 0.48, -0.004], [w, length * 0.45, 0.008], [0, length, -0.014]], [0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4])
}

export function bladeGeometry() {
  const up = [0, 1, 0]
  const w = 0.0034
  return shape([[-w, 0, 0], [w, 0, 0], [-w * 0.75, 0.036, 0.004], [w * 0.75, 0.036, 0.004], [0, 0.074, 0.016]], [0, 1, 2, 1, 3, 2, 2, 3, 4], [up, up, up, up, up], [[0.34, 0.36, 0.3], [0.34, 0.36, 0.3], [0.86, 0.88, 0.8], [0.86, 0.88, 0.8], [1.35, 1.3, 1.1]])
}

function reedGeometry() {
  const points: number[][] = []
  const triangles: number[] = []
  for (let i = 0; i <= 5; i++) {
    const t = i / 5
    const w = 0.0062 * (1 - t * 0.92)
    const [y, z] = [t * (1 - t * 0.16), t * t * 0.34]
    points.push([-w, y, z], [w, y, z])
    if (i < 5) triangles.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  return shape(points, triangles)
}

function frondGeometry(pairs: number) {
  const length = 2.15
  const pieces: THREE.BufferGeometry[] = []
  const along = (t: number) => new THREE.Vector3(0, length * (t - t * t * 0.16), -length * t * t * 0.42)
  for (let i = 1; i <= pairs; i++) {
    const t = 0.12 + (i / pairs) * 0.88
    const base = along(t)
    const reach = 0.52 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)) + 0.08
    for (const side of [-1, 1]) {
      const tip = base.clone().add(new THREE.Vector3(side * reach * 0.8, reach * 0.5, -reach * 0.42))
      const mid = base.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, 0, reach * 0.07))
      const wide = new THREE.Vector3(0, 0.017, 0.004)
      const corner = (v: THREE.Vector3) => [v.x, v.y, v.z]
      pieces.push(shape([corner(base), corner(mid.clone().add(wide)), corner(mid.clone().sub(wide)), corner(tip)], side > 0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]))
    }
  }
  const stem: number[][] = []
  const triangles: number[] = []
  for (let i = 0; i <= 8; i++) {
    const p = along(i / 8)
    const w = 0.02 * (1 - i / 9)
    stem.push([-w, p.y, p.z], [w, p.y, p.z])
    if (i < 8) triangles.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  pieces.push(shape(stem, triangles))
  const merged = mergeGeometries(pieces)
  pieces.forEach((piece) => piece.dispose())
  return merged
}

function trunkGeometry() {
  const profile: THREE.Vector2[] = []
  for (let i = 0; i <= 60; i++) {
    const t = i / 60
    profile.push(new THREE.Vector2(0.15 - 0.045 * t + 0.05 * Math.exp(-t * 22) + (i % 2) * 0.007, t))
  }
  return new THREE.LatheGeometry(profile, 14)
}
