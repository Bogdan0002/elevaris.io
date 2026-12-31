import { z } from 'zod'
import { checkBusiness, type FenceBusiness } from './business'
import { CAPS, FINISH_IDS, GATE_KINDS, HARDWARE, HEIGHTS, LATCHES, LIGHTS, STYLE_IDS, TOPPERS, type FinishId, type StyleId } from './catalog'

/**
 * Everything Ops can change for one company. `site` is public and goes to the browser as it is. `office` stays on the
 * server: rates, recipients and limits. No keys and no passwords in either, only the names of environment settings.
 */

const words = <T extends string>(list: readonly T[]) => z.enum(list as [T, ...T[]])
const keys = <T extends string>(record: Record<T, unknown>) => words(Object.keys(record) as T[])
const text = (most: number) => z.string().trim().min(1).max(most)
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a color like #115644')
/** Our own files or https. Anything else could run code or leak a visitor. */
const picture = z.object({ src: z.string().max(500).regex(/^(\/[^/\\]|https:\/\/)/, 'Use a file from this site or an https address'), alt: z.string().max(200) })
const height = z.union([z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(8)])

const design = z.object({
  style: words<StyleId>(STYLE_IDS), finish: words<FinishId>(FINISH_IDS), height, cap: keys(CAPS), light: keys(LIGHTS), topper: keys(TOPPERS), hardware: keys(HARDWARE), latch: keys(LATCHES),
})
const look = z.object({ design, gates: z.array(z.object({ kind: words(GATE_KINDS), widthFt: z.number().int().min(3).max(20) })).max(6) })
const block = z.object({ title: text(80), text: text(400) })

export const siteSchema = z.object({
  slug: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{1,78}[a-z0-9])$/, 'Use small letters, numbers and dashes'),
  mode: z.enum(['demo', 'live']),
  name: text(120),
  wordmark: z.object({ main: text(60), sub: z.string().max(60) }),
  logo: picture.optional(),
  area: text(120),
  notice: z.string().max(120),
  brand: z.object({ ink: color, action: color, paper: color, tint: color, accent: color, type: z.enum(['editorial', 'plain']) }),
  hero: z.object({ eyebrow: z.string().max(80), title: text(90), text: text(220) }),
  styles: z.array(words<StyleId>(STYLE_IDS)).min(1),
  offers: z.record(words<StyleId>(STYLE_IDS), z.object({ finishes: z.array(words<FinishId>(FINISH_IDS)).optional(), heights: z.array(height).optional() })).optional(),
  gates: z.array(words(GATE_KINDS)),
  extras: z.object({ caps: z.boolean(), lights: z.boolean(), toppers: z.boolean(), hardware: z.boolean(), openers: z.boolean() }),
  example: design,
  heroLooks: z.array(z.object({ label: text(40), look })).min(1).max(4),
  gallery: z.array(z.object({ title: text(80), text: text(160), look })).max(16),
  features: z.object({ planner: z.boolean(), addressSearch: z.boolean(), lotLines: z.boolean(), terrain: z.boolean(), streetView3d: z.boolean(), sharing: z.boolean() }),
  pricing: z.enum(['request-only', 'instant-range', 'email-range']),
  pages: z.enum(['website', 'landing', 'both']).optional(),
  // A page of this site or https. It becomes a link in every header, so nothing else gets in.
  mainSite: z.string().max(300).regex(/^(\/(?![/\\])[^\s"'<>\\]*|https:\/\/[^\s"'<>\\]+)$/, 'Use an address like https://www.example.com').optional(),
  landing: z.object({ title: text(90), text: text(200) }).optional(),
  campaigns: z.array(z.object({
    slug: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])$/, 'Use small letters, numbers and dashes'), title: text(80), text: text(200), look, action: text(40).optional(),
    gallery: z.array(z.object({ title: text(80), text: text(160), look })).max(3).optional(),
  })).max(12).optional(),
  ads: z.object({
    on: z.boolean(),
    google: z.object({ id: z.string().regex(/^AW-\d{6,14}$/, 'Use the conversion ID, like AW-123456789'), label: z.string().regex(/^[A-Za-z0-9_-]{6,40}$/, 'Use the conversion label') }).optional(),
    meta: z.object({ pixel: z.string().regex(/^\d{8,20}$/, 'Use the number of the pixel') }).optional(),
  }).optional(),
  nextStep: z.string().max(240).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional(),
  address: z.string().max(200).optional(),
  services: z.array(block).max(8),
  commercial: block.optional(),
  process: z.array(block).max(8),
  faq: z.array(z.object({ question: text(160), answer: text(800) })).max(16),
  story: z.object({ title: text(120), text: text(1200), photo: picture.optional() }).optional(),
  serviceAreas: z.array(text(80)).max(40).optional(),
  license: z.string().max(120).optional(),
  insurance: z.string().max(200).optional(),
  financing: z.string().max(400).optional(),
  reviews: z.array(z.object({ quote: text(600), name: text(80), source: text(80), url: z.string().url().startsWith('https://').optional() })).max(12).optional(),
  projects: z.array(z.object({ title: text(120), place: z.string().max(80), photo: picture })).max(24).optional(),
})

