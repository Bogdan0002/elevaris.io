/**
 * Everything the designer can build. A company picks from this list; it never adds geometry of its own.
 * These are example products for a demo. The numbers are plausible sizes, not a manufacturer's specification.
 */

export type FamilyId = 'vinyl' | 'wood' | 'aluminum' | 'chain-link' | 'composite'
export type StyleId =
  | 'vinyl-privacy' | 'vinyl-semi' | 'vinyl-picket' | 'vinyl-lattice'
  | 'horizontal-wood' | 'wood-dog-ear' | 'wood-shadowbox' | 'wood-board-on-board'
  | 'flat-top-aluminum' | 'aluminum-spear' | 'aluminum-ornamental'
  | 'chain-link' | 'chain-link-slats'
  | 'composite-horizontal' | 'composite-vertical'
export type FinishId = 'white' | 'sand' | 'gray' | 'cedar' | 'honey' | 'walnut' | 'black' | 'bronze' | 'galvanized' | 'teak' | 'driftwood' | 'charcoal'
export type HeightFt = 3 | 4 | 5 | 6 | 8

export type CapId = 'flat' | 'pyramid' | 'ball' | 'dome'
export type LightId = 'none' | 'solar'
export type TopperId = 'none' | 'lattice'
export type HardwareId = 'black' | 'steel'
export type LatchId = 'lever' | 'keyed' | 'ring'
export type GateKind = 'walk' | 'double' | 'slide'

export interface Finish {
  id: FinishId
  label: string
  /** How the finish reads inside a sentence: "6 ft horizontal cedar". */
  word: string
  /** For tight controls, when the label is too long. */
  short?: string
  /** A flat color for drawings and small swatches. */
  swatch: string
}

export interface FenceStyle {
  id: StyleId
  family: FamilyId
  label: string
  /** Short name for tight controls. */
  short: string
  /** Builds the sentence around the finish word. */
  phrase: (finish: string) => string
  blurb: string
  privacy: 'full' | 'partial' | 'open'
  finishes: Finish[]
  heights: HeightFt[]
  /** What this style starts with. The finish is always index 0 of `finishes`, the cap index 0 of `caps`. */
  defaultHeight: HeightFt
  caps: CapId[]
  solar: boolean
  toppers: TopperId[]
  gates: GateKind[]
  /** Widest distance between two posts. */
  bayFt: number
  /** On a slope the panels either follow the ground or step down level. */
  slope: 'rack' | 'step'
}

export interface Family {
  id: FamilyId
  label: string
  blurb: string
  /** Plain words for the homepage. */
  privacy: string
  care: string
}

export const FAMILIES: Record<FamilyId, Family> = {
  vinyl: { id: 'vinyl', label: 'Vinyl', blurb: 'Clean lines, nothing to paint', privacy: 'Solid boards block the view. Pickets and spaced boards let some through.', care: 'Rinse it with a hose.' },
  wood: { id: 'wood', label: 'Wood', blurb: 'Real grain and warm color', privacy: 'Most wood styles are private from the street.', care: 'Seal or stain it every few years to hold the color.' },
  aluminum: { id: 'aluminum', label: 'Aluminum', blurb: 'Slim, open and rust-free', privacy: 'You see straight through. It marks the edge and keeps the view.', care: 'The powder coat only needs a wipe.' },
  'chain-link': { id: 'chain-link', label: 'Chain link', blurb: 'Strong, simple, good for dogs', privacy: 'Open mesh, or slats when you want more cover.', care: 'Very little. Check the ties now and then.' },
  composite: { id: 'composite', label: 'Composite', blurb: 'The look of wood without staining', privacy: 'Solid boards with narrow shadow lines.', care: 'Wash it once or twice a year.' },
}
export const FAMILY_IDS = Object.keys(FAMILIES) as FamilyId[]

const VINYL: Finish[] = [
  { id: 'white', label: 'White', word: 'white', swatch: '#f1f0ea' },
  { id: 'sand', label: 'Tan', word: 'tan', swatch: '#cdb997' },
  { id: 'gray', label: 'Gray', word: 'gray', swatch: '#9b9f9f' },
]
const WOOD: Finish[] = [
  { id: 'cedar', label: 'Natural cedar', word: 'cedar', short: 'Cedar', swatch: '#b27a4c' },
  { id: 'honey', label: 'Honey stain', word: 'honey-stained wood', short: 'Honey', swatch: '#c78f45' },
  { id: 'walnut', label: 'Dark walnut', word: 'walnut-stained wood', short: 'Walnut', swatch: '#5f4130' },
]
const METAL: Finish[] = [
  { id: 'black', label: 'Black', word: 'black', swatch: '#23262a' },
  { id: 'bronze', label: 'Bronze', word: 'bronze', swatch: '#53402f' },
  { id: 'white', label: 'White', word: 'white', swatch: '#f1f0ea' },
]
const MESH: Finish[] = [
  { id: 'galvanized', label: 'Galvanized', word: 'galvanized', swatch: '#a9afb1' },
  { id: 'black', label: 'Black coated', word: 'black', short: 'Black', swatch: '#23262a' },
]
const COMPOSITE: Finish[] = [
  { id: 'teak', label: 'Teak', word: 'teak', swatch: '#9a6b45' },
  { id: 'driftwood', label: 'Driftwood', word: 'driftwood', swatch: '#9c9184' },
  { id: 'charcoal', label: 'Charcoal', word: 'charcoal', swatch: '#45484a' },
]

