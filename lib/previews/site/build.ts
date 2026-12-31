import { randomUUID } from 'crypto'
import { slugify } from '@/lib/utils/slugify'
import { applyPreviewDefaults } from '../helpers'
import type { PreviewConfig } from '../types'
import { previewFileSchema, type PreviewFile, type SiteConfig } from './spec'
import { basesFor, fontsFor, contrast, distance } from './theme'
import { SPLASH_PHOTOS } from './splash'
import { isBright, tradePreset, tradeTemplateId, TRADES, type TradePreset } from './trades'

// Everything between "a file about one shop" and "a preview in the database". No file system and no
// database in here, so the script and OPS can both use it.

export interface Finding { level: 'fix' | 'warn'; where: string; text: string }
/** Another preview, as far as the comparison needs it. `lines` holds its finished sentences. */
export interface Neighbor { slug: string; headline?: string; site?: SiteConfig; lines?: string[] }

const BANNED: Array<[RegExp, string]> = [
  [/\b(example|sample|placeholder|lorem|preview|demo)\b/i, 'Write it as the shop’s real website. No "example", "sample" or "preview".'],
  [/\b(quality (service|work|repair)|you can trust|trusted|one[- ]stop|look no further|state[- ]of[- ]the[- ]art|top[- ]notch|second to none|elevate|unleash|seamless|hassle[- ]free|peace of mind|passionate|premier|your (vehicle|car) deserves|we pride ourselves|committed to|nestled|dedicated to|expert(s|ise)?|unmatched|exceptional)\b/i, 'Every shop says this. Say something only this shop or this trade would say.'],
  [/\b(friendly (service|staff|team)|(straightforward|honest|fair|competitive|transparent|upfront) (pricing|prices)|(great|excellent|outstanding) (service|prices|customer service)|suitable|customer satisfaction|wide (range|selection|variety)|(all|for all) your \w+ needs)\b/i, 'That is how the request describes the shop, not how the shop talks. Show it: "You hear the price before we start", "Not sure what fits? Tell us what you drive".'],
  [/\b((counter|shop|phone|line)( is|’s|'s) (slammed|busy|packed|ringing)|(we’re|we're|we are) (slammed|swamped|too busy)|miss(ed)? (a |your )?calls?)\b/i, 'That belongs to the demo, not to the shop’s website. Customers shouldn’t read that the shop is too busy for them.'],
  [/\b(not provided|not available|to be confirmed|tbd|n\/a)\b/i, 'This is a gap, not a sentence. Write the real line.'],
  [/—/, 'No long dashes. Use a period or a comma.'],
]
/** Fine when true, but someone has to have checked. */
const CLAIMS: Array<[RegExp, string]> = [
  [/\b(certified|licensed|insured|bonded|accredited|award)/i, 'a licence, certificate or award'],
  [/\b(warrant(y|ies)|guarantee[ds]?|money back)\b/i, 'a warranty or guarantee'],
  [/\b(family[- ]run|[a-z]+[- ]owned)\b/i, 'who owns the shop'],
  [/\b(since (19|20)\d\d|\d+\+? years|decades|generations?)\b/i, 'how long the shop has been open'],
  [/\b(24\/7|24[- ]hours?|around the clock|open late|same[- ]day|walk[- ]ins?|by appointment|appointments? (required|only|needed))\b/i, 'hours, appointments or same-day service'],
  [/\b(best|#1|number one|top[- ]rated|5[- ]star|five[- ]star|cheapest|lowest price)\b/i, 'being the best or cheapest'],
  [/\bfree\b/i, 'something being free'],
]
/** What cleaners would have to prove, and what every one of them writes. */
const CLEANING_CLAIMS: Array<[RegExp, string]> = [
  [/\b(eco[- ]friendly|green products|non[- ]?toxic|chemical[- ]free|(pet|kid|child)[- ]safe)\b/i, 'which products they use'],
  [/\b(background[- ]check(ed|s)?|vetted|screened)\b/i, 'that the staff is checked'],
]
const CLEANING_BANNED: Array<[RegExp, string]> = [
  [/\b(sparkling|sparkles?|spotless(ly)?|pristine|squeaky|shine bright|(tailored|customized) (to|cleaning)|attention to detail|every corner|fresh and clean)\b/i, 'Every cleaner says this. Name the thing: the crumbs under the toaster, the ring around the tub, the dog hair on the stairs.'],
  [/\b(see|get) (a|your|the) price (here|now|right away|on this page|in seconds)|\bsee (a|your|the) price\b|\binstant (price|quote)\b/i, 'The page shows no price. It sends the request, and the business answers with one.'],
]
/** Claims in a text that somebody has to have checked. */
export const claimsIn = (value: string): string[] => [...CLAIMS, ...CLEANING_CLAIMS, ...Object.values<TradePreset>(TRADES).flatMap((item) => item.claims || [])].flatMap(([pattern]) => pattern.exec(value)?.[0] || [])
const GENERIC_HEADLINE = /\b(welcome to|professional|auto repair in|services? in|your trusted|affordable|reliable)\b/i

/** Typed apostrophes look cheap in big letters, so they become real ones. Links and file paths stay as they are. */
function curly<T>(value: T): T {
  if (typeof value === 'string') return (/[/\\@]/.test(value) ? value : value.replace(/(\w)'(\w)/g, '$1’$2')) as T
  if (Array.isArray(value)) return value.map(curly) as T
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, curly(item)])) as T
  return value
}

export function parsePreviewFile(raw: unknown): { file?: PreviewFile; findings: Finding[] } {
  const parsed = previewFileSchema.safeParse(raw)
  if (parsed.success) return { file: curly(parsed.data), findings: [] }
  return { findings: parsed.error.issues.map((issue) => ({ level: 'fix', where: issue.path.join('.') || 'file', text: issue.message })) }
}

const digits = (value: string) => value.replace(/\D/g, '').slice(-10)
const words = (value: string) => value.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim()

/** Reads the file the way a picky owner would. An empty list means it can go out. */
export function checkPreviewFile(file: PreviewFile, neighbors: Neighbor[] = []): Finding[] {
  const found: Finding[] = []
  const fix = (where: string, text: string) => found.push({ level: 'fix', where, text })
  const warn = (where: string, text: string) => found.push({ level: 'warn', where, text })
  const preset = tradePreset(file.trade, Boolean(file.truckStudio), Boolean(file.shopStudio))
  if (file.paintStudio && (!preset.profile.damageStudio || file.truckStudio || file.edition || file.shopStudio)) fix('paintStudio', 'Choose a body shop with a damage selector and no other studio.')
  if (file.shopStudio && (file.trade !== 'mechanic' || file.truckStudio || file.paintStudio || file.edition)) fix('shopStudio', 'Use the mechanic trade with no other studio.')
  if (file.languages?.es && file.languages.es.services.length !== file.services.length) fix('languages.es.services', 'Spanish services must match the English list.')
  if (file.languages?.en && file.languages.en.services.length !== file.services.length) fix('languages.en.services', 'English services must match the shop list.')
  if (!basesFor(isBright(preset)).includes(file.look.base)) fix('look.base', `Use one of: ${basesFor(isBright(preset)).join(', ')}`)
  if (!fontsFor(isBright(preset)).includes(file.look.font)) fix('look.font', `Use one of: ${fontsFor(isBright(preset)).join(', ')}`)
  const { palette } = file.look
  if (preset.cleaning && !palette) warn('look.palette', 'No colors of its own, so they are made from look.brand. Three chosen ones look better.')
  if (!preset.cleaning && file.look.layout) fix('look.layout', 'layout is only for cleaners')
  const playful = file.look.layout === 'splash'
  if (playful && preset.cleaning && !isBright(preset)) fix('look.layout', 'The playful page needs light backgrounds. Use split, poster or banner here.')
  if (file.look.layout === 'heritage' && (!preset.cleaning || !isBright(preset))) fix('look.layout', 'The heritage page is for a light cleaning preview.')
  if (file.look.layout === 'heritage' && !file.approvedComponents) fix('approvedComponents', 'The heritage page needs the project owner’s OK in approvedComponents.')
  if (playful && palette && Math.min(distance(file.look.brand, palette.block), distance(file.look.brand, palette.pop)) < 60) fix('look.brand', 'The playful page uses block, pop and brand as three big colors. Make brand clearly different from the other two.')
  if (palette && (file.truckStudio || file.paintStudio || file.shopStudio || file.edition)) fix('look.palette', 'This page has a design of its own. Take palette out.')
  if (palette) {
    if (!isBright(preset) && contrast(palette.paper, '#FFFFFF') < 12) fix('look.palette.paper', 'Too light for a dark page. Use a deep tone, like #101D33 or #14231F.')
    if (!isBright(preset) && distance(palette.block, palette.paper) < 60) fix('look.palette.block', 'You can’t tell the color field from the page. Use a stronger color.')
    if (isBright(preset) && contrast(palette.paper, '#FFFFFF') > 1.22) fix('look.palette.paper', 'Too dark for a page. Use a white with a touch of color, like #F6F3EC.')
    if (isBright(preset) && distance(palette.block, palette.paper) < 60) fix('look.palette.block', 'You can’t tell the big field from the page. Use a stronger color.')
    if (distance(palette.block, palette.pop) < 90) fix('look.palette.pop', 'Too close to block. The two fields need to be clearly different colors.')
  }
  const topics = preset.topics.map((item) => item.key)
  const photos = (preset.profile.gallery?.items || []).map((item) => item.image)
  const extra = preset.cleaning ? SPLASH_PHOTOS.map((item) => item.id) : []

  file.services.forEach((service, index) => { if (!topics.includes(service.topic)) fix(`services.${index}.topic`, `"${service.topic}" isn’t a topic for ${file.trade}. Use one of: ${topics.join(', ')}`) })
  file.problems.forEach((item, index) => { if (!topics.includes(item.topic)) fix(`problems.${index}.topic`, `"${item.topic}" isn’t a topic for ${file.trade}. Use one of: ${topics.join(', ')}`) })
  if (preset.trimForm) {
    const optionOf = (key: string) => preset.topics.find((item) => item.key === key)?.option
    const offered = file.services.map((item) => optionOf(item.topic))
    file.problems.forEach((item, index) => { if (optionOf(item.topic) && !offered.includes(optionOf(item.topic))) fix(`problems.${index}.topic`, `"${item.says}" asks for ${item.topic}, and that isn’t in services. Use a problem this shop really takes.`) })
  }
  if (typeof file.hero.photo === 'number' && !preset.heroes.some((item) => item.id === file.hero.photo) && !extra.includes(file.hero.photo)) fix('hero.photo', `Pick one of the checked photos: ${preset.heroes.map((item) => item.id).join(', ')}`)
  file.gallery?.forEach((id) => { if (!photos.includes(id)) fix('gallery', `${id} isn’t in the checked gallery for ${file.trade}: ${photos.join(', ')}`) })
  if (file.about.photo && !photos.includes(file.about.photo) && !extra.includes(file.about.photo) && !preset.heroes.some((item) => item.id === file.about.photo)) fix('about.photo', 'Pick a photo from the checked list')
  file.services.forEach((service, index) => { if (service.photo && !photos.includes(service.photo) && !extra.includes(service.photo)) fix(`services.${index}.photo`, 'Pick a photo from the checked list') })
  const placed = [file.hero.photo, file.about.photo, ...file.services.map((item) => item.photo)].filter((item): item is number => typeof item === 'number' && extra.includes(item))
  if (new Set(placed).size !== placed.length) fix('services', 'One of these photos is on the page twice')
  if (file.about.photo && file.about.photo === file.hero.photo) fix('about.photo', 'Same photo as the first screen')

  if (file.about.photo && file.gallery?.includes(file.about.photo)) fix('about.photo', 'The same photo is in the gallery. Take it out of one of them.')
  if (typeof file.hero.photo === 'number' && file.gallery?.includes(file.hero.photo)) fix('gallery', 'The first screen already shows one of these photos')

  if (new Set(file.services.map((item) => words(item.name))).size !== file.services.length) fix('services', 'Two services have the same name')
  if (new Set(file.services.map((item) => words(item.text))).size !== file.services.length) fix('services', 'Two services have the same text')
  if (new Set(file.services.map((item) => item.topic)).size !== file.services.length) warn('services', 'Two services use the same topic, so they may share a photo')
  if (file.services.length > 8) warn('services', 'Six cards show, the rest become small buttons. Put the six best first, and drop the filler.')
  if (new Set(file.problems.map((item) => words(item.says))).size !== 4) fix('problems', 'Each problem needs its own words')

  const headline = file.hero.lines.join(' ')
  const accents = headline.match(/\*[^*]+\*/g) || []
  if (file.hero.lines.some((line) => (line.match(/\*/g) || []).length % 2)) fix('hero.lines', 'A *highlight* has to start and end on the same line')
  if (accents.length !== 1) fix('hero.lines', `Put stars around one part of one line, like "Then *wash it.*" (found ${accents.length})`)
  if (GENERIC_HEADLINE.test(headline)) fix('hero.lines', 'This headline fits any shop. Say what their customer would say or feel.')
  if (/^(need|looking for|get|call|we|our|your)\b/i.test(headline.replace(/\*/g, ''))) warn('hero.lines', 'This starts like an ad. The best ones sound like the customer ("It was fine yesterday.") or say the one thing only this shop can say.')
  if (words(headline).includes(words(file.business.name))) warn('hero.lines', 'The name is already in the logo. Use the headline for the idea.')

  if (!file.look.logo && !file.look.wordmark) fix('look', 'Add the real logo, or a wordmark when there is no logo online')
  const { wordmark } = file.look
  if (wordmark && !file.look.logo) {
    const missing = words(file.business.name).split(' ').filter((word) => word.length > 3 && !/^(llc|inc|corp|company)$/.test(word) && !words(`${wordmark.top} ${wordmark.bottom || ''}`).includes(word))
    if (missing.length) warn('look.wordmark', `The sign leaves out "${missing.join(' ')}" from the name. Spell the whole name if it fits.`)
  }
  for (const word of file.brief?.show || []) if (/^(friendly|straightforward|honest|quality|professional|reliable|helpful|affordable|fair)\b/i.test(word)) fix('brief.show', `"${word}" is an opinion. List facts a customer can check, and show the rest in how you write.`)
  if (file.business.address && !file.business.address.toLowerCase().includes(file.business.city.toLowerCase())) warn('business.address', 'The address doesn’t mention the city')
  if (!file.business.address && !file.business.mobile) warn('business', 'No address. Set mobile: true if they go to the customer.')
  if (!file.business.placeId) warn('business.placeId', 'No Google Place ID, so the map and review links are a search instead of their profile')
  if (!file.areas.some((area) => words(area) === words(file.business.city))) fix('areas', 'Put the shop’s own city in the list')
  if (/^(\d)\1+$/.test(digits(file.business.phone))) fix('business.phone', 'That isn’t a real number')

  if (!file.business.rating || !file.business.reviewCount) warn('business.rating', 'No rating on the page. If the request gives stars and number of reviews, put them in as they are. The request wins over directories.')
  if (!file.business.hours) warn('business.hours', 'No hours. If the request gives them, put them in.')

  const verified = (file.verified || []).join(' ')
  const visible: Array<[string, string]> = [
    ['hero.lines', headline], ['hero.text', file.hero.text], ['hero.button', file.hero.button || ''],
    ...file.services.flatMap((item, index): Array<[string, string]> => [[`services.${index}.name`, item.name], [`services.${index}.text`, item.text]]),
    ['about.title', file.about.title.join(' ')], ...file.about.text.map((item, index): [string, string] => [`about.text.${index}`, item]),
    ...file.facts.map((item, index): [string, string] => [`facts.${index}`, item]), ...file.problems.map((item, index): [string, string] => [`problems.${index}`, item.says]),
    ['closing', file.closing], ['slogan', file.slogan], ['demo', Object.values(file.demo).join(' ')],
  ]
  if (file.heritage) {
    visible.push(
      ['heritage.kicker', file.heritage.kicker], ['heritage.lead', file.heritage.lead], ['heritage.storyTitle', file.heritage.storyTitle],
      ['heritage.awardsTitle', file.heritage.awardsTitle], ['heritage.awardsLead', file.heritage.awardsLead],
      ['heritage.archiveTitle', file.heritage.archiveTitle], ['heritage.archiveLead', file.heritage.archiveLead],
      ['heritage.whyTitle', file.heritage.whyTitle], ['heritage.note', file.heritage.note || ''],
    )
    file.heritage.story.forEach((item, index) => visible.push([`heritage.story.${index}.title`, item.title], [`heritage.story.${index}.text`, item.text]))
    file.heritage.awards.forEach((item, index) => visible.push([`heritage.awards.${index}.title`, item.title], [`heritage.awards.${index}.detail`, item.detail]))
    file.heritage.archive.forEach((item, index) => visible.push([`heritage.archive.${index}.title`, item.title], [`heritage.archive.${index}.caption`, item.caption]))
    file.heritage.why.forEach((item, index) => visible.push([`heritage.why.${index}.title`, item.title], [`heritage.why.${index}.text`, item.text]))
  }
  for (const [where, value] of visible) {
    // Their own name may contain one of these words ("Premier Auto").
    const named = value.replace(new RegExp(file.business.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '')
    // "Seamless" is a kind of gutter, not a compliment.
    const text = file.trade === 'gutters' ? named.replace(/seamless/gi, '') : named
    for (const [pattern, why] of preset.cleaning ? [...BANNED, ...CLEANING_BANNED] : BANNED) { const hit = pattern.exec(text); if (hit) fix(where, `"${hit[0]}": ${why}`) }
    for (const [pattern, what] of [...CLAIMS, ...(preset.cleaning ? CLEANING_CLAIMS : []), ...(preset.claims || [])]) {
      const hit = pattern.exec(text)
      if (hit && !new RegExp(hit[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(verified)) fix(where, `"${hit[0]}" claims ${what}. Take it out, or add it to "verified" with where you read it.`)
    }
  }

  for (const word of file.brief?.avoid || []) for (const [where, value] of visible) if (value.toLowerCase().includes(word.toLowerCase())) fix(where, `The request says to leave out "${word}"`)

  const slug = previewSlug(file)
  for (const other of neighbors) {
    if (other.slug === slug) continue
    if (other.headline && words(other.headline) === words(headline)) fix('hero.lines', `${other.slug} already has this headline`)
    const taken = new Set((other.lines || []).map(words))
    for (const [where, value] of visible) if (words(value).split(' ').length > 3 && taken.has(words(value))) fix(where, `Copied from ${other.slug}. Write this shop’s own line.`)
    const site = other.site
    if (!site || site.trade !== file.trade) continue
    file.problems.forEach((item, index) => { if (site.problems.some((said) => words(said.says) === words(item.says))) fix(`problems.${index}`, `${other.slug} already says this. Write this shop’s own line.`) })
    const block = palette?.block || file.look.brand, theirs = site.look.palette?.block || site.look.brand
    const pop = palette?.pop, theirPop = site.look.palette?.pop
    // A playful page and a classic one never look alike. Two playful ones share five color sets, so that is a hint and not a stop.
    const theirsPlayful = site.look.layout === 'splash'
    if (playful !== theirsPlayful) continue
    if (playful) { if (distance(block, theirs) < 45) warn('look.palette', `${other.slug} is playful in the same colors. Fine in another town, otherwise take another set.`); continue }
    if (pop && theirPop && distance(block, theirs) < 45 && distance(pop, theirPop) < 45) fix('look.palette', `${other.slug} has nearly the same two colors. Change block or pop.`)
    const alike = preset.cleaning || (pop && theirPop) ? distance(block, theirs) < 45 : site.look.base === file.look.base
    if (site.hero.photo === file.hero.photo && alike) fix('look', `${other.slug} is the same trade with the same photo and background. Change one of them.`)
    else if (site.hero.photo === file.hero.photo) warn('hero.photo', `${other.slug} opens with the same photo`)
  }
  return found
}

/** Every sentence of a file, to compare new files with. */
export const sentencesOf = (file: PreviewFile): string[] => [
  file.hero.lines.join(' '), file.hero.text, ...file.services.map((item) => item.text), ...file.about.text, ...file.problems.map((item) => item.says), file.closing, file.slogan, file.demo.request, file.demo.question, file.demo.reply,
]

export const previewSlug = (file: Pick<PreviewFile, 'business'> & { slug?: string }) => file.slug || slugify(file.business.name, file.business.city, file.business.state)

export interface BuildOptions {
  /** From the preview that is being updated, so its link and its numbers carry on. */
  slug?: string
  attributionId?: string
  logoUrl?: string
  heroUrl?: string
  galleryImages?: Array<{ url: string; alt: string; caption?: string; category?: string; beforeAfter?: { before: string; after: string } }>
  beforeAfter?: Array<{ before: number | string; after: number | string; label: string }>
}

export function buildPreviewConfig(file: PreviewFile, options: BuildOptions = {}): PreviewConfig {
  const preset = tradePreset(file.trade, Boolean(file.truckStudio), Boolean(file.shopStudio))
  const { business, look } = file
  const headline = file.hero.lines.join(' ').replace(/\*/g, '')
  const place = `${business.name} ${business.city} ${business.state}`
  return applyPreviewDefaults({
    mode: 'preview',
    attributionId: options.attributionId || randomUUID(),
    slug: options.slug || previewSlug(file),
    niche: preset.cleaning ? 'cleaning' : 'auto-repair',
    templateId: tradeTemplateId(file.trade),
    business: { name: business.name, city: business.city, state: business.state, phone: business.phone, address: business.address, email: business.email, website: business.instagram },
    placeId: business.placeId,
    hours: business.hours,
    googleBusinessProfile: {
      placeId: business.placeId,
      primaryCategory: file.edition ? 'Vehicle manufacturer' : preset.category,
      rating: business.rating,
      reviewCount: business.reviewCount,
      profileUrl: business.profileUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}${business.placeId ? `&query_place_id=${business.placeId}` : ''}`,
    },
    offer: { shortText: file.edition ? file.hero.button || 'Configure your truck' : preset.profile.ai.offer },
    branding: { primaryColor: look.brand, accentColor: look.brand, logoUrl: options.logoUrl, logoAlt: business.name },
    hero: { headline, subheadline: file.hero.text },
    services: file.services.map(({ name, text }) => ({ name, description: text })),
    areasServed: file.areas,
    gallery: options.galleryImages?.length ? { images: options.galleryImages, showBeforeAfter: Boolean(options.galleryImages.some((item) => item.beforeAfter)) } : undefined,
    sampleReviews: [],
    about: { story: file.about.text.join('\n\n') },
    content: { footerTagline: file.slogan },
    features: { mobileService: Boolean(business.mobile), insuranceHelp: false, showReviews: !file.edition && !file.launch && Boolean(business.rating || business.reviewCount), enableChat: true },
    site: {
      version: 1,
      edition: file.edition,
      truckStudio: file.truckStudio,
      paintStudio: file.paintStudio,
      shopStudio: file.shopStudio,
      languages: file.languages,
      trade: file.trade,
      look: { base: look.base, brand: look.brand, font: look.font, palette: look.palette, layout: look.layout, wordmark: options.logoUrl ? undefined : look.wordmark },
      logoPlate: look.logoPlate,
      hero: { photo: options.heroUrl || file.hero.photo, lines: file.hero.lines, button: file.hero.button },
      topics: file.services.map(({ name, topic, photo }) => (photo ? { name, topic, photo } : { name, topic })),
      about: { title: file.about.title, photo: file.about.photo },
      facts: file.facts,
      problems: file.problems,
      gallery: file.gallery,
      beforeAfter: options.beforeAfter || file.beforeAfter,
      closing: file.closing,
      mobile: business.mobile,
      launch: file.launch,
      demo: file.demo,
      heritage: file.heritage,
    },
  } satisfies Partial<PreviewConfig>)
}
