import { CLEAN_GOOGLE_CATEGORIES, cleanCategoryFromText, inferCleanCategory, type CleanCategory } from './clean-presentation'
import { AUTO_GOOGLE_CATEGORIES, autoCategoryFromText } from './auto-presentation'
import type { PreviewConfig } from './types'

// Deterministic pre-send check: does the selected template family fit the business we were given?
// Built on the existing Google-category taxonomy plus a few keyword signals; it warns, never blocks.

export type TemplateFamily = 'cleaning' | 'auto' | 'heavy'

export const FAMILY_LABEL: Record<TemplateFamily, string> = {
  cleaning: 'Cleaning',
  auto: 'Auto repair / mechanic',
  heavy: 'Heavy equipment & diesel',
}

export const RECOMMENDED_TEMPLATE: Record<TemplateFamily, string> = {
  cleaning: 'cleaning-v2',
  auto: 'auto-repair-v1',
  heavy: 'heavy-equipment-v1',
}

// cleaning-v1 (and universal-v1, which renders it) only has variants for its legacy categories.
export const TEMPLATE_FAMILY: Record<string, { family: TemplateFamily; legacyCleaning?: boolean }> = {
  'cleaning-v1': { family: 'cleaning', legacyCleaning: true },
  'universal-v1': { family: 'cleaning', legacyCleaning: true },
  'cleaning-v2': { family: 'cleaning' },
  'auto-repair-v1': { family: 'auto' },
  'heavy-equipment-v1': { family: 'heavy' },
}

const SIGNALS: Record<TemplateFamily, RegExp[]> = {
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
    /\btires?\b|\btyres?\b/,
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

function scoreText(text: string, weight: number, scores: Record<TemplateFamily, number>) {
  const value = text.toLowerCase()
  if (!value.trim()) return
  for (const family of Object.keys(SIGNALS) as TemplateFamily[]) {
    for (const pattern of SIGNALS[family]) if (pattern.test(value)) scores[family] += weight
  }
}

function familyOf(scores: Record<TemplateFamily, number>): TemplateFamily | undefined {
  const autoTotal = scores.auto + scores.heavy
  if (Math.max(scores.cleaning, autoTotal) < 2) return undefined
  if (scores.cleaning >= autoTotal * 2) return 'cleaning'
  if (autoTotal >= scores.cleaning * 2) return scores.heavy >= 3 && scores.heavy >= scores.auto * 0.6 ? 'heavy' : 'auto'
  return undefined
}

const pretty = (slug: string) => slug.replace(/-/g, ' ').replace(/^\w/, (char) => char.toUpperCase())
const normalize = (value: string) => value.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '')

export function detectFamily(input: Omit<TemplateFitInput, 'templateId'>): { family?: TemplateFamily; scores: Record<TemplateFamily, number> } {
  const scores: Record<TemplateFamily, number> = { cleaning: 0, auto: 0, heavy: 0 }
  const gbp = (input.gbpCategory || '').trim().toLowerCase()
  if (CLEAN_TAXONOMY.has(gbp)) scores.cleaning += 5
  if (AUTO_TAXONOMY.has(gbp)) scores.auto += 5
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
        message: detected === 'heavy'
          ? 'Heavy equipment / diesel signals found — the Heavy Equipment template usually fits better.'
          : 'No heavy equipment signals — the Auto Repair template usually fits a car repair shop better.',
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
