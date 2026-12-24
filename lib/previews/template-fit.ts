import { CLEAN_GOOGLE_CATEGORIES, cleanCategoryFromText, inferCleanCategory, type CleanCategory } from './clean-presentation'
import { AUTO_GOOGLE_CATEGORIES, autoCategoryFromText } from './auto-presentation'
import type { PreviewConfig } from './types'
import { SPECIALTY_PROFILES, detectSpecialty } from './specialty'
import type { SpecialtyKey } from './specialty/types'

// Deterministic pre-send check: does the selected template family fit the business we were given?
// Built on the existing Google-category taxonomy plus a few keyword signals; it warns, never blocks.

export type TemplateFamily = 'cleaning' | 'auto' | 'heavy' | 'tire' | SpecialtyKey
type BaseFamily = 'cleaning' | 'auto' | 'heavy' | 'tire'

export const FAMILY_LABEL: Record<TemplateFamily, string> = {
  cleaning: 'Cleaning',
  auto: 'Auto repair / mechanic',
  heavy: 'Heavy equipment & diesel',
  tire: 'Tire & wheel shop',
  ...(Object.fromEntries(SPECIALTY_PROFILES.map((profile) => [profile.key, profile.industry])) as Record<SpecialtyKey, string>),
}

export const RECOMMENDED_TEMPLATE: Record<TemplateFamily, string> = {
  cleaning: 'cleaning-v2',
  auto: 'auto-repair-v1',
  heavy: 'heavy-equipment-v1',
  tire: 'tire-wheel-v1',
  ...(Object.fromEntries(SPECIALTY_PROFILES.map((profile) => [profile.key, profile.templateId])) as Record<SpecialtyKey, string>),
}

// cleaning-v1 (and universal-v1, which renders it) only has variants for its legacy categories.
export const TEMPLATE_FAMILY: Record<string, { family: TemplateFamily; legacyCleaning?: boolean }> = {
  'cleaning-v1': { family: 'cleaning', legacyCleaning: true },
  'universal-v1': { family: 'cleaning', legacyCleaning: true },
  'cleaning-v2': { family: 'cleaning' },
  'auto-repair-v1': { family: 'auto' },
  'heavy-equipment-v1': { family: 'heavy' },
  'tire-wheel-v1': { family: 'tire' },
  ...Object.fromEntries(SPECIALTY_PROFILES.map((profile) => [profile.templateId, { family: profile.key }])),
  // The general mechanic template stays in the auto family so specialty niches keep their own match.
  'auto-repair-v1': { family: 'auto' },
}

const SIGNALS: Record<BaseFamily, RegExp[]> = {
  heavy: [
    /heavy[- ]?(duty|equipment)|equipment repair/,
    /excavator|bulldozer|\bdozers?\b|backhoe|skid[- ]?steer|bobcat|forklift|\bloaders?\b/,
    /tractor|combine|farm equipment|agricultur/,
    /construction equipment|earth ?moving/,
    /semi[- ]?trucks?|18[- ]?wheeler|big rig|\bfleet/,
    /hydraulic/,
  ],
  auto: [
    /mechanic/,
    /auto(motive)? (repair|service|shop)|car repair|vehicle repair|general repair/,
    /engine|transmission|brakes?\b|suspension|alignment|oil change|tune[- ]?up|muffler|exhaust|radiator|diagnostic/,
    /diesel/,
    /truck (repair|service)/,
  ],
  tire: [
    /\btires?\b|\btyres?\b/,
    /\bwheels?\b|\brims?\b/,
    /tire (shop|dealer|store|center|sales)|used tires?|wheel (shop|store)|rim shop/,
    /aftermarket|custom wheels?|wheel upgrade|tire and wheel package/,
    /mount(ing)?|balanc|rotation|flat|puncture/,
  ],
  cleaning: [
    /clean/,
    /\bmaids?\b|janitor|housekeep|custodial/,
    /pressure[- ]?wash|power[- ]?wash|soft[- ]?wash/,
    /window wash|gutter|carpet|upholster|grout/,
    /detailing|car wash/,
    /laundr|dry ?clean|junk removal|chimney|air duct|dryer vent/,
  ],
}

const CLEAN_TAXONOMY = new Set(Object.values(CLEAN_GOOGLE_CATEGORIES).flat().map((label) => label.toLowerCase()))
const AUTO_TAXONOMY = new Set(Object.values(AUTO_GOOGLE_CATEGORIES).flat().map((label) => label.toLowerCase()))
const TIRE_CATEGORY = /^(used )?(tire|tyre|wheel|rim)\b|^(tire|wheel) (shop|store|dealer|repair shop)$/
const HOUSE_CATEGORIES = new Set<CleanCategory>(['house-cleaning', 'commercial-cleaning'])
const LEGACY_COVERED = new Set<CleanCategory>([
  'house-cleaning',
  'commercial-cleaning',
  'pressure-washing',
  'window-cleaning',
  'gutter-cleaning',
  'carpet-cleaning',
  'upholstery-cleaning',
  'air-duct-cleaning',
  'dryer-vent-cleaning',
])

