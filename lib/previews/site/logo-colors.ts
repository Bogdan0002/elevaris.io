/** The strong colors of a logo, most used first. Runs in the browser. Black, white and gray don't count. */
export async function logoColors(source: string): Promise<string[]> {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.src = source
  await image.decode()
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 220 / Math.max(image.naturalWidth, image.naturalHeight))
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const draw = canvas.getContext('2d', { willReadFrequently: true })
  if (!draw) return []
  draw.drawImage(image, 0, 0, canvas.width, canvas.height)
  return strongColors(draw.getImageData(0, 0, canvas.width, canvas.height).data)
}

export function strongColors(pixels: ArrayLike<number>): string[] {
  // 24 groups around the color wheel. Within a group the strongest pixels decide the exact color.
  const groups = Array.from({ length: 24 }, () => ({ weight: 0, r: 0, g: 0, b: 0 }))
  let solid = 0
  for (let at = 0; at < pixels.length; at += 4) {
    if (pixels[at + 3] < 200) continue
    solid++
    const [r, g, b] = [pixels[at], pixels[at + 1], pixels[at + 2]]
    const max = Math.max(r, g, b), spread = max - Math.min(r, g, b)
    if (spread < 45 || max < 50) continue
    const hue = (max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4) * 60
    const group = groups[Math.floor(hue / 15) % 24]
    const weight = (spread / 255) ** 2
    group.weight += weight; group.r += r * weight; group.g += g * weight; group.b += b * weight
  }
  const hex = (value: number) => Math.round(value).toString(16).padStart(2, '0')
  const found: Array<{ at: number; weight: number; color: string }> = []
  for (const { group, at } of groups.map((group, at) => ({ group, at })).sort((a, b) => b.group.weight - a.group.weight)) {
    if (group.weight < Math.max(4, solid * 0.004)) break
    // Shades next to one we already have are the same color with a soft edge.
    if (found.some((item) => Math.min(Math.abs(item.at - at), 24 - Math.abs(item.at - at)) < 2)) continue
    found.push({ at, weight: group.weight, color: `#${hex(group.r / group.weight)}${hex(group.g / group.weight)}${hex(group.b / group.weight)}`.toUpperCase() })
  }
  return found.slice(0, 3).map((item) => item.color)
}
