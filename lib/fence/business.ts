import { STYLES, STYLE_IDS, type FinishId, type GateKind, type HeightFt, type StyleId } from './catalog'
import { offeredCaps, offeredGates, offeredStyle, offeredToppers, offersSolar, plainDesign, type FenceDesign, type Look } from './design'

/**
 * What the public gets. `website` is the full homepage with the designer behind it. `landing` is one page with the
 * designer in front, for a company that keeps its own website and links to it.
 */
export type PagesMode = 'website' | 'landing' | 'both'

/** One page for one ad or one link: the same landing page with other words and another fence to start with. */
export interface Campaign {
  /** The end of its address. */
  slug: string
  title: string
  text: string
  look: Look
  /** What the main button says before anything was changed. */
  action?: string
  /** Up to three examples for this page. Without them the company's own examples of the same material are used. */
  gallery?: { title: string; text: string; look: Look }[]
}
/** Words that mean something else at the end of an address. */
export const RESERVED_SLUGS = ['plan', 'api', 'preview', 'fence', 'embed', 'p', 'f', 'design', 'dev', 'index', 'robots', 'sitemap', 'favicon', '_next']
export const campaignOf = (business: Pick<FenceBusiness, 'campaigns'>, slug: string | undefined): Campaign | null => business.campaigns?.find((item) => item.slug === slug) ?? null

export type PricingMode = 'request-only' | 'instant-range' | 'email-range'

/**
 * One company, one object: brand, copy, what they install and what is switched on. The page and the designer read
 * nothing else, and all of it may be seen by anyone. Rates, recipients and keys live in the private settings.
 */
export interface FenceBusiness {
  slug: string
  /** A demo says so on every page, takes no real contact details and sends nothing anywhere. */
  mode: 'demo' | 'live'
  /** Full name for titles, the request and screen readers. */
  name: string
  /** The two lines next to the mark. */
  wordmark: { main: string; sub: string }
  /** Leave empty to use the drawn mark. Otherwise a file the company approved. */
  logo?: { src: string; alt: string }
  area: string
  /** Shown in the strip above the header. Every demo must say what it is. */
  notice: string
  brand: { ink: string; action: string; paper: string; tint: string; accent: string; type: 'editorial' | 'plain' }
  hero: { eyebrow: string; title: string; text: string }

  /** The order in the designer. */
  styles: StyleId[]
  /** Only for styles where the company offers less than everything. */
  offers?: Partial<Record<StyleId, { finishes?: FinishId[]; heights?: HeightFt[] }>>
  gates: GateKind[]
  extras: { caps: boolean; lights: boolean; toppers: boolean; hardware: boolean; openers: boolean }
  /** What the designer opens with. Shown as an example until the visitor picks something. */
  example: FenceDesign
  /** The three looks under the first picture, and the examples further down. */
  heroLooks: { label: string; look: Look }[]
  gallery: { title: string; text: string; look: Look }[]

  features: { planner: boolean; addressSearch: boolean; lotLines: boolean; terrain: boolean; streetView3d: boolean; sharing: boolean }
  pricing: PricingMode

  /** Missing means `website`, which is what every company had before there was a choice. */
  pages?: PagesMode
  /** The website the company already has. The landing page leads back to it. */
  mainSite?: string
  /** The words on the landing page when no campaign brings its own. */
  landing?: { title: string; text: string }
  campaigns?: Campaign[]
  /** Ad measurement. The numbers are public anyway, they stand in every page that uses them. Off without `on`. */
  ads?: { on: boolean; google?: { id: string; label: string }; meta?: { pixel: string } }
  /** What the company promises to do after a request, in its own words. Without it nothing is promised. */
  nextStep?: string

  // Everything below is optional. A section without approved content is left out, never filled with invented claims.
  phone?: string
  email?: string
  address?: string
  services: { title: string; text: string }[]
  commercial?: { title: string; text: string }
  process: { title: string; text: string }[]
  faq: { question: string; answer: string }[]
  story?: { title: string; text: string; photo?: { src: string; alt: string } }
  serviceAreas?: string[]
  license?: string
  insurance?: string
  financing?: string
  reviews?: { quote: string; name: string; source: string; url?: string }[]
  /** Finished jobs with the company's own, approved photos. Examples from the designer are never listed here. */
  projects?: { title: string; place: string; photo: { src: string; alt: string } }[]
}

const look = (style: StyleId, patch: Partial<FenceDesign> = {}, gates: Look['gates'] = []): Look => ({ design: plainDesign(style, patch), gates })
const walk: Look['gates'] = [{ kind: 'walk', widthFt: 4 }]

