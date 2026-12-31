import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Parts, type Shapes } from './kit'
import type { Materials } from './materials'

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
      uniforms: { dusk: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        uniform float dusk;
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
          vec3 late=mix(vec3(.62,.33,.2),vec3(.07,.11,.23),pow(clamp(dir.y,0.,1.),.42));
          c=mix(c,late*(.75+.35*dot(c,vec3(.33)))*step(-.02,dir.y),dusk);
          gl_FragColor=vec4(c,1.);
        }`,
    }),
  )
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
    const core = options.crown ? setting.plain('crown', new THREE.Color(0.05, 0.088, 0.022), 1) : setting.plain('core', new THREE.Color(0.026, 0.056, 0.014), 1)
    // Reaches almost to the ends of long hedges, so the leaves there have something behind them.
    const inner = (r: number) => Math.max(r * 1.45, r * 2 - 0.5)
    if (options.boxy) always.add(plainBox(shapes, inner(radius[0]), radius[1] * 1.55, inner(radius[2])), core, { x, y: y * 0.96, z })
    else if (options.crown) always.add(shapes.once('lumps', lumpGeometry), core, { x, y, z, yaw: random() * 6, scale: radius.map((r) => r * 0.7) as [number, number, number] })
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

  const timber = setting.plain('timber', new THREE.Color(0.17, 0.135, 0.1), 0.95)
  /** A broad crown on a trunk that forks. `radius` is the crown's, in meters. */
  function tree(x: number, z: number, radius: number, count: number, warm = 0.35) {
    const fork = radius * 0.62
    always.add(shapes.once('tree-trunk', () => new THREE.CylinderGeometry(0.62, 1, 1, 12).translate(0, 0.5, 0)), timber, { x, z, scale: [radius * 0.075, fork, radius * 0.075] })
    for (let i = 0; i < 9; i++) {
      const turn = i * 2.4 + between(-0.3, 0.3)
      const out = i ? radius * between(0.34, 0.58) : 0
      const y = radius * (i ? between(0.98, 1.34) : 1.42)
      const size = radius * (i ? between(0.42, 0.56) : 0.62)
      const tip = new THREE.Vector3(x + Math.sin(turn) * out, y, z + Math.cos(turn) * out)
      const limb = tip.clone().sub(new THREE.Vector3(x, fork * 0.96, z))
      always.add(shapes.once('limb', () => new THREE.CylinderGeometry(0.45, 1, 1, 8).translate(0, 0.5, 0)), timber, { x, y: fork * 0.96, z, yaw: Math.atan2(limb.x, limb.z), pitch: Math.acos(limb.y / limb.length()), scale: [radius * 0.034, limb.length(), radius * 0.034] })
      shrub(tip.x, y, tip.z, [size, size * 0.76, size], count, { warm: warm + random() * 0.45, geometry: broad, crown: true, scale: count > 1500 ? 1.45 : count > 800 ? 2.1 : count > 300 ? 2.6 : 5.2 })
    }
  }

  const petal = shapes.once('petal', () => leafGeometry(0.03, 0.034))
  /** Small blossoms over a low plant. */
  function blossoms(x: number, y: number, z: number, radius: number, count: number, color: THREE.Color) {
    for (let i = 0; i < count * dense; i++) {
      const [turn, out] = [random() * Math.PI * 2, Math.sqrt(random()) * radius]
      const at = { x: x + Math.sin(turn) * out, y: y + (1 - out / radius) * 0.1 + between(0, 0.07), z: z + Math.cos(turn) * out }
      const light = between(0.8, 1.15)
      for (let p = 0; p < 4; p++) soft.add(petal, setting.leaf(), { ...at, yaw: turn + (p * Math.PI) / 2, pitch: 1.15, tint: color.clone().multiplyScalar(light) })
    }
  }

  return { shrub, tuft, palm, tree, blossoms, broad, dense, between, green }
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

/** A rough ball that reads as foliage behind the leaves. */
function lumpGeometry() {
  const geometry = new THREE.IcosahedronGeometry(1, 4)
  const { position } = geometry.attributes
  const at = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i)
    const [a, b, c] = [Math.sin(at.x * 9.1 + at.y * 4.7), Math.sin(at.y * 10.3 + at.z * 5.9), Math.sin(at.z * 8.7 + at.x * 6.1)]
    const fine = Math.sin(at.x * 31 + 1) * Math.sin(at.y * 29 + 2) * Math.sin(at.z * 33)
    at.multiplyScalar(1 + 0.1 * a * b + 0.08 * c + 0.16 * fine)
    position.setXYZ(i, at.x, at.y, at.z)
  }
  geometry.computeVertexNormals()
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
