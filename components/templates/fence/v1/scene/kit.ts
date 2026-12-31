import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** The same numbers every time, so the garden and the boards never reshuffle. */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Texture coordinates along a board: meters lengthways, 0 to 1 across. */
function grained(geometry: THREE.BufferGeometry, wide: number) {
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i), position.getY(i) / wide + 0.5)
  return geometry
}

export type Shapes = ReturnType<typeof createShapes>

/** Geometry is made once per size and shared by every board, post and picket of that size. */
export function createShapes() {
  const cache = new Map<string, THREE.BufferGeometry>()
  function once(key: string, make: () => THREE.BufferGeometry) {
    let found = cache.get(key)
    if (!found) cache.set(key, (found = make()))
    return found
  }
  const mm = (value: number) => Math.round(value * 1000)

  /** A box with softened edges and texture coordinates in meters. `grain` runs them along the board instead. */
  function box(width: number, height: number, depth: number, radius = 0.004, grain = false) {
    return once(`box ${mm(width)} ${mm(height)} ${mm(depth)} ${mm(radius)} ${grain}`, () => {
      const geometry = new RoundedBoxGeometry(width, height, depth, 1, Math.min(radius, width / 2.01, height / 2.01, depth / 2.01))
      const { position, normal, uv } = geometry.attributes
      for (let i = 0; i < position.count; i++) {
        const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
        const [nx, ny, nz] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))]
        if (grain) {
          if (nz >= nx && nz >= ny) uv.setXY(i, x, y / height + 0.5)
          else if (ny >= nx) uv.setXY(i, x, 0.5 + z / 0.14)
          else uv.setXY(i, z * 0.15, y / height + 0.5)
        } else if (nz >= nx && nz >= ny) uv.setXY(i, x, y)
        else if (ny >= nx) uv.setXY(i, x, z)
        else uv.setXY(i, z, y)
      }
      return geometry
    })
  }

  /** An upright board lying along x, with the corners at its far end cut off by `cut` meters. Half the width makes a point. */
  function clipped(length: number, wide: number, deep: number, cut: number) {
    return once(`clipped ${mm(length)} ${mm(wide)} ${mm(deep)} ${mm(cut)}`, () => {
      const soft = 0.0018
      const [l, w] = [length / 2 - soft, wide / 2 - soft]
      const outline = new THREE.Shape([[-l, -w], [l - cut, -w], [l, -w + cut], [l, w - cut], [l - cut, w], [-l, w]].map(([x, y]) => new THREE.Vector2(x, y)))
      const geometry = new THREE.ExtrudeGeometry(outline, { depth: deep - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelSegments: 1 }).translate(0, 0, -deep / 2 + soft)
      return grained(geometry, wide)
    })
  }

  /** A pressed board lying along x with fine lines along both faces. */
  function grooved(length: number, wide: number, deep: number) {
    return once(`grooved ${mm(length)} ${mm(wide)} ${mm(deep)}`, () => {
      const [w, d, cut] = [wide / 2, deep / 2, 0.003]
      const face: [number, number][] = [[-w, d - cut], [-w + cut, d]]
      for (const y of [-0.28, 0, 0.28].map((part) => part * wide)) face.push([y - 0.0026, d], [y - 0.0014, d - 0.0034], [y + 0.0014, d - 0.0034], [y + 0.0026, d])
      face.push([w - cut, d], [w, d - cut])
      const outline = new THREE.Shape([...face, ...face.map(([y, z]) => [-y, -z])].map(([y, z]) => new THREE.Vector2(y, z)))
      // The outline lies in x/y. Turned, the board runs along x and faces z.
      const geometry = new THREE.ExtrudeGeometry(outline, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2)
      geometry.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)))
      return grained(geometry, wide)
    })
  }

  /** Crossed laths cut to a frame. */
  function lattice(width: number, height: number, lath = 0.036, step = 0.105) {
    return once(`lattice ${mm(width)} ${mm(height)} ${mm(lath)} ${mm(step)}`, () => {
      const pieces: THREE.BufferGeometry[] = []
      const [w, h] = [width / 2, height / 2]
      for (const way of [1, -1]) for (let c = -w - h + step / 2; c < w + h; c += step) {
        // Each lath follows x = c + way·y, as far as the frame goes.
        const [low, high] = way > 0 ? [Math.max(-h, -w - c), Math.min(h, w - c)] : [Math.max(-h, c - w), Math.min(h, c + w)]
        if (high - low < 0.02) continue
        const middle = (low + high) / 2
        pieces.push(new THREE.BoxGeometry((high - low) * Math.SQRT2, lath, 0.006).rotateZ((way * Math.PI) / 4).translate(c + way * middle, middle, way * 0.0031))
      }
      const merged = mergeGeometries(pieces)
      pieces.forEach((piece) => piece.dispose())
      return merged
    })
  }

  return {
    once,
    box,
    clipped,
    grooved,
    lattice,
    dispose() {
      cache.forEach((geometry) => geometry.dispose())
      cache.clear()
    },
  }
}

export interface Placement {
  x?: number
  y?: number
  z?: number
  /** Turn around z, x and y in radians. */
  roll?: number
  pitch?: number
  yaw?: number
  scale?: number | [number, number, number]
  tint?: THREE.Color
}

const turn = new THREE.Euler()
const spin = new THREE.Quaternion()
const at = new THREE.Vector3()
const size = new THREE.Vector3()

/** Collects repeated parts and draws each kind in one go. */
export class Parts {
  private groups = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material; matrices: THREE.Matrix4[]; tints: (THREE.Color | null)[] }>()
  /** Where the next parts go: one straight run of fence, or a gate leaf. */
  frame = new THREE.Matrix4()

  add(geometry: THREE.BufferGeometry, material: THREE.Material, place: Placement) {
    const key = `${geometry.id}:${material.id}`
    let group = this.groups.get(key)
    if (!group) this.groups.set(key, (group = { geometry, material, matrices: [], tints: [] }))
    spin.setFromEuler(turn.set(place.pitch ?? 0, place.yaw ?? 0, place.roll ?? 0, 'YXZ'))
    at.set(place.x ?? 0, place.y ?? 0, place.z ?? 0)
    if (Array.isArray(place.scale)) size.set(...place.scale)
    else size.setScalar(place.scale ?? 1)
    group.matrices.push(new THREE.Matrix4().compose(at, spin, size).premultiply(this.frame))
    group.tints.push(place.tint ?? null)
  }

  build(parent: THREE.Object3D, options: { cast?: boolean; receive?: boolean } = {}) {
    const white = new THREE.Color(1, 1, 1)
    this.groups.forEach(({ geometry, material, matrices, tints }) => {
      const mesh = new THREE.InstancedMesh(geometry, material, matrices.length)
      const tinted = tints.some(Boolean)
      matrices.forEach((matrix, i) => {
        mesh.setMatrixAt(i, matrix)
        if (tinted) mesh.setColorAt(i, tints[i] ?? white)
      })
      // See-through sheets would throw a solid shadow.
      mesh.castShadow = (options.cast ?? true) && !material.transparent
      mesh.receiveShadow = options.receive ?? true
      mesh.computeBoundingSphere()
      parent.add(mesh)
    })
    this.groups.clear()
  }
}

/** Frees the per-instance buffers. Shared geometry and materials stay for the next build. */
export function clearParts(parent: THREE.Object3D) {
  parent.traverse((child) => {
    if (child instanceof THREE.InstancedMesh) child.dispose()
  })
  parent.clear()
}
