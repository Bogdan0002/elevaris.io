import { contrast } from '@/lib/previews/site/theme'

const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
const mix = (from: string, to: string, share: number) => { const [a, b] = [channels(from), channels(to)]; return `#${a.map((value, index) => Math.round(value + (b[index] - value) * share).toString(16).padStart(2, '0')).join('')}` }

/** Moves a color toward black or white until it reads on the background. */
function until(color: string, toward: string, against: string, target: number): string {
  let now = color
  for (let step = 0; step < 20 && contrast(now, against) < target; step += 1) now = mix(now, toward, 0.08)
  return now
}

export interface Look { brand: string; onBrand: string; accent: string; soft: string; line: string; glow: string; deep: string }

/** Everything the chat needs, grown out of one color. Text stays readable whatever the shop picked. */
export function lookOf(color: string): Look {
  const brand = /^#[0-9a-f]{6}$/i.test(color) ? color : '#2563eb'
  const onBrand = contrast(brand, '#ffffff') >= 4.5 || contrast(brand, '#ffffff') >= contrast(brand, '#10151c') ? '#ffffff' : '#10151c'
  const solid = onBrand === '#ffffff' ? until(brand, '#000000', '#ffffff', 4.5) : until(brand, '#ffffff', '#10151c', 4.5)
  return { brand: solid, onBrand, accent: until(brand, '#000000', '#ffffff', 4.6), soft: mix('#ffffff', brand, 0.1), line: mix('#ffffff', brand, 0.3), glow: until(brand, '#ffffff', '#10151c', 5), deep: mix(solid, onBrand === '#ffffff' ? '#000000' : '#ffffff', 0.3) }
}
