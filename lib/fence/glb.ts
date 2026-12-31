/**
 * Writes a GLB file with nothing but the core of glTF 2.0: meshes, colors, textures. No extension of any kind, because
 * Google's 3D map reads none. Knows neither a map provider nor three.js, so any viewer can take the result.
 */

export interface GlbImage { bytes: Uint8Array; type: 'image/png' | 'image/jpeg' }
export interface GlbMaterial {
  name: string
  /** Linear, not sRGB. */
  color: [number, number, number, number]
  metallic: number
  roughness: number
  /** Light of its own, as a share of its color. Lifts upright faces where the viewer only lights from above. */
  glow?: number
  map?: GlbImage
  normalMap?: GlbImage
  /** Everything below this opacity is a hole. */
  cutout?: number
  doubleSided?: boolean
}
/** In meters, y up. Triangles run counterclockwise. */
export interface GlbPart { positions: Float32Array; normals: Float32Array; uvs?: Float32Array; colors?: Float32Array; indices: Uint32Array; material: GlbMaterial }

const FLOAT = 5126, UINT = 5125, VERTICES = 34962, INDICES = 34963

export function writeGlb(parts: readonly GlbPart[]): Uint8Array {
  const chunks: Uint8Array[] = []
  const bufferViews: object[] = [], accessors: object[] = [], images: object[] = [], textures: object[] = [], materials: object[] = [], primitives: object[] = []
  let length = 0
  function view(data: Float32Array | Uint32Array | Uint8Array, target?: number) {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    const padded = new Uint8Array(Math.ceil(bytes.length / 4) * 4)
    padded.set(bytes)
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...(target ? { target } : {}) })
    chunks.push(padded)
    length += padded.length
    return bufferViews.length - 1
  }
  function accessor(data: Float32Array | Uint32Array, size: 1 | 2 | 3, bounds = false) {
    const least = Array(size).fill(Infinity), most = Array(size).fill(-Infinity)
    if (bounds) for (let i = 0; i < data.length; i++) { least[i % size] = Math.min(least[i % size], data[i]); most[i % size] = Math.max(most[i % size], data[i]) }
    accessors.push({
      bufferView: view(data, data instanceof Uint32Array ? INDICES : VERTICES), componentType: data instanceof Uint32Array ? UINT : FLOAT, count: data.length / size,
      type: size === 1 ? 'SCALAR' : `VEC${size}`, ...(bounds ? { min: least, max: most } : {}),
    })
    return accessors.length - 1
  }
  const seen = new Map<GlbImage, number>()
  function texture(image: GlbImage) {
    let index = seen.get(image)
    if (index === undefined) {
      images.push({ bufferView: view(image.bytes), mimeType: image.type })
      textures.push({ source: images.length - 1, sampler: 0 })
      seen.set(image, (index = textures.length - 1))
    }
    return { index }
  }
  const known = new Map<GlbMaterial, number>()
  function materialOf(material: GlbMaterial) {
    let index = known.get(material)
    if (index === undefined) {
      materials.push({
        name: material.name,
        pbrMetallicRoughness: { baseColorFactor: material.color, metallicFactor: material.metallic, roughnessFactor: material.roughness, ...(material.map ? { baseColorTexture: texture(material.map) } : {}) },
        ...(material.normalMap ? { normalTexture: texture(material.normalMap) } : {}),
        ...(material.glow ? { emissiveFactor: material.color.slice(0, 3).map((value) => Math.min(1, value * material.glow!)), ...(material.map ? { emissiveTexture: texture(material.map) } : {}) } : {}),
        ...(material.cutout !== undefined ? { alphaMode: 'MASK', alphaCutoff: material.cutout } : {}),
        ...(material.doubleSided ? { doubleSided: true } : {}),
      })
      known.set(material, (index = materials.length - 1))
    }
    return index
  }
  for (const part of parts) {
    if (!part.indices.length) continue
    primitives.push({
      attributes: {
        POSITION: accessor(part.positions, 3, true), NORMAL: accessor(part.normals, 3),
        ...(part.uvs ? { TEXCOORD_0: accessor(part.uvs, 2) } : {}), ...(part.colors ? { COLOR_0: accessor(part.colors, 3) } : {}),
      },
      indices: accessor(part.indices, 1), material: materialOf(part.material),
    })
  }
  const json = {
    asset: { version: '2.0', generator: 'fence designer' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives }], materials, accessors, bufferViews, buffers: [{ byteLength: length }],
    ...(images.length ? { images, textures, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }] } : {}),
  }
  const text = new TextEncoder().encode(JSON.stringify(json))
  const head = Math.ceil(text.length / 4) * 4
  const file = new Uint8Array(12 + 8 + head + 8 + length)
  const words = new DataView(file.buffer)
  words.setUint32(0, 0x46546c67, true); words.setUint32(4, 2, true); words.setUint32(8, file.length, true)
  words.setUint32(12, head, true); words.setUint32(16, 0x4e4f534a, true)
  file.fill(0x20, 20, 20 + head); file.set(text, 20)
  words.setUint32(20 + head, length, true); words.setUint32(24 + head, 0x004e4942, true)
  let at = 28 + head
  for (const chunk of chunks) { file.set(chunk, at); at += chunk.length }
  return file
}