type Draft = Omit<FenceStyle, 'id'>
const vinyl: Pick<Draft, 'family' | 'finishes' | 'caps' | 'solar' | 'toppers' | 'gates' | 'bayFt' | 'slope'> = { family: 'vinyl', finishes: VINYL, caps: ['pyramid', 'flat', 'ball'], solar: true, toppers: ['none'], gates: ['walk', 'double', 'slide'], bayFt: 8, slope: 'step' }
const wood: typeof vinyl = { family: 'wood', finishes: WOOD, caps: ['flat', 'pyramid', 'ball'], solar: true, toppers: ['none'], gates: ['walk', 'double', 'slide'], bayFt: 8, slope: 'rack' }
const metal: typeof vinyl = { family: 'aluminum', finishes: METAL, caps: ['flat', 'ball'], solar: true, toppers: ['none'], gates: ['walk', 'double', 'slide'], bayFt: 6, slope: 'rack' }
const mesh: typeof vinyl = { family: 'chain-link', finishes: MESH, caps: ['dome'], solar: false, toppers: ['none'], gates: ['walk', 'double', 'slide'], bayFt: 10, slope: 'rack' }
const composite: typeof vinyl = { family: 'composite', finishes: COMPOSITE, caps: ['flat', 'pyramid'], solar: true, toppers: ['none'], gates: ['walk', 'double', 'slide'], bayFt: 6, slope: 'step' }

const drafts: Record<StyleId, Draft> = {
  'vinyl-privacy': { ...vinyl, label: 'Full privacy', short: 'Privacy', phrase: (f) => `${f} vinyl privacy`, blurb: 'Solid boards that lock together. No gaps to look through.', privacy: 'full', heights: [4, 5, 6, 8], defaultHeight: 6 },
  'vinyl-semi': { ...vinyl, label: 'Semi-private', short: 'Semi-private', phrase: (f) => `${f} semi-private vinyl`, blurb: 'Narrow gaps let the breeze through and soften the view.', privacy: 'partial', heights: [4, 5, 6], defaultHeight: 6 },
  'vinyl-picket': { ...vinyl, label: 'Picket', short: 'Picket', phrase: (f) => `${f} vinyl picket`, blurb: 'The classic front yard fence, low and friendly.', privacy: 'open', heights: [3, 4], defaultHeight: 4 },
  'vinyl-lattice': { ...vinyl, label: 'Privacy with lattice top', short: 'Lattice top', phrase: (f) => `${f} vinyl with a lattice top`, blurb: 'Solid below, with a foot of lattice for light and climbing plants.', privacy: 'full', heights: [5, 6], defaultHeight: 6 },
  'horizontal-wood': { ...wood, label: 'Horizontal', short: 'Horizontal', phrase: (f) => `horizontal ${f}`, blurb: 'Long boards laid sideways under a flat cap.', privacy: 'full', heights: [4, 5, 6, 8], defaultHeight: 6, toppers: ['none'], slope: 'step' },
  'wood-dog-ear': { ...wood, label: 'Dog-ear', short: 'Dog-ear', phrase: (f) => `dog-ear ${f}`, blurb: 'Upright boards with clipped corners. Simple and easy to repair.', privacy: 'full', heights: [4, 6, 8], defaultHeight: 6 },
  'wood-shadowbox': { ...wood, label: 'Shadowbox', short: 'Shadowbox', phrase: (f) => `shadowbox ${f}`, blurb: 'Boards alternate front and back, so both sides look finished.', privacy: 'partial', heights: [4, 5, 6, 8], defaultHeight: 6 },
  'wood-board-on-board': { ...wood, label: 'Board on board', short: 'Board on board', phrase: (f) => `board-on-board ${f}`, blurb: 'Boards overlap, so no gaps open up when the wood dries.', privacy: 'full', heights: [6, 8], defaultHeight: 6, toppers: ['none', 'lattice'] },
  'flat-top-aluminum': { ...metal, label: 'Flat top', short: 'Flat top', phrase: (f) => `${f} flat-top aluminum`, blurb: 'Slim pickets under a smooth top rail.', privacy: 'open', heights: [3, 4, 5, 6], defaultHeight: 4 },
  'aluminum-spear': { ...metal, label: 'Spear top', short: 'Spear top', phrase: (f) => `${f} spear-top aluminum`, blurb: 'Pickets rise past the rail and end in a point.', privacy: 'open', heights: [4, 5, 6], defaultHeight: 5 },
  'aluminum-ornamental': { ...metal, label: 'Ornamental', short: 'Ornamental', phrase: (f) => `${f} ornamental aluminum`, blurb: 'A row of rings between the two top rails.', privacy: 'open', heights: [4, 5, 6], defaultHeight: 5 },
  'chain-link': { ...mesh, label: 'Open mesh', short: 'Open mesh', phrase: (f) => `${f} chain link`, blurb: 'Woven steel mesh on round posts. The most for the least.', privacy: 'open', heights: [4, 5, 6, 8], defaultHeight: 4 },
  'chain-link-slats': { ...mesh, label: 'With privacy slats', short: 'Slats', phrase: (f) => `${f} chain link with privacy slats`, blurb: 'Upright slats woven into the mesh for more cover.', privacy: 'partial', heights: [4, 6, 8], defaultHeight: 6 },
  'composite-horizontal': { ...composite, label: 'Horizontal', short: 'Horizontal', phrase: (f) => `horizontal ${f} composite`, blurb: 'Wide grooved boards between slim metal posts.', privacy: 'full', heights: [4, 6, 8], defaultHeight: 6 },
  'composite-vertical': { ...composite, label: 'Vertical', short: 'Vertical', phrase: (f) => `vertical ${f} composite`, blurb: 'Upright boards in a metal frame.', privacy: 'full', heights: [6, 8], defaultHeight: 6, toppers: ['none', 'lattice'] },
}