export interface TemplateFitInput {
  templateId: string
  businessName?: string
  gbpCategory?: string
  services?: string[]
  description?: string
  city?: string
  phone?: string
  placeId?: string
}

export interface TemplateFitIssue {
  level: 'error' | 'warning'
  message: string
  fixTemplateId?: string
  fixGbpCategory?: string
}

export interface TemplateFit {
  selectedFamily?: TemplateFamily
  detectedFamily?: TemplateFamily
  detectedCategory?: string
  primaryService?: string
  issues: TemplateFitIssue[]
}

function scoreText(text: string, weight: number, scores: Record<BaseFamily, number>) {
  const value = text.toLowerCase()
  if (!value.trim()) return
  for (const family of Object.keys(SIGNALS) as BaseFamily[]) {
    for (const pattern of SIGNALS[family]) if (pattern.test(value)) scores[family] += weight
  }
}

function familyOf(scores: Record<BaseFamily, number>): BaseFamily | undefined {
  const autoTotal = scores.auto + scores.heavy + scores.tire
  if (Math.max(scores.cleaning, autoTotal) < 2) return undefined
  if (scores.cleaning >= autoTotal * 2) return 'cleaning'
  if (autoTotal < scores.cleaning * 2) return undefined
  // A mechanic that also rotates tires stays auto; a shop whose identity is tires and wheels is tire.
  if (scores.tire >= 5 && scores.tire >= (scores.auto + scores.heavy) * 1.5) return 'tire'
  return scores.heavy >= 3 && scores.heavy >= scores.auto * 0.6 ? 'heavy' : 'auto'
}

const pretty = (slug: string) => slug.replace(/-/g, ' ').replace(/^\w/, (char) => char.toUpperCase())
const normalize = (value: string) => value.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '')

export function detectFamily(input: Omit<TemplateFitInput, 'templateId'>): { family?: TemplateFamily; scores: Record<BaseFamily, number> } {
  const { family, scores } = detectBaseFamily(input)
  if (family === 'cleaning') return { family, scores }
  // Specialty niches are about what the business *is*: its name and Google category, with services as context.
  const identity = [input.businessName, input.gbpCategory].filter(Boolean).join(' ')
  const context = [...(input.services || []), input.description || ''].join(' ')
  const specialty = detectSpecialty(identity, context) || (!identity && input.description ? detectSpecialty(leadOf(input.description), context) : undefined)
  if (family === 'tire' && !specialty?.detect.claimsTireShops) return { family, scores }
  return { family: specialty?.key || family, scores }
}

// Pasted descriptions start with the business name and category, so the opening line stands in for identity.
function leadOf(description: string): string {
  return description.trim().split(/\n/)[0].slice(0, 220)
}

function detectBaseFamily(input: Omit<TemplateFitInput, 'templateId'>): { family?: BaseFamily; scores: Record<BaseFamily, number> } {
  const scores: Record<BaseFamily, number> = { cleaning: 0, auto: 0, heavy: 0, tire: 0 }
  const gbp = (input.gbpCategory || '').trim().toLowerCase()
  if (CLEAN_TAXONOMY.has(gbp)) scores.cleaning += 5
  if (TIRE_CATEGORY.test(gbp)) scores.tire += 5
  else if (AUTO_TAXONOMY.has(gbp)) scores.auto += 5
  scoreText(gbp, 3, scores)
  scoreText(input.businessName || '', 2, scores)
  for (const service of input.services || []) scoreText(service, 1, scores)
  scoreText(input.description || '', 1, scores)
  return { family: familyOf(scores), scores }
}

