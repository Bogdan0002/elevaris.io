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
  bold: { heading: 'sign-heading font-extrabold tracking-[-0.03em] [font-stretch:120%]', radius: '0rem', mood: 'very wide heavy letters, square corners, sure of itself' },
  round: { heading: 'sign-heading font-extrabold tracking-[-0.02em]', radius: '1.25rem', mood: 'round and cheerful, like a neighbor' },
  classic: { heading: 'sign-heading font-normal tracking-[-0.015em]', radius: '0.375rem', mood: 'sturdy old-style serif, an established name' },
} as const
export const LAYOUTS = {
  split: 'words on a big color field, the photo beside it',
  poster: 'the photo fills the screen, a color panel holds the words',
  banner: 'huge letters across the page, the photo wide below them',
} as const
export type LayoutKey = keyof typeof LAYOUTS
export const LAYOUT_KEYS = Object.keys(LAYOUTS) as [LayoutKey, ...LayoutKey[]]
/** "splash" is the playful page (v2), see splash.ts. "heritage" is the editorial history page. Both stay out of LAYOUTS, because pages without a layout take one from that list by number. */
export const ALL_LAYOUT_KEYS = [...LAYOUT_KEYS, 'splash', 'heritage'] as [LayoutKey | 'splash' | 'heritage', ...Array<LayoutKey | 'splash' | 'heritage'>]
/** The business's own colors: the page, the big field and the second field. Buttons use look.brand. */
export interface Palette { paper: string; block: string; pop: string }
export type FontKey = keyof typeof FONTS
export const FONT_KEYS = Object.keys(FONTS) as [FontKey, ...FontKey[]]
export const fontsFor = (bright: boolean) => FONT_KEYS.filter((key) => (['fresh', 'soft', 'bold', 'round', 'classic'] as string[]).includes(key) === bright)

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

const mix = (a: string, b: string, part: number) => { const [x, y] = [toRgb(a), toRgb(b)]; return toHex(x.map((value, at) => value + (y[at] - value) * part)) }

/** How far apart two colors look, 0 to about 440. */
export const distance = (a: string, b: string) => { const [x, y] = [toRgb(a), toRgb(b)]; return Math.hypot(...x.map((value, at) => value - y[at])) }

/** Colors from a logo: the strongest one leads, the second one is the other field. */
export function lookFromLogo(colors: string[], dark = false): { brand: string; palette: Palette } | undefined {
  const [first, second] = colors
  if (!first) return undefined
  const own = paletteFrom(first, dark)
  return { brand: first, palette: second && distance(first, second) >= 90 ? { ...own, pop: second } : own }
}

/** Colors for a business that didn't pick any: everything grows out of its main color. */
export function paletteFrom(brand: string, dark = false): Palette {
  const [r, g, b] = toRgb(brand)
  // The second field is the opposite of the main color, light and soft.
  const middle = Math.max(r, g, b) + Math.min(r, g, b)
  return { paper: dark ? sink(mix('#0E1013', brand, 0.16), '#FFFFFF', 14) : mix('#FFFFFF', brand, 0.045), block: brand.toUpperCase(), pop: mix(toHex([middle - r, middle - g, middle - b]), '#FFFFFF', 0.62) }
}

