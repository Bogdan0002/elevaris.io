import { readFile } from 'node:fs/promises'
import { join, normalize, sep } from 'node:path'

/** One of this site's own pictures, for a document. Only JPEG and PNG from the public folder, and never a fetch. */
export async function publicPicture(src: string): Promise<Uint8Array | null> {
  if (!/^\/[^/\\]/.test(src)) return null
  const root = join(process.cwd(), 'public')
  let file: string
  try { file = normalize(join(root, decodeURIComponent(src.split(/[?#]/)[0]))) } catch { return null }
  if (!file.startsWith(root + sep) || !/\.(jpe?g|png)$/i.test(file)) return null
  return readFile(file).then((bytes) => new Uint8Array(bytes), () => null)
}
