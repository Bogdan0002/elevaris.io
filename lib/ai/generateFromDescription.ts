import OpenAI from 'openai'
import { z } from 'zod'
import type { BusinessNiche, CleaningCategory, CleaningProfile, GoogleBusinessProfile, ServiceItem } from '@/lib/previews/types'
import { getColorPalettes } from '@/lib/previews/niche-defaults'
import { CLEANING_CATEGORIES, inferCleaningProfile } from '@/lib/previews/cleaning-presentation'
import { AUTO_GOOGLE_CATEGORIES, autoCategoryFromText } from '@/lib/previews/auto-presentation'
import { CLEAN_GOOGLE_CATEGORIES, CLEAN_GOOGLE_CATEGORY_LABELS, cleanCategoryFromText } from '@/lib/previews/clean-presentation'
import { specialtyProfileFor, type SpecialtyProfile } from '@/lib/previews/specialty'

function getOpenAIClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('Missing OPENAI_API_KEY environment variable.')
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
}

export interface CompanyDescription {
  description: string
  placeId?: string
  niche?: BusinessNiche
  templateId?: string
}

export interface StructuredCompanyData {
  niche: BusinessNiche
  business: {
    name: string
    city: string
    state: string
    phone: string
    email?: string
    website?: string
    address?: string
  }
  offer: {
    shortText: string
    badge?: string
  }
  branding: {
    primaryColor: string
    accentColor: string
  }
  services: ServiceItem[]
  areasServed: string[]
  hours?: string
  sampleReviews?: Array<{
    name: string
    text: string
    stars: number
    service?: string
    kind: 'genuine' | 'illustrative'
    source: 'google' | 'operator' | 'unknown'
  }>
  heroHeadline?: string
  heroSubheadline?: string
  aboutStory?: string
  features?: { mobileService?: boolean; insuranceHelp?: boolean }
  whyUsReasons?: Array<{
    title: string
    description: string
    highlight?: string
  }>
  cleaningProfile?: CleaningProfile
  googleBusinessProfile?: GoogleBusinessProfile
}

const categorySchema = z.enum(CLEANING_CATEGORIES as [CleaningCategory, ...CleaningCategory[]])

const aiSchema = z.object({
  primaryCategory: categorySchema,
  secondaryCategories: z.array(categorySchema).max(6).default([]),
  audience: z.enum(['residential', 'commercial', 'mixed']),
  environment: z.enum(['interior', 'exterior', 'specialized']),
  googleCategory: z.string().max(120).default(''),
  business: z.object({
    name: z.string().min(1).max(200),
    city: z.string().max(100).default(''),
    state: z.string().max(32).default(''),
    phone: z.string().max(30).default(''),
    email: z.string().max(200).optional().or(z.literal('')),
    website: z.string().max(300).optional().or(z.literal('')),
    address: z.string().max(200).optional().or(z.literal('')),
  }),
  google: z.object({
    placeId: z.string().max(200).optional().or(z.literal('')),
    rating: z.coerce.number().min(1).max(5).optional(),
    reviewCount: z.coerce.number().min(0).max(1000000).optional(),
    primaryCategory: z.string().max(120).optional().or(z.literal('')),
    hours: z.string().max(300).optional().or(z.literal('')),
  }).optional(),
  services: z.array(z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(500).default(''),
  })).max(8).default([]),
  areasServed: z.array(z.string().min(1).max(80)).max(15).default([]),
  hours: z.string().max(300).optional().or(z.literal('')),
  reviews: z.array(z.object({
    name: z.string().min(1).max(100),
    text: z.string().min(1).max(1000),
    stars: z.coerce.number().min(1).max(5),
    source: z.enum(['google', 'operator']).default('google'),
  })).max(8).default([]),
  heroHeadline: z.string().max(120).default(''),
  heroSubheadline: z.string().max(280).default(''),
  aboutParagraphs: z.array(z.string().max(600)).max(2).default([]),
  offerText: z.string().max(160).optional().or(z.literal('')),
})