/** Money in whole cents. A missing rate is null and means a person has to look at it. It never means free. */
const cents = z.number().int().min(0).max(100_000_000).nullable()

/**
 * One company's own installation rates. They have nothing to do with what Elevaris charges the company.
 * Order of the sum: panels per net foot, plus gates, plus extras, plus removal; then the minimum; then the percentages;
 * then the band below and above; then rounding outwards to `roundToCents`.
 */
export const ratesSchema = z.object({
  /** Counts up with every change. A stored estimate names the version it was made with. */
  version: z.number().int().min(1),
  currency: z.literal('USD'),
  /** Plain words for what the rate per foot includes, like posts, concrete and labor. */
  includes: z.string().max(400),
  /** Per net foot by style, and by height where the company gave one. */
  perFoot: z.array(z.object({ style: words<StyleId>(STYLE_IDS), height, cents })).max(200),
  /** Per gate by kind and width. */
  gates: z.array(z.object({ kind: words(GATE_KINDS), widthFt: z.number().int(), cents })).max(60),
  opener: cents,
  /** Per post light, and per net foot of lattice topper. A style that already has lattice is never charged for it. */
  solarLight: cents,
  latticePerFoot: cents,
  removalPerFoot: cents,
  minimum: cents,
  /** Named adjustments in percent, like a coastal surcharge. Applied one after the other. */
  adjustments: z.array(z.object({ label: text(80), percent: z.number().min(-50).max(100) })).max(10),
  bandPercent: z.object({ below: z.number().min(0).max(50), above: z.number().min(0).max(100) }),
  roundToCents: z.number().int().min(100).max(100_000),
  /** Who at the company said yes to these numbers, and when. Without it no price mode can be published. */
  approvedBy: z.string().max(120),
  approvedOn: z.string().max(20),
})
export type Rates = z.infer<typeof ratesSchema>

export const officeSchema = z.object({
  rates: ratesSchema.nullable(),
  delivery: z.object({
    /** Who gets told about a new request. Only used for live companies. */
    emails: z.array(z.string().email()).max(10),
    crm: z.enum(['none', 'webhook', 'leadconnector']),
    /** The name of the environment setting that holds the address or token, never the value. */
    crmSecretName: z.string().regex(/^[A-Z][A-Z0-9_]{2,60}$/).nullable(),
    crmLocation: z.string().max(120).nullable(),
    crmPipeline: z.string().max(120).nullable(),
    crmStage: z.string().max(120).nullable(),
  }),
  privacy: z.object({ keepRequestsDays: z.number().int().min(7).max(1095), analytics: z.boolean() }),
  /** Per day. 0 switches the source off for this company. */
  limits: z.object({ lotLookups: z.number().int().min(0).max(5000), mapLoads: z.number().int().min(0).max(5000), views3d: z.number().int().min(0).max(1000), requests: z.number().int().min(1).max(1000) }),
  /** Sites that may show this configurator in a frame: "https://www.example.com". */
  embedHosts: z.array(z.string().regex(/^https:\/\/[a-z0-9.-]+(:\d+)?$|^http:\/\/localhost:\d+$/i, 'Use an address like https://www.example.com')).max(20),
  /** A page on this site that goes with it, for the link in Ops. */
  website: z.string().max(300).nullable(),
  notes: z.string().max(2000),
})
export type Office = z.infer<typeof officeSchema>

export interface FenceSettings { site: FenceBusiness; office: Office }

export const defaultOffice: Office = {
  rates: null,
  delivery: { emails: [], crm: 'none', crmSecretName: null, crmLocation: null, crmPipeline: null, crmStage: null },
  privacy: { keepRequestsDays: 365, analytics: true },
  limits: { lotLookups: 200, mapLoads: 200, views3d: 25, requests: 100 },
  embedHosts: [],
  website: null,
  notes: '',
}

/** Reads settings from the database or a form. Says in plain words what is wrong instead of guessing. */
export function readSettings(raw: unknown): { ok: true; settings: FenceSettings } | { ok: false; problems: string[] } {
  const parsed = z.object({ site: siteSchema, office: officeSchema }).safeParse(raw)
  if (!parsed.success) return { ok: false, problems: parsed.error.issues.slice(0, 20).map((issue) => `${issue.path.join(' → ')}: ${issue.message}`) }
  return { ok: true, settings: parsed.data as FenceSettings }
}

/** Runs before anything is published. */
export function publishProblems({ site, office }: FenceSettings): string[] {
  const problems = checkBusiness(site)
  if (site.pricing !== 'request-only') {
    if (!office.rates) problems.push('Prices are switched on, but there are no rates.')
    else if (!office.rates.approvedBy.trim() || !office.rates.approvedOn.trim()) problems.push('The company has not approved these rates yet.')
    if (site.mode === 'demo') problems.push('A demo stays on request-only. Its yard is made up, so a price would be made up too.')
  }
  if (site.mode === 'live' && !office.delivery.emails.length && office.delivery.crm === 'none') problems.push('Choose where new requests go: an email address or a CRM.')
  if (office.delivery.crm !== 'none' && !office.delivery.crmSecretName) problems.push('The CRM needs the name of the setting that holds its key.')
  return problems
}
