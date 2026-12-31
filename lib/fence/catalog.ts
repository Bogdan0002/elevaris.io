/** Everything the designer can build. A company's fixture picks from this list; it never adds geometry of its own. */

export type StyleId = 'vinyl-privacy' | 'horizontal-wood' | 'flat-top-aluminum'
export type FinishId = 'white' | 'sand' | 'cedar' | 'walnut' | 'black' | 'bronze'
export type HeightFt = 4 | 6
export type GateId = 'none' | 'walk'

export interface Finish {
  id: FinishId
  label: string
  /** How the finish reads inside a sentence: "6 ft horizontal cedar". */
  word: string
  /** For tight controls, when the label is too long. */
  short?: string
}

export interface FenceStyle {
  id: StyleId
  label: string
  /** Short name for tight controls. */
  short: string
  /** Builds the sentence around the finish word. */
  phrase: (finish: string) => string
  blurb: string
  finishes: Finish[]
  heights: HeightFt[]
  /** What this style starts with. Always index 0 of `finishes`. */
  defaultHeight: HeightFt
}

export const HEIGHTS: HeightFt[] = [4, 6]
export const WALK_GATE_FT = 4

export const STYLES: Record<StyleId, FenceStyle> = {
  'vinyl-privacy': {
    id: 'vinyl-privacy',
    label: 'Vinyl full privacy',
    short: 'Vinyl',
    phrase: (finish) => `${finish} vinyl privacy`,
    blurb: 'Solid interlocking boards. Nothing to paint or stain.',
    finishes: [
      { id: 'white', label: 'White', word: 'white' },
      { id: 'sand', label: 'Sand', word: 'sand' },
    ],
    heights: [4, 6],
    defaultHeight: 6,
  },
  'horizontal-wood': {
    id: 'horizontal-wood',
    label: 'Horizontal wood privacy',
    short: 'Wood',
    phrase: (finish) => `horizontal ${finish}`,
    blurb: 'Long boards laid sideways, with real grain and a flat cap.',
    finishes: [
      { id: 'cedar', label: 'Natural cedar', word: 'cedar', short: 'Cedar' },
      { id: 'walnut', label: 'Walnut', word: 'walnut-stained wood' },
    ],
    heights: [4, 6],
    defaultHeight: 6,
  },
  'flat-top-aluminum': {
    id: 'flat-top-aluminum',
    label: 'Open flat-top aluminum',
    short: 'Aluminum',
    phrase: (finish) => `${finish} flat-top aluminum`,
    blurb: 'Slim pickets that mark the edge and leave the view alone.',
    finishes: [
      { id: 'black', label: 'Black', word: 'black' },
      { id: 'bronze', label: 'Bronze', word: 'bronze' },
    ],
    heights: [4, 6],
    defaultHeight: 4,
  },
}

export const STYLE_IDS = Object.keys(STYLES) as StyleId[]
