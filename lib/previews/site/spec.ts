import { z } from 'zod'
import { ALL_LAYOUT_KEYS, BASE_KEYS, FONT_KEYS } from './theme'
import { TRADE_KEYS } from './trades'

// The file a person (or a small model) writes for one business. Limits are here because the design depends
// on them: a line that is too long would break the headline or make a card uneven.

const text = (max: number, min = 1) => z.string().trim().min(min).max(max)
const wordmark = z.object({
  shape: z.enum(['shield', 'hex', 'circle', 'plate']),
  letters: text(3),
  icon: z.string().max(30).optional(),
  top: text(18),
  bottom: text(26).optional(),
}).strict()
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a color like #E65A19')
const look = z.object({
  /** Cleaners only: the business's own page color, big field and second field, and how the first screen is laid out. */
  palette: z.object({ paper: color, block: color, pop: color }).strict().optional(),
  layout: z.enum(ALL_LAYOUT_KEYS).optional(),
  base: z.enum(BASE_KEYS),
  brand: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a color like #E65A19'),
  font: z.enum(FONT_KEYS),
  wordmark: wordmark.optional(),
}).strict()
const pair = (max: number) => z.tuple([text(max), text(max)])
const studioBrand = z.object({ emblem: z.string().regex(/^\/brands\/[\w-]+\.svg$/) }).strict().optional()
/** `hero: 'pickup'` opens with a truck that gets sprayed in the color a visitor taps, and the page takes that color. */
const paintStudio = z.object({ emblem: z.string().regex(/^\/brands\/[\w-]+\.svg$/).optional(), hero: z.enum(['pickup']).optional() }).strict().optional()
/** Catalog photo numbers, or a file/link after the shop's own pictures are uploaded. An empty list keeps the section and waits for real pairs. */
const photoRef = z.union([z.number().int(), z.string().min(3).max(500)])
const beforeAfter = z.array(z.object({
  before: photoRef,
  after: photoRef,
  label: text(40),
}).strict()).max(6).optional()
const edition = z.object({
  company: text(60),
  corporate: text(120),
  website: z.string().url().startsWith('https://'),
  product: z.string().url().startsWith('https://'),
  wordmark: z.string().regex(/^\/brands\/[\w-]+\.svg$/),
  emblem: z.string().regex(/^\/brands\/[\w-]+\.svg$/),
}).strict().optional()
const demo = z.object({
  truck: z.boolean().optional(),
  /** What a customer sends after hours, e.g. "Check engine light, running rough. 2017 Silverado." */
  request: text(90),
  /** The question in the missed-call text, e.g. "What's your car doing?" */
  question: text(70),
  /** What the customer texts back. */
  reply: text(100),
}).strict()
const localePack = z.object({
  hero: z.object({
    eyebrow: text(48).optional(),
    lines: z.array(text(26)).min(2).max(3),
    text: text(200, 60),
    button: text(24).optional(),
    secondary: text(24).optional(),
    call: text(24).optional(),
  }).strict(),
  services: z.array(z.object({ name: text(34), text: text(170, 40) }).strict()).min(4).max(10),
  about: z.object({ title: pair(28), text: z.array(text(420, 80)).min(1).max(2) }).strict(),
  facts: z.array(text(34)).length(4),
  problems: z.array(text(52)).length(4),
  closing: text(44),
  slogan: text(70),
  demo,
}).strict()
const languages = z.object({
  default: z.enum(['en', 'es']),
  es: localePack.optional(),
  en: localePack.optional(),
}).strict().optional()
const heritage = z.object({
  kicker: text(70),
  lead: text(280, 40),
  storyTitle: text(70),
  story: z.array(z.object({ year: text(28), title: text(48), text: text(420, 40) }).strict()).min(3).max(6),
  awardsTitle: text(70),
  awardsLead: text(280, 40),
  awards: z.array(z.object({ title: text(70), detail: text(200, 20), source: text(80).optional(), href: z.string().url().startsWith('https://').optional() }).strict()).min(3).max(8),
  archiveTitle: text(70),
  archiveLead: text(280, 40),
  archive: z.array(z.object({ image: text(300), title: text(70), caption: text(240, 20), href: z.string().url().startsWith('https://').optional() }).strict()).min(1).max(6),
  whyTitle: text(70),
  why: z.array(z.object({ title: text(42), text: text(200, 20) }).strict()).min(3).max(6),
  photos: z.object({ hero: text(300), bronx: text(300), home: text(300), detail: text(300), window: text(300) }).strict(),
  note: text(240).optional(),
}).strict()
const lineLimit = (layout: string | undefined, lines: string[], ctx: z.RefinementCtx, path: (string | number)[]) => {
  const max = layout === 'heritage' ? 42 : 26
  lines.forEach((line, index) => { if (line.replace(/\*/g, '').length > max) ctx.addIssue({ code: 'custom', path: [...path, index], message: `Use at most ${max} characters` }) })
}