/** Parse AI numeric fields that often arrive as "", "4.9", or null. */
function coerceOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed || /^(n\/a|na|none|null|unknown|-)$/i.test(trimmed)) return undefined
    const parsed = Number(trimmed)
    if (Number.isFinite(parsed)) return parsed
    const leading = trimmed.match(/^\d+(\.\d+)?/)
    return leading ? Number(leading[0]) : undefined
  }
  return undefined
}

/** Drop empty placeholder rows the model often copies from the example JSON. */
function sanitizeAiDraft(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  const data = { ...(raw as Record<string, unknown>) }

  if (data.services && Array.isArray(data.services)) {
    data.services = data.services.filter((service) => {
      if (!service || typeof service !== 'object') return false
      const name = String((service as { name?: unknown }).name || '').trim()
      return name.length > 0
    })
  }

  if (data.reviews && Array.isArray(data.reviews)) {
    data.reviews = data.reviews
      .map((review) => {
        if (!review || typeof review !== 'object') return null
        const item = { ...(review as Record<string, unknown>) }
        item.name = item.name || item.reviewer || item.author
        item.text = item.text || item.review || item.quote
        const stars = coerceOptionalNumber(item.stars ?? item.rating)
        item.stars = stars === undefined ? 5 : stars
        return item
      })
      .filter((review) => {
        if (!review) return false
        const name = String(review.name || '').trim()
        const text = String(review.text || '').trim()
        return name.length > 0 && text.length > 0
      })
  }

  if (data.areasServed && Array.isArray(data.areasServed)) {
    data.areasServed = data.areasServed
      .map((area) => String(area || '').trim())
      .filter((area) => area.length > 0)
  }

  if (data.secondaryCategories && Array.isArray(data.secondaryCategories)) {
    data.secondaryCategories = data.secondaryCategories.filter(Boolean)
  }

  if (data.aboutParagraphs && Array.isArray(data.aboutParagraphs)) {
    data.aboutParagraphs = data.aboutParagraphs
      .map((paragraph) => String(paragraph || '').replace(/\s+/g, ' ').trim())
      .filter((paragraph) => paragraph.length > 0)
  }

  if (data.google && typeof data.google === 'object' && !Array.isArray(data.google)) {
    const google = { ...(data.google as Record<string, unknown>) }
    const rating = coerceOptionalNumber(google.rating)
    const reviewCount = coerceOptionalNumber(google.reviewCount)
    if (rating === undefined) delete google.rating
    else google.rating = rating
    if (reviewCount === undefined) delete google.reviewCount
    else google.reviewCount = reviewCount
    data.google = google
  }

  if (typeof data.heroHeadline === 'string') data.heroHeadline = data.heroHeadline.trim()
  if (typeof data.heroSubheadline === 'string') data.heroSubheadline = data.heroSubheadline.trim()
  if (typeof data.offerText === 'string' && !data.offerText.trim()) delete data.offerText

  return data
}

function fallbackHeadline(name: string, city: string, category: CleaningCategory): string {
  const serviceLabel = category.replace(/-/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())
  if (city) return `${serviceLabel} in ${city}`.slice(0, 120)
  if (name) return `${name}`.slice(0, 120)
  return 'Local Cleaning Services'
}

function fallbackSubheadline(city: string): string {
  return city
    ? `Request a free quote for cleaning services around ${city}.`
    : 'Request a free quote for cleaning services in your area.'
}

function wordCount(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length
}

function normalizeAbout(paragraphs: string[]): string {
  const cleaned = paragraphs.map((part) => part.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 2)
  const words = cleaned.join(' ').split(/\s+/).filter(Boolean).slice(0, 100)
  const usable = words.length >= 40 ? words : [
    ...words,
    ...'Give us a call or send a quick request, and we will get back to you with a quote that fits your property.'.split(' '),
  ].slice(0, 70)
  const midpoint = Math.max(20, Math.ceil(usable.length / 2))
  return [usable.slice(0, midpoint).join(' '), usable.slice(midpoint).join(' ')].filter(Boolean).join('\n\n')
}

