import * as THREE from 'three'
import { STYLES } from '@/lib/fence/catalog'
import type { FenceDesign } from '@/lib/fence/design'
import { writeGlb, type GlbImage, type GlbMaterial, type GlbPart } from '@/lib/fence/glb'
import { layoutRoute } from '@/lib/fence/layout'
import type { ModelPlace } from '@/lib/fence/map/types'
import type { RouteReading, XY } from '@/lib/fence/route'
import { FT, fenceKit, type Joint } from './fence'
import { createShapes, type Shapes } from './kit'
import { createMaterials, plankUv } from './materials'

/** How far posts reach below the ground. A map's ground is never exact, and a floating post gives everything away. */
const BURIED = 0.35
/** The map's light comes from straight above, which leaves every upright face half dark. */
const GLOW = 0.45
const NONE: Joint = { face: 0, cap: 0, strip: null }

export interface FenceModels {
  /** One GLB file per kind of piece. */
  files: Map<string, Uint8Array>
  places: ModelPlace[]
}

/**
 * The same boards, posts and gates as in our own 3D view, cut into pieces another 3D viewer can place one by one. Each
 * panel and post gets a spot of its own, so the viewer can stand it on its own ground and nobody has to read that ground.
 */
export function createFenceModels({ light = false }: { /** Smaller pictures, for phones. */ light?: boolean } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false, depth: false })
  const materials = createMaterials(renderer, true)
  const kinds = new Map<THREE.Material, Promise<GlbMaterial>>()
  const files = new Map<string, Uint8Array>()

  /** A texture that was drawn on the graphics card, as a small picture file. */
  async function picture(map: THREE.Texture, width: number, height: number, veil: boolean): Promise<GlbImage> {
    const target = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false })
    const material = new THREE.ShaderMaterial({
      uniforms: { map: { value: map } }, depthTest: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; void main(){ vec4 c=texture2D(map,vUv); ${veil ? 'gl_FragColor=vec4(1.,1.,1.,c.a);' : 'gl_FragColor=vec4(mix(c.rgb*12.92,1.055*pow(c.rgb,vec3(1./2.4))-.055,step(.0031308,c.rgb)),1.);'} }`,
    })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
    quad.frustumCulled = false
    renderer.setRenderTarget(target)
    renderer.render(quad, new THREE.Camera())
    const pixels = new Uint8Array(width * height * 4)
    renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels)
    renderer.setRenderTarget(null)
    target.dispose(); material.dispose(); quad.geometry.dispose()
    const canvas = Object.assign(document.createElement('canvas'), { width, height })
    // The first row is the bottom of the texture, which is where glTF starts counting too.
    canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), width, height), 0, 0)
    const type = veil ? 'image/png' as const : 'image/jpeg' as const
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82))
    return { bytes: new Uint8Array(await blob!.arrayBuffer()), type }
  }

  /** One board across: even, with a soft dark line where it meets the next. As a picture it fades with distance, as an edge it would flicker. */
  let seam: Promise<GlbImage> | null = null
  const seams = () => (seam ??= (async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 8 })
    const ink = canvas.getContext('2d')!
    ink.fillStyle = '#fff'
    ink.fillRect(0, 0, 128, 8)
    for (const [x, shade] of [[0, 108], [1, 150], [2, 206], [3, 240]]) { ink.fillStyle = `rgb(${shade},${shade},${shade})`; ink.fillRect(x, 0, 1, 8); ink.fillRect(127 - x, 0, 1, 8) }
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
    return { bytes: new Uint8Array(await blob!.arrayBuffer()), type: 'image/png' as const }
  })())

  function kindOf(material: THREE.Material): Promise<GlbMaterial> {
    let found = kinds.get(material)
    if (!found) kinds.set(material, (found = (async () => {
      const from = material as THREE.MeshStandardMaterial
      const { r, g, b } = from.color
      const veil = from.transparent && from.bumpMap
      const seamed = !from.map && !veil && from === materials.fence('vinyl-privacy', 'white') || from === materials.fence('vinyl-privacy', 'sand') || from === materials.fence('vinyl-privacy', 'gray')
      return {
        name: from.type, color: [r, g, b, 1] as GlbMaterial['color'],
        // Without a sky to mirror, metal turns black.
        metallic: Math.min(0.15, from.metalness), roughness: Math.max(0.5, from.roughness), glow: GLOW,
        ...(veil ? { map: await picture(from.bumpMap!, 256, 256, true), cutout: 0.35, doubleSided: true } : seamed ? { map: await seams() } : from.map ? { map: await picture(from.map, 1024, light ? 512 : 1024, false) } : {}),
      }
    })()))
    return found
  }

  /** Every board of a drawn piece in one mesh per material, with its place, its tint and its own strip of wood. */
  async function flatten(group: THREE.Object3D): Promise<Uint8Array> {
    group.updateMatrixWorld(true)
    const heaps = new Map<THREE.Material, { positions: number[]; normals: number[]; uvs: number[]; colors: number[]; indices: number[] }>()
    const [matrix, normal, point, tint] = [new THREE.Matrix4(), new THREE.Matrix3(), new THREE.Vector3(), new THREE.Color()]
    group.traverse((child) => {
      if (!(child instanceof THREE.InstancedMesh)) return
      const material = child.material as THREE.MeshStandardMaterial
      let heap = heaps.get(material)
      if (!heap) heaps.set(material, (heap = { positions: [], normals: [], uvs: [], colors: [], indices: [] }))
      const { position, normal: normals, uv } = child.geometry.attributes
      const index = child.geometry.index
      for (let n = 0; n < child.count; n++) {
        child.getMatrixAt(n, matrix)
        matrix.premultiply(child.matrixWorld)
        normal.getNormalMatrix(matrix)
        if (child.instanceColor) child.getColorAt(n, tint)
        else tint.setRGB(1, 1, 1)
        const start = heap.positions.length / 3
        const seed = [matrix.elements[12], matrix.elements[13], matrix.elements[14]] as const
        for (let i = 0; i < position.count; i++) {
          point.fromBufferAttribute(position, i).applyMatrix4(matrix)
          heap.positions.push(point.x, point.y, point.z)
          point.fromBufferAttribute(normals, i).applyMatrix3(normal).normalize()
          heap.normals.push(point.x, point.y, point.z)
          heap.uvs.push(...(material.map && !material.transparent ? plankUv(seed, uv.getX(i), uv.getY(i)) : [uv.getX(i), uv.getY(i)]))
          // Nothing in there throws a shadow, so the foot of the fence is darkened by hand.
          // And what faces up gets all of the light, which turned every edge of a board into a bright line.
          const shade = (0.72 + 0.28 * Math.min(1, Math.max(0, heap.positions[heap.positions.length - 2] / 0.45))) * (point.y > 0.7 ? 0.55 : 1)
          heap.colors.push(tint.r * shade, tint.g * shade, tint.b * shade)
        }
        const mirrored = matrix.determinant() < 0
        const count = index ? index.count : position.count
        const corner = (i: number) => start + (index ? index.getX(i) : i)
        for (let i = 0; i < count; i += 3) heap.indices.push(corner(i), corner(i + (mirrored ? 2 : 1)), corner(i + (mirrored ? 1 : 2)))
      }
    })
    const parts: GlbPart[] = []
    for (const [material, heap] of Array.from(heaps)) parts.push({
      positions: new Float32Array(heap.positions), normals: new Float32Array(heap.normals), uvs: new Float32Array(heap.uvs), colors: new Float32Array(heap.colors), indices: new Uint32Array(heap.indices),
      material: await kindOf(material),
    })
    return writeGlb(parts)
  }

  /** `open` shows the gates open, from 0 to 1. */
  async function build(design: FenceDesign, route: RouteReading, open = 0): Promise<FenceModels> {
    const shapes = plainShapes()
    const kit = fenceKit(design, shapes, materials)
    const { parts, style } = kit
    const { corner } = style
    const layout = layoutRoute(route, style.post, STYLES[design.style].bayFt * FT)
    const look = Object.values(design).join('-') + (light ? '-s' : '')
    // Real boards differ, so wood gets a few different panels. Vinyl and metal come out of a machine.
    const variants = ['wood', 'composite'].includes(STYLES[design.style].family) ? 3 : 1
    const places: ModelPlace[] = []
    const used = new Map<string, Uint8Array>()
    async function put(name: string, x: number, z: number, yaw: number, draw: () => THREE.Object3D | void) {
      const key = `${look} ${name}`
      let file = files.get(key)
      if (!file) {
        const group = new THREE.Group()
        const more = draw()
        if (more) group.add(more)
        parts.build(group)
        file = await flatten(group)
        group.traverse((child) => { if (child instanceof THREE.InstancedMesh) child.dispose() })
        files.set(key, file)
      }
      used.set(key, file)
      const at: XY = { eastFt: x / FT, northFt: -z / FT }
      places.push({ key, at, turn: THREE.MathUtils.radToDeg(yaw) })
    }
    const mm = (...values: (number | null)[]) => values.map((value) => (value === null ? '-' : Math.round(value * 1000))).join(',')
    const frame = (x: number, y = 0) => { parts.frame = new THREE.Matrix4().makeTranslation(x, y, 0) }
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-6
    let count = 0

    for (const run of layout.runs) {
      const on = (s: number) => [run.x + Math.cos(run.yaw) * s, run.z - Math.sin(run.yaw) * s] as const
      const [before, after] = [layout.corners[run.startCorner], layout.corners[run.endCorner]]
      const start = !corner ? NONE : before.loose ? corner.loose : corner.joint(before.turn, run.startMiter, false)
      const end = !corner ? NONE : after.loose ? corner.loose : corner.joint(after.turn, run.endMiter, true)
      const atGate = (s: number) => (run.gates.some((gate) => near(s, gate.from) || near(s, gate.to)) ? style.post / 2 : 0)
      for (const bay of run.bays) {
        const [first, last] = [bay.from < 1e-6, bay.to > run.length - 1e-6]
        const ends = { from: first ? start.face : atGate(bay.from), to: last ? end.face : atGate(bay.to), capFrom: first ? start.cap : 0, capTo: last ? end.cap : 0 }
        const strips = corner?.drawStrip ? [first ? start.strip : null, last ? end.strip : null] : [null, null]
        const middle = (bay.from + bay.to) / 2
        const half = (bay.to - bay.from) / 2
        await put(`bay ${mm(half, ends.from, ends.to, ends.capFrom, ends.capTo, ...strips)} ${count++ % variants}`, ...on(middle), run.yaw, () => {
          frame(0)
          style.drawBay(-half, half, ends)
          if (strips[0] !== null) corner!.drawStrip!(-half - strips[0])
          if (strips[1] !== null) corner!.drawStrip!(half + strips[1])
        })
      }
      for (const opening of run.gates) {
        const middle = (opening.from + opening.to) / 2
        const half = (opening.to - opening.from) / 2
        const { gate } = opening
        await put(`gate ${mm(half, open)} ${[gate.kind, opening.hinge, gate.opens, opening.slide, gate.powered].join()}`, ...on(middle), run.yaw, () => {
          frame(0)
          const built = kit.drawGate({ ...opening, from: -half, to: half })
          built.set(open)
          return built.group
        })
      }
      for (const { s, gateSide } of run.posts) await put(`post ${gateSide ?? 0}`, ...on(s), run.yaw, () => { frame(0, -BURIED); style.drawPost(0, gateSide, BURIED) })
    }
    for (const post of layout.corners) await put('corner', post.x, post.z, post.yaw, () => { frame(0, -BURIED); if (corner) corner.drawPost(BURIED); else style.drawPost(0, undefined, BURIED) })
    shapes.dispose()
    return { files: used, places }
  }

  // One after the other: a color tapped while the last one is still being drawn has to wait its turn.
  let queue: Promise<unknown> = Promise.resolve()
  return {
    build(...asked: Parameters<typeof build>): Promise<FenceModels> {
      const next = queue.then(() => build(...asked))
      queue = next.catch(() => undefined)
      return next
    },
    dispose() {
      materials.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
export type FenceModelMaker = ReturnType<typeof createFenceModels>

/**
 * Boards without softened edges: 12 triangles instead of 108, and nothing thinner than a pixel that could flicker. An
 * upright vinyl board shows the seam picture once across. Everything else reads the plain middle of it.
 */
function plainShapes(): Shapes {
  const shapes = createShapes()
  return {
    ...shapes,
    box(width, height, depth, _radius, grain = false) {
      return shapes.once(`plain ${[width, height, depth].map((value) => Math.round(value * 1000)).join(' ')} ${grain}`, () => {
        const geometry = new THREE.BoxGeometry(width, height, depth)
        const { position, normal, uv } = geometry.attributes
        for (let i = 0; i < position.count; i++) {
          const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
          const [side, top] = [Math.abs(normal.getZ(i)) < 0.5, Math.abs(normal.getY(i)) > 0.5]
          if (!grain) uv.setXY(i, !side && width < 0.2 && height > 0.4 && depth < 0.03 ? x / width + 0.5 : 0.5, 0.5)
          else if (!side) uv.setXY(i, x, y / height + 0.5)
          else if (top) uv.setXY(i, x, 0.5 + z / 0.14)
          else uv.setXY(i, z * 0.15, y / height + 0.5)
        }
        return geometry
      })
    },
  }
}