/** The page for cleaners. Whatever three colors come in, the text and buttons on them stay readable. */
export function buildDayTheme(base: BaseKey, brand: string, font: FontKey, layout: LayoutKey | 'splash' | 'heritage', own?: Palette): Theme {
  const theme = buildTheme(base, brand, font)
  const { paper, ...fields } = own || paletteFrom(brand)
  const bright = Boolean(theme.light)
  const page = bright ? { bg: paper, surface: mix(paper, '#FFFFFF', 0.72), surface2: mix(paper, fields.block, 0.1) } : { bg: theme.bg, surface: theme.surface, surface2: theme.surface2 }
  // Near black with a trace of the big color in it.
  const ink = bright ? sink(mix(fields.block, '#0C0C0E', 0.72), paper, 12.5) : '#0C0D10'
  const reads = (field: string) => Math.max(contrast('#FFFFFF', field), contrast(ink, field))
  /** A middle tone carries neither white nor dark words, so it goes a little darker until white reads. */
  const settle = (color: string, target: number) => { let next = color.toUpperCase(); for (let step = 0; step < 30 && reads(next) < target; step += 1) next = mix(next, '#000000', 0.025); return next }
  const block = settle(fields.block, 5), pop = settle(fields.pop, 5)
  const button = settle(bright ? brighten(brand.toUpperCase(), paper, 2.6, -0.015) : theme.brand, 4.5)
  const words = (field: string) => (contrast('#FFFFFF', field) >= 4.5 || contrast('#FFFFFF', field) >= contrast(ink, field) ? '#FFFFFF' : ink)
  const on = (field: string) => {
    const text = contrast('#FFFFFF', field) >= 5 || contrast('#FFFFFF', field) >= contrast(ink, field) ? '#FFFFFF' : ink
    // The button has to stand out from the field: the other color if it does, otherwise the text color.
    const pick = [field === block ? pop : block, button].find((color) => contrast(color, field) >= 2.6) || text
    return { text, button: pick, onButton: words(pick) }
  }
  const [one, two] = [on(block), on(pop)]
  return {
    ...theme, ...page, brand: button,
    onBrand: words(button),
    mark: bright ? brighten(brand.toUpperCase(), page.surface2, 4.6, -0.015) : theme.mark,
    accent: bright ? mix(ink, paper, 0.3) : theme.accent,
    finish: undefined,
    light: bright ? { ink, deep: ink, mark: brighten(brand.toUpperCase(), ink, 5.2) } : undefined,
    day: { layout, ink: bright ? ink : '#FFFFFF', block, onBlock: one.text, blockButton: one.button, onBlockButton: one.onButton, pop, onPop: two.text, popButton: two.button, onPopButton: two.onButton },
  }
}

/** A vehicle page in its own three colors: a dark page with a real tone, a full color field, and a second color for what stands out. */
export function buildShopTheme(base: BaseKey, brand: string, font: FontKey, { paper, block, pop }: Palette): Theme {
  const theme = buildTheme(base, brand, font)
  const bg = sink(paper.toUpperCase(), '#FFFFFF', 13)
  // Cards are the page color with more light on it, not with gray in it.
  const lit = (part: number, more: number) => sink(toHex(toRgb(bg).map((value) => value * part + more)), '#FFFFFF', 9.5)
  const surface = lit(1.36, 5), surface2 = lit(1.7, 9)
  const ink = mix(bg, '#000000', 0.45)
  const words = (color: string) => (contrast('#FFFFFF', color) >= 4.5 || contrast('#FFFFFF', color) >= contrast(ink, color) ? '#FFFFFF' : ink)
  const settle = (color: string, target: number) => { let next = color.toUpperCase(); for (let step = 0; step < 30 && Math.max(contrast('#FFFFFF', next), contrast(ink, next)) < target; step += 1) next = mix(next, '#000000', 0.025); return next }
  const color = settle(block, 5), button = settle(lift(brand.toUpperCase(), surface, 2.1), 4.5)
  // Steel or cream can't carry the highlight next to white letters, so the main color does.
  const [r, g, b] = toRgb(pop)
  const quiet = Math.max(r, g, b) - Math.min(r, g, b) < 60
  const text = words(color)
  const onField = [bg, brand, pop].map((item) => settle(item, 4.5)).find((item) => contrast(item, color) >= 2.8) || text
  return {
    ...theme, bg, surface, surface2, brand: button, onBrand: words(button),
    accent: quiet ? pop.toUpperCase() : mix(pop, '#FFFFFF', 0.7),
    mark: brighten((quiet ? brand : pop).toUpperCase(), surface2, 4.6),
    field: { color, text, button: onField, onButton: words(onField) },
  }
}
