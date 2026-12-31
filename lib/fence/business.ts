import { STYLES, type StyleId } from './catalog'
import type { FenceDesign } from './design'

/**
 * One company, one object. Branding, area, the styles they install and every line of copy that names them.
 * The page and the designer read nothing else, so a new company is a copy of this object and a route.
 */
export interface FenceBusiness {
  slug: string
  /** Full name for titles, the request and screen readers. */
  name: string
  /** The two lines next to the mark. */
  wordmark: { main: string; sub: string }
  /** Leave empty to use the drawn mark. Otherwise a file in /public that the company approved. */
  logo?: { src: string; alt: string }
  area: string
  /** Shown in the strip above the header. Every demo must say what it is. */
  notice: string
  hero: { title: string; text: string }
  /** The order on the page and in the designer. One to three. */
  styles: StyleId[]
  /** Card headings on the homepage. */
  cards: Partial<Record<StyleId, { title: string; text: string }>>
  /** What the designer opens with. Shown as an example until the visitor picks something. */
  example: FenceDesign
  /** What "Try a walk gate" opens. */
  gateExample: FenceDesign
}

export const mangroveLine: FenceBusiness = {
  slug: 'mangrove-line-fence-tampa-demo',
  name: 'Mangrove Line Fence Co.',
  wordmark: { main: 'Mangrove Line', sub: 'Fence Co.' },
  area: 'Tampa Bay, FL',
  notice: 'Fictional contractor · Interactive demo',
  hero: {
    title: 'See your fence before we build it.',
    text: 'Try different styles, choose a height and add a gate. Send us the look you like for an estimate.',
  },
  styles: ['vinyl-privacy', 'horizontal-wood', 'flat-top-aluminum'],
  cards: {
    'vinyl-privacy': { title: 'Keep the yard private', text: 'White vinyl with solid, interlocking boards. It rinses clean with a hose and never needs paint.' },
    'horizontal-wood': { title: 'Bring warmth to the yard', text: 'Horizontal cedar with real grain in every board. It needs sealing now and then to hold its color.' },
    'flat-top-aluminum': { title: 'Keep the view open', text: 'Black aluminum with slim, even pickets. It marks the edge of the yard and lets the garden show.' },
  },
  example: { style: 'vinyl-privacy', finish: 'white', height: 6, gate: 'none' },
  gateExample: { style: 'horizontal-wood', finish: 'cedar', height: 6, gate: 'walk' },
}

/**
 * How to prepare a second company: copy the object, change what differs, give it a route.
 * This one is also the stress test. It has a long name and installs only two of the three styles.
 */
export const secondCompany: FenceBusiness = {
  ...mangroveLine,
  slug: 'fence-second-company',
  name: 'Hendricks & Villanueva Family Fence and Gate Company',
  wordmark: { main: 'Hendricks & Villanueva Family', sub: 'Fence and Gate Company' },
  area: 'Pinellas and Hillsborough County, FL',
  styles: ['horizontal-wood', 'flat-top-aluminum'],
  example: { style: 'horizontal-wood', finish: 'walnut', height: 6, gate: 'none' },
}

/** Catches a fixture that offers something it doesn't list. Run by the tests for every fixture. */
export function checkBusiness(business: FenceBusiness): string[] {
  const problems: string[] = []
  if (business.styles.length < 1 || business.styles.length > 3) problems.push('styles needs one to three entries')
  if (new Set(business.styles).size !== business.styles.length) problems.push('styles has a duplicate')
  if (!business.notice.trim()) problems.push('notice is required')
  for (const style of business.styles) if (!business.cards[style]) problems.push(`cards is missing ${style}`)
  for (const key of ['example', 'gateExample'] as const) {
    const design = business[key]
    if (!business.styles.includes(design.style)) problems.push(`${key} uses a style that is not listed`)
    else if (!STYLES[design.style].finishes.some((finish) => finish.id === design.finish)) problems.push(`${key} uses a finish its style does not have`)
    else if (!STYLES[design.style].heights.includes(design.height)) problems.push(`${key} uses a height its style does not have`)
  }
  return problems
}