export const STYLES = Object.fromEntries(Object.entries(drafts).map(([id, style]) => [id, { id, ...style }])) as Record<StyleId, FenceStyle>
export const STYLE_IDS = Object.keys(STYLES) as StyleId[]
export const FINISH_IDS: FinishId[] = ['white', 'sand', 'gray', 'cedar', 'honey', 'walnut', 'black', 'bronze', 'galvanized', 'teak', 'driftwood', 'charcoal']
export const HEIGHTS: HeightFt[] = [3, 4, 5, 6, 8]

export const CAPS: Record<CapId, { label: string; text: string }> = {
  flat: { label: 'Flat', text: 'A low, square cap' },
  pyramid: { label: 'Pyramid', text: 'Four sides that shed rain' },
  ball: { label: 'Ball', text: 'A round finial on each post' },
  dome: { label: 'Dome', text: 'The standard cap for round posts' },
}
export const LIGHTS: Record<LightId, { label: string; text: string }> = {
  none: { label: 'No lights', text: 'Plain post caps' },
  solar: { label: 'Solar post lights', text: 'They charge by day and come on at dusk' },
}
export const TOPPERS: Record<TopperId, { label: string; text: string }> = {
  none: { label: 'No topper', text: 'Boards run to the top' },
  lattice: { label: 'Lattice topper', text: 'The top foot is open lattice. The height stays the same' },
}
export const HARDWARE: Record<HardwareId, { label: string; text: string }> = {
  black: { label: 'Black', text: 'Matte black hinges and latch' },
  steel: { label: 'Stainless', text: 'Brushed steel hinges and latch' },
}
export const LATCHES: Record<LatchId, { label: string; text: string }> = {
  lever: { label: 'Lever', text: 'Opens from both sides' },
  keyed: { label: 'Keyed lever', text: 'A lever with a lock cylinder' },
  ring: { label: 'Ring latch', text: 'A round pull with a traditional look' },
}

export interface GateType {
  id: GateKind
  label: string
  text: string
  widths: number[]
  defaultWidth: number
}
/** Widths are the clear opening between the posts. */
export const GATES: Record<GateKind, GateType> = {
  walk: { id: 'walk', label: 'Walk gate', text: 'One leaf for people, bikes and bins', widths: [3, 4, 5, 6], defaultWidth: 4 },
  double: { id: 'double', label: 'Double gate', text: 'Two leaves, wide enough for a mower or a car', widths: [8, 10, 12, 14, 16], defaultWidth: 12 },
  slide: { id: 'slide', label: 'Sliding gate', text: 'Rolls sideways behind the fence. Good for short driveways', widths: [10, 12, 14, 16, 20], defaultWidth: 12 },
}
export const GATE_KINDS = Object.keys(GATES) as GateKind[]
/** The walk gate every older plan was drawn with. */
export const WALK_GATE_FT = 4
export const MAX_GATES = 6

export const styleName = (style: FenceStyle) => `${FAMILIES[style.family].label} ${style.label.toLowerCase()}`
export const stylesOf = (family: FamilyId, offered: readonly StyleId[] = STYLE_IDS) => offered.filter((id) => STYLES[id].family === family)
export const familiesOf = (offered: readonly StyleId[]) => FAMILY_IDS.filter((family) => stylesOf(family, offered).length)