export function checkTemplateFit(input: TemplateFitInput): TemplateFit {
  const selected = TEMPLATE_FAMILY[input.templateId]
  const { family: detected } = detectFamily(input)
  const services = (input.services || []).filter((service) => service.trim())
  const issues: TemplateFitIssue[] = []

  let detectedCategory: string | undefined
  const cleanCategory =
    cleanCategoryFromText(input.gbpCategory || '') ||
    cleanCategoryFromText(input.businessName || '') ||
    (services[0] ? cleanCategoryFromText(services[0]) : undefined)
  if (detected === 'cleaning' && cleanCategory) detectedCategory = pretty(cleanCategory)
  if (detected === 'auto') detectedCategory = pretty(autoCategoryFromText(input.gbpCategory || input.businessName || ''))
  if (detected === 'heavy') detectedCategory = 'Heavy equipment & diesel repair'
  if (detected === 'tire') detectedCategory = 'Tire dealer, wheels & tire service'
  const detectedProfile = SPECIALTY_PROFILES.find((profile) => profile.key === detected)
  if (detectedProfile) detectedCategory = detectedProfile.industry

  let primaryService: string | undefined
  if (services[0]) {
    const serviceFamily = detectFamily({ services: [services[0]] }).family
    primaryService = serviceFamily ? `${services[0]} (${FAMILY_LABEL[serviceFamily]})` : services[0]
  }

  if (!selected) {
    issues.push({ level: 'warning', message: 'Unknown template — pick one of the niche templates.' })
  } else if (detected) {
    const crossFamily = (selected.family === 'cleaning') !== (detected === 'cleaning')
    if (crossFamily) {
      issues.push({
        level: 'error',
        message: `This business looks like ${FAMILY_LABEL[detected].toLowerCase()}, but a ${FAMILY_LABEL[selected.family].toLowerCase()} template is selected. The prospect would get the wrong copy and photos.`,
        fixTemplateId: RECOMMENDED_TEMPLATE[detected],
      })
    } else if (selected.family !== detected) {
      issues.push({
        level: 'warning',
        message: detectedProfile
          ? `This looks like a ${detectedProfile.industry.toLowerCase()} business — the ${detectedProfile.name.replace(/ — V\d+$/, '')} template is built for it.`
          : detected === 'heavy'
          ? 'Heavy equipment / diesel signals found — the Heavy Equipment template usually fits better.'
          : detected === 'tire'
            ? 'This looks like a tire and wheel shop — the Tire & Wheel template has tire, wheel and package sections built for it.'
            : 'This looks like a general repair shop — the Auto Repair template usually fits better.',
        fixTemplateId: RECOMMENDED_TEMPLATE[detected],
      })
    }
  }

  if (selected?.legacyCleaning && detected !== 'auto' && detected !== 'heavy' && cleanCategory && !LEGACY_COVERED.has(cleanCategory)) {
    issues.push({
      level: 'warning',
      message: `${pretty(cleanCategory)} is not covered by the Cleaning V1 layout (it falls back to generic cleaning copy) — Cleaning V2 has category-specific copy and photos.`,
      fixTemplateId: 'cleaning-v2',
    })
  }

  if (selected?.family === 'cleaning' && !selected.legacyCleaning && services.length) {
    const presented = inferCleanCategory({
      business: { name: input.businessName || '' },
      googleBusinessProfile: { primaryCategory: input.gbpCategory },
      services: services.map((service) => ({ name: service, description: '' })),
    } as unknown as PreviewConfig)
    const serviceCategories = services.map((service) => cleanCategoryFromText(service)).filter(Boolean) as CleanCategory[]
    const specialized = serviceCategories.filter((category) => !HOUSE_CATEGORIES.has(category))
    if (HOUSE_CATEGORIES.has(presented) && specialized.length && specialized.length >= serviceCategories.length / 2) {
      const top = mostCommon(specialized)
      issues.push({
        level: 'warning',
        message: `The page will present as ${pretty(presented).toLowerCase()}, but most services are ${pretty(top).toLowerCase()}. Set the Google category to fix the hero, copy and photos.`,
        fixGbpCategory: CLEAN_GOOGLE_CATEGORIES[top][0],
      })
    }
  }

  const description = input.description || ''
  if (description.trim().length > 40) {
    const text = normalize(description)
    if (input.businessName && !text.includes(normalize(input.businessName))) {
      issues.push({ level: 'warning', message: 'Business name does not appear in the pasted description — check the exact spelling.' })
    }
    const phoneDigits = (input.phone || '').replace(/\D/g, '').slice(-10)
    if (phoneDigits.length === 10 && !description.replace(/\D/g, '').includes(phoneDigits)) {
      issues.push({ level: 'warning', message: 'Phone number does not appear in the pasted description — check it.' })
    }
    if (input.city && !text.includes(normalize(input.city))) {
      issues.push({ level: 'warning', message: 'City does not appear in the pasted description — check it.' })
    }
  }
  if (input.placeId !== undefined && !/^[A-Za-z0-9_-]{20,}$/.test(input.placeId.trim())) {
    issues.push({ level: 'warning', message: 'Google Place ID is missing or malformed — the review link will not work.' })
  }

  return { selectedFamily: selected?.family, detectedFamily: detected, detectedCategory, primaryService, issues }
}

function mostCommon<T>(items: T[]): T {
  const counts = new Map<T, number>()
  for (const item of items) counts.set(item, (counts.get(item) || 0) + 1)
  return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0][0]
}

/** Same check for an already generated preview (history lists). */
export function checkPreviewFit(config: {
  templateId?: string
  business?: { name?: string }
  googleBusinessProfile?: { primaryCategory?: string }
  services?: Array<string | { name?: string; description?: string }>
}): TemplateFit {
  return checkTemplateFit({
    templateId: config.templateId || 'universal-v1',
    businessName: config.business?.name,
    gbpCategory: config.googleBusinessProfile?.primaryCategory,
    services: (config.services || []).map((service) => typeof service === 'string' ? service : `${service.name || ''} ${service.description || ''}`),
  })
}
