import type { Theme } from '../specialty/types'

// A shop only has to say which mood and which brand color. Everything readable is worked out from that.

export const BASES = {
  carbon: { bg: '#0B0D0E', surface: '#15191B', surface2: '#202426', accent: '#A5ADB1', mood: 'carbon black and brushed titanium' },
  ink: { bg: '#0B0C0F', surface: '#16181D', surface2: '#20232A', accent: '#D5D9E0', mood: 'near black, sharp and modern' },
  navy: { bg: '#0B1424', surface: '#14243A', surface2: '#1B2F4A', accent: '#B8C4D1', mood: 'deep blue, calm and dependable' },
  graphite: { bg: '#171816', surface: '#252623', surface2: '#2E2F2B', accent: '#F3EFE5', mood: 'warm gray, metal yard' },
  steel: { bg: '#10161B', surface: '#1B242B', surface2: '#26313A', accent: '#C9D4DC', mood: 'cool gray, clean workshop' },
  forest: { bg: '#0D1512', surface: '#17231D', surface2: '#203029', accent: '#D6E0D4', mood: 'dark green, country and outdoors' },
  oxblood: { bg: '#170C0D', surface: '#261517', surface2: '#331D20', accent: '#EBD8D3', mood: 'dark red brown, classic garage' },
  espresso: { bg: '#17110D', surface: '#251C16', surface2: '#32271F', accent: '#F0E3D0', mood: 'brown and cream, vintage' },
} as const
export type BaseKey = keyof typeof BASES
export const BASE_KEYS = Object.keys(BASES) as [BaseKey, ...BaseKey[]]

export const FONTS = {
  industrial: { heading: 'sign-heading font-extrabold uppercase', radius: '0.25rem', mood: 'tall shop-sign letters, all capitals' },
  sport: { heading: 'sign-heading font-extrabold uppercase italic', radius: '0.125rem', mood: 'fast slanted letters, for speed and shine' },
  heritage: { heading: 'sign-heading font-extrabold tracking-tight', radius: '0.5rem', mood: 'sturdy slab letters, for old family shops' },
} as const
export type FontKey = keyof typeof FONTS
export const FONT_KEYS = Object.keys(FONTS) as [FontKey, ...FontKey[]]

type Rgb = [number, number, number]
const toRgb = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb
const toHex = (rgb: number[]) => `#${rgb.map((value) => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, '0')).join('')}`.toUpperCase()

function light(hex: string): number {
  const [r, g, b] = toRgb(hex).map((value) => {
    const part = value / 255
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

/** Makes the color lighter until it reads on the given background. It keeps its strength, so a dark red turns bright red and not pink. */
function brighten(hex: string, against: string, target: number): string {
  const [r, g, b] = toRgb(hex).map((value) => value / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), spread = max - min
  if (spread < 0.12) return lift(hex, against, target)
  const hue = (max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4) * 60
  const middle = (max + min) / 2
  const own = spread / (1 - Math.abs(2 * middle - 1))
  // Quiet colors stay quiet.
  const strength = Math.min(1, own < 0.5 ? own : Math.max(own, 0.85))
  let color = hex
  for (let level = middle; level < 0.95 && contrast(color, against) < target; level += 0.015) {
    const reach = strength * Math.min(level, 1 - level)
    color = toHex([0, 8, 4].map((step) => { const at = (step + hue / 30) % 12; return 255 * (level - reach * Math.max(-1, Math.min(at - 3, 9 - at, 1))) }))
  }
  return color
}

/** Mixes toward white until the color reads on the given background. */
function lift(hex: string, against: string, target: number): string {
  let color = hex
  for (let step = 0; step < 30 && contrast(color, against) < target; step += 1) color = toHex(toRgb(color).map((value) => value + (255 - value) * 0.07))
  return color
}

export function buildTheme(base: BaseKey, brand: string, font: FontKey): Theme {
  const { bg, surface, surface2, accent } = BASES[base]
  // A very dark brand color would disappear as a button, so it is lifted just enough to stand out.
  const button = lift(brand.toUpperCase(), surface, 2.1)
  const onBrand = contrast('#FFFFFF', button) >= 3.9 || contrast('#FFFFFF', button) >= contrast(bg, button) ? '#FFFFFF' : bg
  return {
    bg, surface, surface2, accent, onBrand,
    brand: button,
    mark: brighten(brand.toUpperCase(), surface, 4.6),
    radius: FONTS[font].radius,
    heading: FONTS[font].heading,
    finish: 'brushed',
    font,
  }
}