export const mangroveLine: FenceBusiness = {
  slug: 'mangrove-line-fence-tampa-demo',
  mode: 'demo',
  name: 'Mangrove Line Fence Co.',
  wordmark: { main: 'Mangrove Line', sub: 'Fence Co.' },
  area: 'Tampa Bay, FL',
  notice: 'Fictional company. Interactive demo.',
  brand: { ink: '#0C302A', action: '#115644', paper: '#F6F3EB', tint: '#DFE8DD', accent: '#AE683F', type: 'editorial' },
  hero: {
    eyebrow: 'Residential fencing · Tampa Bay',
    title: 'Design your fence in 3D.',
    text: 'Try a style here or start with your own yard.',
  },
  styles: [...STYLE_IDS],
  gates: ['walk', 'double', 'slide'],
  extras: { caps: true, lights: true, toppers: true, hardware: true, openers: true },
  example: plainDesign('vinyl-privacy'),
  heroLooks: [
    { label: 'Cedar', look: look('horizontal-wood', {}, walk) },
    { label: 'White vinyl', look: look('vinyl-privacy', {}, walk) },
    { label: 'Black aluminum', look: look('flat-top-aluminum', { height: 4 }, walk) },
  ],
  gallery: [
    { title: 'A quiet patio', text: 'Horizontal cedar, 6 ft', look: look('horizontal-wood') },
    { title: 'Still a yard after dark', text: 'Horizontal walnut with solar post lights, 6 ft', look: look('horizontal-wood', { finish: 'walnut', light: 'solar' }) },
    { title: 'Bright and easy to clean', text: 'White vinyl privacy, 6 ft', look: look('vinyl-privacy') },
    { title: 'Room for climbing plants', text: 'Tan vinyl with a lattice top, 6 ft', look: look('vinyl-lattice', { finish: 'sand' }) },
    { title: 'Good from both sides', text: 'Honey shadowbox, 6 ft', look: look('wood-shadowbox', { finish: 'honey' }) },
    { title: 'Keep the garden in view', text: 'Bronze spear-top aluminum, 5 ft', look: look('aluminum-spear', { finish: 'bronze' }) },
    { title: 'A front yard classic', text: 'White vinyl picket, 4 ft', look: look('vinyl-picket', {}, walk) },
    { title: 'Dark, with fine lines', text: 'Horizontal charcoal composite, 6 ft', look: look('composite-horizontal', { finish: 'charcoal' }) },
    { title: 'A run for the dog', text: 'Black chain link, 4 ft', look: look('chain-link', { finish: 'black' }) },
  ],
  features: { planner: true, addressSearch: true, lotLines: true, terrain: true, streetView3d: true, sharing: true },
  pricing: 'request-only',
  pages: 'both',
  landing: { title: 'See your new fence before you request a quote.', text: 'Try a style, add a gate and send us the design. No measurements needed.' },
  campaigns: [
    { slug: 'vinyl-privacy', title: 'Design your vinyl fence.', text: 'Pick a color, add a gate and send us the design. No measurements needed.', look: look('vinyl-privacy') },
    { slug: 'horizontal-cedar', title: 'See horizontal cedar on a real-size yard.', text: 'Try the stains, set the height and send us what you like. No measurements needed.', look: look('horizontal-wood') },
    { slug: 'black-aluminum', title: 'Keep the view. Mark the edge.', text: 'Black aluminum in four heights. Add a gate and send us the design.', look: look('flat-top-aluminum') },
  ],
  services: [
    { title: 'New fences', text: 'Measured on site, posts set in concrete, and a walk along the line with you before we dig.' },
    { title: 'Replacement', text: 'We take down the old fence, pull the posts and haul everything away.' },
    { title: 'Gates and repairs', text: 'A gate that drags, a leaning post or a panel the wind took. Small jobs are fine.' },
  ],
  process: [
    { title: 'You send a design', text: 'A style, a rough length, or just a question. None of it is final.' },
    { title: 'We measure on site', text: 'We check the lot line, the slope and what is in the way. You point, we mark.' },
    { title: 'You get a written estimate', text: 'Materials, gates and removal are listed line by line.' },
    { title: 'We build it', text: 'Posts first, then panels and gates. We clean up before we leave.' },
  ],
  faq: [
    { question: 'Do I need exact measurements?', answer: 'No. A rough line in the yard plan is plenty, and you can skip it. We measure on site before anything is ordered.' },
    { question: 'Will I see a price here?', answer: 'No. The price depends on your yard, the ground and the old fence, so it comes in a written estimate after we have looked.' },
    { question: 'Do I need a permit?', answer: 'Often, yes, and an HOA may have its own rules on height and color. This page can’t check that. Ask your city or county, or talk it through with your installer.' },
    { question: 'Is the outline of my lot exact?', answer: 'No. County outlines are a guide for sketching, not a survey. The legal line is on your survey.' },
    { question: 'Can you take out the old fence?', answer: 'Yes. Tell us in the request and we plan it in.' },
    { question: 'Can I change the design later?', answer: 'Yes. Nothing is decided until you approve the written estimate.' },
  ],
}

/**
 * How to prepare a second company: copy the object, change what differs, give it a route.
 * This one is also the stress test. It has a long name, few styles and most switches off.
 */
