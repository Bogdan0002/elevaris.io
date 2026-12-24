import type { BusinessNiche } from '@/lib/previews/types'
import { NICHE_DISPLAY_NAMES } from '@/lib/previews/niche-defaults'
import { SPECIALTY_PROFILES } from '@/lib/previews/specialty'

export interface Template {
  id: string
  niche: BusinessNiche
  name: string
  description: string
  thumbnail?: string
  features?: string[]
}

/**
 * Template registry - all available templates
 * The Universal Premium template works for all niches
 */
export const TEMPLATE_REGISTRY: Template[] = [
  // Universal template that adapts to any niche
  {
    id: 'universal-v1',
    niche: 'cleaning', // Base niche, but works for all
    name: 'Universal Premium V1',
    description: 'High-converting animated landing page that adapts to any industry',
    features: [
      'Multi-niche support',
      'Immersive animations',
      'Mobile-first design',
      'Conversion optimized',
    ],
  },
  // Legacy cleaning template (backward compatible)
  {
    id: 'cleaning-v1',
    niche: 'cleaning',
    name: 'Cleaning — Premium V1',
    description: 'High-converting animated landing for cleaning businesses',
    features: [
      'Cleaning-focused content',
      'Trust badges',
      'Service cards',
      'Review carousel',
    ],
  },
  {
    id: 'cleaning-v2',
    niche: 'cleaning',
    name: 'Cleaning — Premium V2',
    description: 'Quote-first landing for 35 cleaning, restoration, laundry and detailing categories',
    features: [
      '3-step quote wizard',
      'Service matcher',
      'Photo per service',
      'Category-aware hero',
      'Before/after slider',
    ],
  },
  {
    id: 'auto-repair-v1',
    niche: 'auto-repair',
    name: 'Auto Repair — Premium V1',
    description: 'Booking-first landing for mechanics, auto repair and specialty shops',
    features: [
      '3-step booking wizard',
      'Symptom checker',
      'Photo per service',
      'Category-aware hero',
    ],
  },
  {
    id: 'heavy-equipment-v1',
    niche: 'auto-repair',
    name: 'Heavy Equipment & Diesel — Industrial V1',
    description: 'Rugged industrial landing for heavy equipment, diesel, truck, farm and mobile repair',
    features: [
      'Equipment-type repair request',
      'Mobile vs. shop service',
      'Photo per service',
      'Review themes + Google links',
    ],
  },
  {
    id: 'tire-wheel-v1',
    niche: 'auto-repair',
    name: 'Tire & Wheel Shop — V1',
    description: 'Sales-first landing for tire dealers, used tire shops, wheel retailers and rim customization',
    features: [
      'Vehicle & tire-size quote form',
      'New vs. used tire sections',
      'Filterable wheel & rim gallery',
      'Tire & wheel package inquiries',
      'Quick service matching',
    ],
  },
  {
    id: 'straightshooters-v1',
    niche: 'auto-repair',
    name: 'Straightshooters Mobile Mechanic — V1',
    description: 'Ivory and forest mobile-mechanic landing with a vehicle problem selector and on-site service request',
    features: [
      'Vehicle problem selector',
      'Location check for mobile service',
      'Adaptive repair request',
      'Click to call',
    ],
  },
  // Specialty niches: one shared engine, one profile file per niche.
  ...SPECIALTY_PROFILES.map((profile): Template => ({
    id: profile.templateId,
    niche: 'auto-repair',
    name: profile.name,
    description: profile.description,
    features: profile.features,
  })),
]

/**
 * Get all templates for a specific niche
 * Universal templates are always included
 */
export function getTemplatesByNiche(niche: BusinessNiche): Template[] {
  return TEMPLATE_REGISTRY.filter(
    (template) => 
      template.niche === niche || 
      template.id.startsWith('universal')
  )
}

/**
 * Get a template by ID
 */
export function getTemplateById(templateId: string): Template | undefined {
  return TEMPLATE_REGISTRY.find((template) => template.id === templateId)
}

/**
 * Get all available niches
 */
export function getAllNiches(): BusinessNiche[] {
  return Object.keys(NICHE_DISPLAY_NAMES) as BusinessNiche[]
}

/**
 * Get niche display name
 */
export function getNicheDisplayName(niche: BusinessNiche): string {
  return NICHE_DISPLAY_NAMES[niche] || 'Service Business'
}

/**
 * Get the best template for a niche
 */
export function getDefaultTemplateForNiche(niche: BusinessNiche): Template {
  // First try to find a niche-specific template
  const nicheTemplate = TEMPLATE_REGISTRY.find(t => t.niche === niche && !t.id.startsWith('universal'))
  if (nicheTemplate) return nicheTemplate
  
  // Fall back to universal template
  const universalTemplate = TEMPLATE_REGISTRY.find(t => t.id.startsWith('universal'))
  if (universalTemplate) return universalTemplate
  
  // Final fallback
  return TEMPLATE_REGISTRY[0]
}