function stateCode(value: string): string {
  const match = value.toUpperCase().match(/\b[A-Z]{2}\b/)
  return match?.[0] || ''
}

function validateHexColor(color?: string): string | null {
  if (!color) return null
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color) ? color : null
}

const autoAiSchema = aiSchema
  .omit({ primaryCategory: true, secondaryCategories: true, audience: true, environment: true })
  .extend({
    googleCategory: z.string().max(120).default(''),
    mobileService: z.boolean().optional(),
    insuranceHelp: z.boolean().optional(),
  })

const AUTO_CATEGORY_LABELS = Object.values(AUTO_GOOGLE_CATEGORIES).flat()

function parseDraft<T extends z.ZodTypeAny>(schema: T, content: string | null | undefined): z.infer<T> {
  if (!content) throw new Error('No content generated from OpenAI')
  let rawJson: unknown
  try {
    rawJson = JSON.parse(content)
  } catch {
    throw new Error('Generated draft was not valid JSON. Try again.')
  }
  const parsed = schema.safeParse(sanitizeAiDraft(rawJson))
  if (!parsed.success) {
    const details = parsed.error.issues.slice(0, 4).map((issue) => {
      const path = issue.path.length ? issue.path.join('.') : 'root'
      return `${path}: ${issue.message}`
    }).join('; ')
    throw new Error(`Generated draft failed validation: ${details}`)
  }
  return parsed.data
}

async function requestDraft(system: string, prompt: string, temperature: number): Promise<string | null | undefined> {
  const completion = await getOpenAIClient().chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: prompt },
    ],
    response_format: { type: 'json_object' },
    temperature,
    max_tokens: 1800,
  })
  return completion.choices[0]?.message?.content
}

interface ShopDraftProfile {
  subject: string
  categories: string[]
  fallbackCategory: (text: string) => string
  serviceRules: string
  headlineRules: string
  example: string
  offer: string
  colors?: { primary: string; accent: string }
  extractFlags?: boolean
}

const AUTO_PROFILE: ShopDraftProfile = {
  subject: 'auto repair shop',
  categories: AUTO_CATEGORY_LABELS,
  fallbackCategory: (text) => AUTO_GOOGLE_CATEGORIES[autoCategoryFromText(text)][0],
  serviceRules: '- services: 3 to 8 items, named the way drivers search (e.g. "Brake Repair", "Check Engine Diagnostics", "Transmission Repair", "A/C Repair", "Oil Change"). Use services named in the notes first. For a general mechanic or auto repair shop with fewer than 3 named services, you may add standard core services (Check Engine Diagnostics, Brake Repair, Oil Change, Scheduled Maintenance). For a specialty shop, only add services within that specialty. Each description is one short, plain sentence about what the service fixes, no invented guarantees.',
  headlineRules: '- heroHeadline: short and punchy, under 7 words, service plus city, e.g. "Auto Repair in Mesa, Done Right" or "Brake Repair in Tulsa". heroSubheadline: one sentence under 22 words speaking to a driver with a problem car.',
  example: `{
  "googleCategory": "Auto repair shop",
  "business": { "name": "Ace Auto Repair", "city": "Mesa", "state": "AZ", "phone": "", "email": "", "website": "", "address": "" },
  "google": { "placeId": "", "rating": 4.8, "reviewCount": 120, "primaryCategory": "Auto repair shop", "hours": "" },
  "services": [{ "name": "Brake Repair", "description": "Pads, rotors, and calipers checked and replaced when worn." }],
  "areasServed": ["Mesa"],
  "hours": "",
  "reviews": [],
  "heroHeadline": "Auto Repair in Mesa, Done Right",
  "heroSubheadline": "Tell us what your car is doing. We find the cause and quote it before we start.",
  "aboutParagraphs": ["We fix cars and trucks for drivers around Mesa.", "Call or book online and we will get you back on the road."],
  "offerText": ""
}`,
  offer: 'Book online and get a clear estimate before any work',
}

