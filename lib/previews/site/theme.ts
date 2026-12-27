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
  linen: { bg: '#FAF6EF', surface: '#FFFFFF', surface2: '#F2EBDF', accent: '#6E6254', mood: 'warm white, like a sunny kitchen', ink: '#2A241D', deep: '#2A241D' },
  mist: { bg: '#F1F7FB', surface: '#FFFFFF', surface2: '#E3EEF5', accent: '#4F6675', mood: 'cool white, fresh air and clean glass', ink: '#122736', deep: '#10293B' },
  mint: { bg: '#F0F8F4', surface: '#FFFFFF', surface2: '#E0F0E8', accent: '#4D685C', mood: 'soft green white, plants and open windows', ink: '#14302A', deep: '#12332B' },
  blush: { bg: '#FCF4F2', surface: '#FFFFFF', surface2: '#F6E6E3', accent: '#75595C', mood: 'warm pink white, friendly and homey', ink: '#33212A', deep: '#37202B' },
  lilac: { bg: '#F7F4FC', surface: '#FFFFFF', surface2: '#ECE5F7', accent: '#625A78', mood: 'light violet white, calm', ink: '#261F3B', deep: '#291F45' },
} as const
export type BaseKey = keyof typeof BASES
export const BASE_KEYS = Object.keys(BASES) as [BaseKey, ...BaseKey[]]
/** Homes and offices get the light backgrounds, vehicle shops the dark ones. */
export const isLight = (base: BaseKey): boolean => 'ink' in BASES[base]
export const basesFor = (bright: boolean) => BASE_KEYS.filter((key) => isLight(key) === bright)

export const FONTS = {
  industrial: { heading: 'sign-heading font-extrabold uppercase', radius: '0.25rem', mood: 'tall shop-sign letters, all capitals' },
  sport: { heading: 'sign-heading font-extrabold uppercase italic', radius: '0.125rem', mood: 'fast slanted letters, for speed and shine' },
  heritage: { heading: 'sign-heading font-extrabold tracking-tight', radius: '0.5rem', mood: 'sturdy slab letters, for old family shops' },
  fresh: { heading: 'sign-heading font-extrabold tracking-[-0.035em]', radius: '1rem', mood: 'round, friendly and modern' },
  soft: { heading: 'sign-heading font-semibold tracking-[-0.02em]', radius: '0.75rem', mood: 'warm serif, homey and a little elegant' },
} as const
export type FontKey = keyof typeof FONTS
export const FONT_KEYS = Object.keys(FONTS) as [FontKey, ...FontKey[]]
export const fontsFor = (bright: boolean) => FONT_KEYS.filter((key) => (key === 'fresh' || key === 'soft') === bright)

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
function brighten(hex: string, against: string, target: number, step = 0.015): string {
  const [r, g, b] = toRgb(hex).map((value) => value / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), spread = max - min
  if (spread < 0.12) return step > 0 ? lift(hex, against, target) : sink(hex, against, target)
  const hue = (max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4) * 60
  const middle = (max + min) / 2
  const own = spread / (1 - Math.abs(2 * middle - 1))
  // Quiet colors stay quiet.
  const strength = Math.min(1, own < 0.5 ? own : Math.max(own, 0.85))
  let color = hex
  for (let level = middle; level < 0.95 && level > 0.05 && contrast(color, against) < target; level += step) {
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

/** The other way round, for light backgrounds. */
function sink(hex: string, against: string, target: number): string {
  let color = hex
  for (let step = 0; step < 40 && contrast(color, against) < target; step += 1) color = toHex(toRgb(color).map((value) => value * 0.93))
  return color
}

export function buildTheme(base: BaseKey, brand: string, font: FontKey): Theme {
  const { bg, surface, surface2, accent } = BASES[base]
  if ('ink' in BASES[base]) {
    const { ink, deep } = BASES[base] as { ink: string; deep: string }
    const button = brighten(brand.toUpperCase(), bg, 1.6, -0.015)
    return {
      bg, surface, surface2, accent,
      brand: button,
      onBrand: contrast('#FFFFFF', button) >= 3.9 || contrast('#FFFFFF', button) >= contrast(ink, button) ? '#FFFFFF' : ink,
      mark: brighten(brand.toUpperCase(), surface2, 4.6, -0.015),
      radius: FONTS[font].radius,
      heading: FONTS[font].heading,
      font,
      light: { ink, deep, mark: brighten(brand.toUpperCase(), deep, 5.2) },
    }
  }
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