/** The part of the file that is stored with the preview and drives the design. */
export const siteSchema = z.object({
  version: z.literal(1),
  edition,
  truckStudio: studioBrand,
  paintStudio,
  shopStudio: studioBrand,
  languages,
  trade: z.enum(TRADE_KEYS),
  look,
  /** Set when the uploaded logo is dark and needs a light plate behind it. */
  logoPlate: z.boolean().optional(),
  hero: z.object({
    photo: z.union([z.number().int(), z.string().max(500)]),
    lines: z.array(text(42)).min(2).max(3),
    button: text(24).optional(),
  }),
  topics: z.array(z.object({ name: z.string(), topic: z.string(), photo: z.number().int().optional() })).max(10),
  about: z.object({ title: pair(28), photo: z.number().int().optional() }),
  facts: z.array(text(34)).length(4),
  problems: z.array(z.object({ topic: z.string(), says: text(52) })).max(4),
  gallery: z.array(z.number().int()).max(9).optional(),
  beforeAfter,
  closing: text(44),
  mobile: z.boolean().optional(),
  /** A shop that is not open yet: planned services, no workshop pin, no visit block. */
  launch: z.boolean().optional(),
  demo: demo.optional(),
  heritage: heritage.optional(),
}).superRefine((site, ctx) => {
  lineLimit(site.look.layout, site.hero.lines, ctx, ['hero', 'lines'])
  if (site.look.layout === 'heritage' && !site.heritage) ctx.addIssue({ code: 'custom', path: ['heritage'], message: 'The heritage page needs its story, awards and archive' })
  if (site.look.layout !== 'heritage' && site.heritage) ctx.addIssue({ code: 'custom', path: ['heritage'], message: 'heritage is only for look.layout heritage' })
})
export type SiteConfig = z.infer<typeof siteSchema>
export type LocalePack = NonNullable<NonNullable<SiteConfig['languages']>['es']>

/** The whole file: previews/<name>.json */
export const previewFileSchema = z.object({
  edition,
  truckStudio: studioBrand,
  paintStudio,
  shopStudio: studioBrand,
  languages,
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120).optional(),
  trade: z.enum(TRADE_KEYS),
  business: z.object({
    name: text(60),
    city: text(40),
    state: z.string().regex(/^[A-Z]{2}$/, 'Two letters, like OK'),
    phone: z.string().refine((value) => value.replace(/\D/g, '').length === 10, 'Needs all 10 digits'),
    address: text(120).optional(),
    email: z.string().email().optional(),
    placeId: z.string().regex(/^ChIJ[\w-]{20,}$/, 'A Google Place ID starts with ChIJ').optional(),
    profileUrl: z.string().url().startsWith('https://www.google.com/maps/').optional(),
    instagram: z.string().url().startsWith('https://www.instagram.com/').optional(),
    rating: z.number().min(1).max(5).optional(),
    reviewCount: z.number().int().min(1).optional(),
    hours: text(300).optional(),
    /** Goes to the customer instead of the customer coming in. */
    mobile: z.boolean().optional(),
  }).strict(),
  areas: z.array(text(40)).min(2).max(10),
  look: look.extend({
    /** Path to the logo file on this computer, or a link to it. */
    logo: z.string().optional(),
    logoPlate: z.boolean().optional(),
  }).strict(),
  hero: z.object({
    photo: z.union([z.number().int(), z.string()]),
    lines: z.array(text(42)).min(2).max(3),
    text: text(200, 60),
    button: text(24).optional(),
  }).strict(),
  /** photo: only when the topic's own picture doesn't suit the page. */
  services: z.array(z.object({ topic: z.string(), name: text(34), text: text(170, 40), photo: z.number().int().optional() }).strict()).min(4).max(10),
  about: z.object({ title: pair(28), text: z.array(text(420, 80)).min(1).max(2), photo: z.number().int().optional() }).strict(),
  facts: z.array(text(34)).length(4),
  problems: z.array(z.object({ topic: z.string(), says: text(52) }).strict()).length(4),
  /** Five photos fill the grid. The first one is shown big. */
  gallery: z.array(z.number().int()).length(5).optional(),
  /** This shop's own job photos. Three or more replace the trade gallery. */
  shopPhotos: z.array(z.object({
    photo: z.string().min(3).max(500),
    title: text(40),
    tag: text(24).optional(),
  }).strict()).min(3).max(8).optional(),
  beforeAfter,
  closing: text(44),
  slogan: text(70),
  /** A shop that is not open yet: planned services, no workshop pin, no visit block. */
  launch: z.boolean().optional(),
  demo,
  /** What the request itself asked for. The script looks for both lists on the finished page. */
  brief: z.object({
    /** Words that must be readable on the page: the rating, "Sunday", what makes this shop different. */
    show: z.array(text(40)).min(1).max(10),
    /** Words that may not be on the page: services they don't do. Empty when the request names none. */
    avoid: z.array(text(40)).max(16),
  }).strict().optional(),
  /** Facts someone checked, so words like "family owned" or "certified" are allowed. Say where it came from. */
  verified: z.array(z.string()).optional(),
  /** Set only after the owner of this project agreed to a new or changed component for this preview. */
  approvedComponents: z.string().min(10).optional(),
  heritage: heritage.optional(),
}).strict().superRefine((file, ctx) => {
  lineLimit(file.look.layout, file.hero.lines, ctx, ['hero', 'lines'])
  if (file.look.layout === 'heritage' && !file.heritage) ctx.addIssue({ code: 'custom', path: ['heritage'], message: 'The heritage page needs its story, awards and archive' })
  if (file.look.layout !== 'heritage' && file.heritage) ctx.addIssue({ code: 'custom', path: ['heritage'], message: 'heritage is only for look.layout heritage' })
})
export type PreviewFile = z.infer<typeof previewFileSchema>