const TIRE_CATEGORY_LABELS = ['Tire shop', 'Used tire shop', 'Wheel store', 'Tire repair shop', 'Wheel alignment service']

const TIRE_PROFILE: ShopDraftProfile = {
  subject: 'tire and wheel shop',
  categories: TIRE_CATEGORY_LABELS,
  fallbackCategory: (text) => (/used/i.test(text) ? 'Used tire shop' : /wheel|rim/i.test(text) && !/tire/i.test(text) ? 'Wheel store' : 'Tire shop'),
  serviceRules: '- services: 4 to 8 items, named the way drivers search (e.g. "New Tires", "Used Tires", "Custom Wheels & Rims", "Tire Mounting & Balancing", "Flat Tire Repair", "Tire Rotation", "Tire & Wheel Packages", "Brake Service"). Use services named in the notes first and merge near-duplicates (e.g. mounting + installation, flat repair + puncture patching). Only add a service that is not named when it is standard for every tire shop (mounting & balancing, flat repair). Never add used tires, wheels, brakes or alignment unless the notes mention them. Each description is one short, plain sentence, no invented guarantees or brands.',
  headlineRules: '- heroHeadline: short and bold, under 7 words, tires/wheels plus city, e.g. "Tires & Wheels in Sulphur, LA" or "New & Used Tires in Tulsa". heroSubheadline: one sentence under 24 words that speaks to both a driver with a tire problem and one who wants a wheel upgrade. Mention same-day installation only when the notes say so.',
  example: `{
  "googleCategory": "Tire shop",
  "business": { "name": "Main Street Tire & Wheel", "city": "Tulsa", "state": "OK", "phone": "", "email": "", "website": "", "address": "" },
  "google": { "placeId": "", "rating": 4.7, "reviewCount": 80, "primaryCategory": "Tire shop", "hours": "" },
  "services": [{ "name": "Used Tires", "description": "Affordable used tires in popular sizes for cars, trucks and SUVs." }],
  "areasServed": ["Tulsa"],
  "hours": "",
  "reviews": [],
  "heroHeadline": "New & Used Tires in Tulsa",
  "heroSubheadline": "Flat, worn or ready for new wheels? Tell us your vehicle and tire size and we quote it fast.",
  "aboutParagraphs": ["We sell and install tires and wheels for drivers around Tulsa.", "Call or send a quote request and we will find a set that fits your vehicle and budget."],
  "offerText": ""
}`,
  offer: 'Tell us your vehicle and tire size for a fast quote',
  colors: { primary: '#E3262F', accent: '#D4D4D8' },
}

