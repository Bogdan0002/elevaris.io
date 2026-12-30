import { distance, paletteFrom, type Palette } from './theme'
import type { HeroPhoto, TradeKey } from './trades'

// The playful page for cleaners (look.layout "splash"), v2 next to the classic one. Everything that is only
// for it lives here: five color sets that work, their photos, and what happens with a logo's own colors.

export interface SplashLook { name: string; mood: string; brand: string; palette: Palette; hero: number }
/** `hero` was shot against a wall in the color of `block`, so on that color the photo has no edge. */
export const SPLASH_LOOKS = {
  pool: { name: 'Pool', mood: 'turquoise, sunshine yellow and coral. Beach towns, summer, jokes', brand: '#FF6B5E', palette: { paper: '#FFFBF1', block: '#4FCBD3', pop: '#FFD02E' }, hero: 281 },
  lemon: { name: 'Lemon', mood: 'sunflower yellow, pink and cobalt. Loud, wide awake, a little cheeky', brand: '#2456D6', palette: { paper: '#FFFCF2', block: '#FDCD27', pop: '#FF8DB4' }, hero: 289 },
  bubblegum: { name: 'Bubblegum', mood: 'pink, tomato red and yellow. Sweet with an attitude', brand: '#D42A34', palette: { paper: '#FFF9F6', block: '#FEA6AB', pop: '#FFD84A' }, hero: 290 },
  lilac: { name: 'Lilac', mood: 'lilac, lemon and orange. Friendly, soft, a bit dreamy', brand: '#F2762B', palette: { paper: '#FCFAFF', block: '#BDA8D8', pop: '#FFDC45' }, hero: 291 },
  apple: { name: 'Apple', mood: 'apple green, pink and orange. Fresh, outdoors, spring', brand: '#F2701D', palette: { paper: '#FCFDF6', block: '#9BD26E', pop: '#FFA9CB' }, hero: 292 },
} as const satisfies Record<string, SplashLook>
export type SplashKey = keyof typeof SPLASH_LOOKS
export const SPLASH_KEYS = Object.keys(SPLASH_LOOKS) as [SplashKey, ...SplashKey[]]

export const SPLASH_HEROES: Array<HeroPhoto & { wall: string }> = [
  { id: 281, label: 'Maid from the neck down, yellow gloves, bucket of foam and a spray bottle, turquoise wall', fx: 0.5, fy: 0.42, wall: '#4FCBD3' },
  { id: 289, label: 'Pink gloves, a foaming sponge and a blue spray bottle, yellow wall', fx: 0.62, fy: 0.4, wall: '#FDCD27' },
  { id: 290, label: 'Stack of folded towels and a yellow feather duster, pink wall', fx: 0.62, fy: 0.45, wall: '#FEA6AB' },
  { id: 291, label: 'Mop over the shoulder and a mint bucket of foam, lilac wall', fx: 0.62, fy: 0.45, wall: '#BDA8D8' },
  { id: 292, label: 'Tub full of colorful bottles, brushes and cloths, green wall', fx: 0.68, fy: 0.55, wall: '#9BD26E' },
]
/** Not in the photo lists of the trades: those decide which photos the classic pages show. */
export const SPLASH_PHOTOS: HeroPhoto[] = [
  ...SPLASH_HEROES,
  { id: 282, label: 'Turquoise kitchen in the sun' },
  { id: 283, label: 'Turquoise shower, yellow towels' },
  { id: 284, label: 'White bed with coral pillows' },
  { id: 285, label: 'Dog on its back on a colorful rug' },
  { id: 286, label: 'Yellow mop on white tile by the pool' },
  { id: 287, label: 'Feather duster and a coral sofa' },
  { id: 288, label: 'Woman from behind, arms up on a coral sofa' },
]
/** Service cards of a house cleaner, unless the file names another photo. */
export const SPLASH_TOPICS: Record<string, number> = { regular: 287, kitchen: 282, bathroom: 283, turnover: 284, pets: 285, floors: 286 }
export const SPLASH_ABOUT = 288

/** Photos of people with buckets are for whoever cleans rooms. Gutters, windows and driveways open with their own work. */
export const splashHeroes = (trade: TradeKey, own: HeroPhoto[]): HeroPhoto[] => (trade === 'cleaning' || trade === 'office-cleaning' ? [...SPLASH_HEROES, ...own] : own)

/** True when the wall in the photo and the color field are the same color. Any other photo gets a round frame. */
export function melts(photo: number | string, block: string): boolean {
  const wall = SPLASH_HEROES.find((item) => item.id === photo)?.wall
  return Boolean(wall && distance(wall, block) < 30)
}

/** The set a file uses now, if it is one of the five. */
export const splashKeyOf = (palette?: Palette): SplashKey | undefined => SPLASH_KEYS.find((key) => palette && distance(SPLASH_LOOKS[key].palette.block, palette.block) < 30 && distance(SPLASH_LOOKS[key].palette.pop, palette.pop) < 30)

const PARTNERS = ['#FFD02E', '#FF6B5E', '#4FCBD3', '#2456D6', '#FF8DB4', '#F2762B']
/** This page needs three colors that differ. A logo mostly has one or two, so the rest comes from the ones that go well with them. */
export function splashFromLogo(colors: string[]): { brand: string; palette: Palette } | undefined {
  const [block, ...others] = colors
  if (!block) return undefined
  const apart = (color: string, from: string[]) => Math.min(...from.map((item) => distance(color, item)))
  const next = (from: string[]) => others.find((color) => apart(color, from) >= 90) || [...PARTNERS].sort((a, b) => apart(b, from) - apart(a, from))[0]
  const pop = next([block])
  return { brand: next([block, pop]), palette: { ...paletteFrom(block), pop } }
}