export const secondCompany: FenceBusiness = {
  ...mangroveLine,
  slug: 'fence-second-company',
  name: 'Hendricks & Villanueva Family Fence and Gate Company',
  wordmark: { main: 'Hendricks & Villanueva Family', sub: 'Fence and Gate Company' },
  area: 'Pinellas and Hillsborough County, FL',
  brand: { ink: '#1F2A37', action: '#8A3B1F', paper: '#F7F5F1', tint: '#E7E3DA', accent: '#8A3B1F', type: 'plain' },
  hero: { eyebrow: 'Fences and gates · Pinellas and Hillsborough', title: 'See your fence before we build it.', text: 'Pick a style, choose a height and add a gate.' },
  styles: ['horizontal-wood', 'wood-dog-ear', 'flat-top-aluminum'],
  offers: { 'horizontal-wood': { finishes: ['cedar', 'walnut'], heights: [4, 6] }, 'flat-top-aluminum': { finishes: ['black'] } },
  gates: ['walk', 'double'],
  extras: { caps: false, lights: false, toppers: false, hardware: false, openers: false },
  example: plainDesign('horizontal-wood', { finish: 'walnut' }),
  heroLooks: [
    { label: 'Walnut', look: look('horizontal-wood', { finish: 'walnut' }) },
    { label: 'Dog-ear cedar', look: look('wood-dog-ear') },
    { label: 'Black aluminum', look: look('flat-top-aluminum') },
  ],
  gallery: [
    { title: 'Dark and calm', text: 'Horizontal walnut, 6 ft', look: look('horizontal-wood', { finish: 'walnut' }) },
    { title: 'Simple and sturdy', text: 'Dog-ear cedar, 6 ft', look: look('wood-dog-ear') },
    { title: 'An open edge', text: 'Black aluminum, 4 ft', look: look('flat-top-aluminum') },
  ],
  features: { planner: true, addressSearch: false, lotLines: false, terrain: false, streetView3d: false, sharing: true },
  campaigns: [
    { slug: 'dark-walnut', title: 'Dark walnut, board by board.', text: 'Choose the height and add a gate. We measure when we come by.', look: look('horizontal-wood', { finish: 'walnut' }) },
  ],
}

/** What is wrong with a look for this company, or null. */
export function lookProblem(business: FenceBusiness, { design, gates }: Look): string | null {
  if (!business.styles.includes(design.style)) return 'uses a style that is not offered'
  const style = offeredStyle(business, design.style)
  if (!style.finishes.some((finish) => finish.id === design.finish)) return 'uses a finish that is not offered for its style'
  if (!style.heights.includes(design.height)) return 'uses a height that is not offered for its style'
  if (!offeredCaps(business, design.style).includes(design.cap)) return 'uses a post cap that is not offered'
  if (design.light !== 'none' && !offersSolar(business, design.style)) return 'uses post lights that are not offered'
  if (!offeredToppers(business, design.style).includes(design.topper)) return 'uses a topper that is not offered'
  if (gates.some((gate) => !offeredGates(business, design.style).includes(gate.kind))) return 'uses a gate that is not offered'
  return null
}

/** Catches settings that offer something they don't list. Runs in the tests and before Ops publishes anything. */
export function checkBusiness(business: FenceBusiness): string[] {
  const problems: string[] = []
  if (!business.styles.length) problems.push('Choose at least one fence style.')
  if (new Set(business.styles).size !== business.styles.length) problems.push('A fence style is listed twice.')
  if (business.styles.some((id) => !STYLES[id])) return [...problems, 'A fence style is unknown.']
  if (business.mode === 'demo' && !business.notice.trim()) problems.push('A demo needs its notice.')
  for (const id of business.styles) {
    const style = offeredStyle(business, id)
    if (!style.finishes.length) problems.push(`${STYLES[id].label} has no finish left.`)
    if (!style.heights.length) problems.push(`${STYLES[id].label} has no height left.`)
  }
  if (problems.length) return problems
  const looks: [string, Look][] = [
    ['The starting design', { design: business.example, gates: [] }],
    ...business.heroLooks.map((item): [string, Look] => [`The look “${item.label}”`, item.look]),
    ...business.gallery.map((item): [string, Look] => [`The example “${item.title}”`, item.look]),
  ]
  for (const item of business.campaigns ?? []) {
    looks.push([`The campaign “${item.slug}”`, item.look], ...(item.gallery ?? []).map((entry): [string, Look] => [`The example “${entry.title}” of the campaign “${item.slug}”`, entry.look]))
    if (RESERVED_SLUGS.includes(item.slug)) problems.push(`A campaign can't have the address “${item.slug}”.`)
    if (business.campaigns!.filter((other) => other.slug === item.slug).length > 1 && business.campaigns!.find((other) => other.slug === item.slug) === item) problems.push(`Two campaigns have the address “${item.slug}”.`)
  }
  for (const [name, item] of looks) {
    const problem = lookProblem(business, item)
    if (problem) problems.push(`${name} ${problem}.`)
  }
  if (!business.heroLooks.length) problems.push('The homepage needs at least one look.')
  return problems
}