async function generateAutoRepairDraft(description: string, placeId?: string, profile: ShopDraftProfile = AUTO_PROFILE): Promise<StructuredCompanyData> {
  const prompt = `Extract a ${profile.subject} website draft from the notes below. Return JSON only.

NOTES:
${description}
${placeId ? `KNOWN PLACE ID: ${placeId}` : ''}

Rules:
- googleCategory: the single best Google Business category, exactly one of: ${profile.categories.join(', ')}.
- Extract the business name, city, state abbreviation, phone, email, website, and street address only when present. Keep the business name, phone and address exactly as written. Use empty strings when missing. Never invent a phone number, email, address, discount, warranty, certification (ASE etc.), years in business, or customer count.
${profile.serviceRules}
- areasServed: only cities or neighborhoods named in the notes. Include the primary city when known. Use [] when none are named.
- hours: only when stated.
- reviews: extract every customer review quoted in the notes, in any format (e.g. "Carlos L. - 5 stars - Great work"). Each item is { "name", "stars", "text", "source" }. Keep the reviewer name and wording as written. If none are quoted, return []. Never invent reviewer names or quotes. Mark source as "google" when the note says the reviews are from Google.
- google.rating and google.reviewCount only when numeric values are present.
${profile.headlineRules}
- aboutParagraphs: exactly two short paragraphs totaling 50 to 90 words, in the owner's voice ("we", "you"). No invented facts.
- Voice: plain, confident, local. Avoid "solutions", "elevate", "unparalleled", "tailored", "meticulous", "state-of-the-art", "top-notch".
- offerText: only if the notes state a real promotion. Otherwise omit it.
${profile.extractFlags ? '- mobileService: true only when the notes say the business comes to the customer (mobile or on-site service). Otherwise false.\n- insuranceHelp: true only when the notes say the business works with insurance or helps with claims. Otherwise false.\n' : ''}
Return this shape (use empty arrays, not placeholder objects):
${profile.example}`

  const content = await requestDraft(
    `You extract factual website drafts for a ${profile.subject}. Return valid JSON only. Do not invent reviews, ratings, discounts, warranties, or credentials. Prefer empty arrays over placeholder objects with blank strings.`,
    prompt,
    0.3,
  )
  const generated = parseDraft(autoAiSchema, content)
  const businessName = generated.business.name.trim()
  if (!businessName) {
    throw new Error('Generated draft was missing the business name. Add the shop name in the description and try again.')
  }
  const city = generated.business.city.trim()
  const googleCategory = profile.categories.find(
    (label) => label.toLowerCase() === (generated.googleCategory || '').trim().toLowerCase(),
  ) || profile.fallbackCategory(generated.googleCategory || generated.google?.primaryCategory || businessName)
  const colors = profile.colors || getColorPalettes('auto-repair')[0] || { primary: '#E5322D', accent: '#FBBF24' }
  const areas = Array.from(new Set(generated.areasServed.map((area) => area.trim()).filter(Boolean)))
  if (city && !areas.some((area) => area.toLowerCase() === city.toLowerCase())) areas.unshift(city)
  if (areas.length === 1) areas.push(`${areas[0]} area`)

  const rating = generated.google?.rating
  const googlePlaceId = (placeId || generated.google?.placeId || '').trim() || undefined
  const about = generated.aboutParagraphs.map((part) => part.trim()).filter(Boolean).slice(0, 2)

  return {
    niche: 'auto-repair',
    business: {
      name: businessName,
      city,
      state: stateCode(generated.business.state),
      phone: generated.business.phone.trim(),
      email: generated.business.email?.includes('@') ? generated.business.email : undefined,
      website: generated.business.website?.startsWith('http') ? generated.business.website : undefined,
      address: generated.business.address?.trim() || undefined,
    },
    offer: { shortText: generated.offerText?.trim() || profile.offer },
    branding: {
      primaryColor: validateHexColor(colors.primary) || '#E5322D',
      accentColor: validateHexColor(colors.accent) || '#FBBF24',
    },
    services: generated.services.filter((service) => service.name.trim()),
    areasServed: areas.length ? areas.slice(0, 15) : ['Local area', 'Nearby communities'],
    hours: (generated.hours || generated.google?.hours || '').trim() || undefined,
    sampleReviews: generated.reviews.map((review) => ({ ...review, kind: 'genuine' as const })),
    heroHeadline: generated.heroHeadline.trim().length >= 4 ? generated.heroHeadline.trim() : undefined,
    heroSubheadline: generated.heroSubheadline.trim().length >= 8 ? generated.heroSubheadline.trim() : undefined,
    aboutStory: about.length ? about.join('\n\n') : undefined,
    googleBusinessProfile: {
      placeId: googlePlaceId,
      rating: typeof rating === 'number' && rating >= 4 ? rating : undefined,
      reviewCount: generated.google?.reviewCount,
      primaryCategory: googleCategory,
    },
    features: profile.extractFlags ? { mobileService: generated.mobileService === true, insuranceHelp: generated.insuranceHelp === true } : undefined,
  }
}

function specialtyDraftProfile(profile: SpecialtyProfile): ShopDraftProfile {
  return {
    ...profile.ai,
    fallbackCategory: () => profile.ai.categories[0],
    colors: { primary: profile.theme.brand, accent: profile.theme.accent },
    extractFlags: true,
  }
}

