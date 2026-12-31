import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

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

  return {
    once,
    box,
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
      mesh.castShadow = options.cast ?? true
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