export async function generateFromDescription(input: CompanyDescription): Promise<StructuredCompanyData> {
  const description = input.description.trim().slice(0, 8000)
  if (description.length < 20) {
    throw new Error('Add a longer company description before generating.')
  }

  if (input.templateId === 'tire-wheel-v1') return generateAutoRepairDraft(description, input.placeId, TIRE_PROFILE)
  const specialty = specialtyProfileFor(input.templateId)
  if (specialty) return generateAutoRepairDraft(description, input.placeId, specialtyDraftProfile(specialty))
  if (input.niche === 'auto-repair') return generateAutoRepairDraft(description, input.placeId)

  const prompt = `Extract a cleaning-business website draft from the notes below. Return JSON only.

NOTES:
${description}
${input.placeId ? `KNOWN PLACE ID: ${input.placeId}` : ''}

Rules:
- googleCategory: the single best Google Business category, exactly one of: ${CLEAN_GOOGLE_CATEGORY_LABELS.join(', ')}. Use the category stated in the notes when there is one.
- Classify primaryCategory as one of: ${CLEANING_CATEGORIES.join(', ')}.
- Add secondaryCategories only when the notes clearly support them.
- audience is residential, commercial, or mixed. environment is interior, exterior, or specialized.
- Extract the business name, city, state abbreviation, phone, email, website, and street address only when present. Use empty strings when missing. Never invent a phone number, email, address, discount, guarantee, certification, insurance, years in business, or customer count.
- services: 3 to 8 items, named the way customers search (e.g. "Deep Cleaning", "Carpet Cleaning", "Driveway Pressure Washing", "Dryer Vent Cleaning", "Wash & Fold"). Use services named in the notes first. If fewer than 3 are named, you may add standard core services for that exact category only (e.g. a carpet cleaner: Carpet Cleaning, Upholstery Cleaning, Pet Stain & Odor Removal). Each description is one short, plain sentence about what the service covers, with no invented guarantees.
- areasServed: only cities or neighborhoods named in the notes. Include the primary city when known. Use [] when none are named — never include empty strings.
- hours: only when stated. Otherwise omit or use "".
- reviews: extract every customer review quoted in the notes, in any format (e.g. "Maria G. - 5 stars - Spotless kitchen"). Each item is { "name", "stars", "text", "source" }. Keep the reviewer name and wording as written. If none are quoted, return []. Never invent reviewer names or quotes. Mark source as "google" only when the note says the reviews are from Google.
- google.rating and google.reviewCount only when numeric values are present. Omit fields you do not know.
- heroHeadline: short and specific, under 7 words, service plus city, e.g. "Air Duct Cleaning in Kansas City" or "A Spotless Home in Austin". heroSubheadline: one sentence under 22 words, speaking to the customer's problem.
- aboutParagraphs: exactly two short paragraphs totaling 60 to 100 words. No invented facts.
- Voice: write like the owner of a small local business talking to a neighbor. Plain, warm, specific words. Use "we" and "you". Title Case for headlines and service names.
- Avoid filler and template language such as "solutions", "transform your space", "elevate", "unparalleled", "tailored to your needs", "system-focused", "scoped", "listed services", "meticulous", or "every space tells a story".
- offerText: only if the notes state a real promotion. Otherwise omit it.

Return this shape (use empty arrays, not empty placeholder objects):
{
  "primaryCategory": "residential-cleaning",
  "secondaryCategories": [],
  "audience": "residential",
  "environment": "interior",
  "googleCategory": "House cleaning service",
  "business": { "name": "Acme Cleaning", "city": "Austin", "state": "TX", "phone": "", "email": "", "website": "", "address": "" },
  "google": { "placeId": "", "rating": 4.9, "reviewCount": 48, "primaryCategory": "House cleaning service", "hours": "" },
  "services": [{ "name": "House Cleaning", "description": "Recurring residential cleaning." }],
  "areasServed": ["Austin"],
  "hours": "",
  "reviews": [],
  "heroHeadline": "House Cleaning in Austin",
  "heroSubheadline": "Friendly local cleaning for homes around Austin.",
  "aboutParagraphs": ["We clean homes in Austin with clear scheduling and careful attention.", "Call or send a request and we will get back with a quote."],
  "offerText": ""
}`

  const content = await requestDraft(
    'You extract factual website drafts for cleaning businesses. Return valid JSON only. Do not invent reviews, ratings, discounts, credentials, or services. Prefer empty arrays over placeholder objects with blank strings.',
    prompt,
    0.2,
  )
  const generated = parseDraft(aiSchema, content)
  const colors = getColorPalettes('cleaning')[0] || { primary: '#0EA5E9', accent: '#10B981' }
  const businessName = generated.business.name.trim()
  if (!businessName) {
    throw new Error('Generated draft was missing the business name. Add the company name in the description and try again.')
  }
  const city = generated.business.city.trim()
  const services = generated.services.filter((service) => service.name.trim())
  const areas = Array.from(new Set(generated.areasServed.map((area) => area.trim()).filter(Boolean)))
  if (city && !areas.some((area) => area.toLowerCase() === city.toLowerCase())) areas.unshift(city)
  if (areas.length === 1) areas.push(`${areas[0]} area`)

  const profile: CleaningProfile = inferCleaningProfile({
    business: { name: businessName, city, state: stateCode(generated.business.state), phone: generated.business.phone },
    services,
    cleaningProfile: {
      primaryCategory: generated.primaryCategory,
      secondaryCategories: generated.secondaryCategories,
      audience: generated.audience,
      environment: generated.environment,
      assetCollection: generated.primaryCategory,
    },
  })

  const rating = generated.google?.rating
  const googlePlaceId = (input.placeId || generated.google?.placeId || '').trim() || undefined
  const statedCategory = [generated.googleCategory, generated.google?.primaryCategory]
    .map((value) => (value || '').trim().toLowerCase())
    .map((value) => CLEAN_GOOGLE_CATEGORY_LABELS.find((label) => label.toLowerCase() === value))
    .find(Boolean)
  const inferredCategory = cleanCategoryFromText(generated.google?.primaryCategory || '')
    || cleanCategoryFromText(businessName)
    || cleanCategoryFromText(services.map((service) => service.name).join(' '))
  const googleBusinessProfile: GoogleBusinessProfile = {
    placeId: googlePlaceId,
    rating: typeof rating === 'number' && rating >= 4 ? rating : undefined,
    reviewCount: generated.google?.reviewCount,
    primaryCategory: statedCategory || (inferredCategory ? CLEAN_GOOGLE_CATEGORIES[inferredCategory][0] : undefined),
  }

  const heroHeadline = generated.heroHeadline.trim().length >= 4
    ? generated.heroHeadline.trim()
    : fallbackHeadline(businessName, city, generated.primaryCategory)
  const heroSubheadline = generated.heroSubheadline.trim().length >= 8
    ? generated.heroSubheadline.trim()
    : fallbackSubheadline(city)

  return {
    niche: 'cleaning',
    business: {
      name: businessName,
      city,
      state: stateCode(generated.business.state),
      phone: generated.business.phone.trim(),
      email: generated.business.email?.includes('@') ? generated.business.email : undefined,
      website: generated.business.website?.startsWith('http') ? generated.business.website : undefined,
      address: generated.business.address?.trim() || undefined,
    },
    offer: {
      shortText: generated.offerText?.trim() || 'Request a free quote',
    },
    branding: {
      primaryColor: validateHexColor(colors.primary) || '#0EA5E9',
      accentColor: validateHexColor(colors.accent) || '#10B981',
    },
    services: services.length ? services : [{ name: profile.primaryCategory.replace(/-/g, ' '), description: '' }],
    areasServed: areas.length ? areas.slice(0, 15) : ['Local area', 'Nearby communities'],
    hours: (generated.hours || generated.google?.hours || '').trim() || undefined,
    sampleReviews: generated.reviews.map((review) => ({
      ...review,
      kind: 'genuine' as const,
      source: review.source,
    })),
    heroHeadline,
    heroSubheadline,
    aboutStory: normalizeAbout(generated.aboutParagraphs),
    cleaningProfile: profile,
    googleBusinessProfile,
  }
}
