import type { PreviewConfig } from './types'

export interface OfferContext {
  businessName: string
  city: string
  state: string
  niche: string
  templateId?: string
  searchPhrase?: string
  services: string[]
  hours?: string
}

export function offerContextFromConfig(config: PreviewConfig): OfferContext {
  const services = (config.services || [])
    .map((item) => (typeof item === 'string' ? item : item?.name || ''))
    .map((name) => name.trim())
    .filter(Boolean)
    .slice(0, 4)

  return {
    businessName: config.business?.name?.trim() || 'your business',
    city: config.business?.city?.trim() || '',
    state: config.business?.state?.trim() || '',
    niche: config.niche || 'general-contractor',
    templateId: config.templateId,
    searchPhrase: searchPhraseFor(config.templateId, config.niche),
    services,
    hours: config.hours?.trim() || undefined,
  }
}

export function searchPhraseFor(templateId?: string, niche?: string): string {
  if (templateId === 'jims-collision-v1' || templateId === 'doctors-collision-v1' || templateId === 'auto-body-v1') {
    return 'collision repair'
  }
  if (templateId === 'east-end-muffler-v1' || templateId === 'muffler-v1') return 'muffler repair'
  if (templateId === 'cotton-salvage-v1') return 'salvage yard'
  if (templateId === 'whites-auto-shop-v1') return 'mechanic'
  if (templateId === 'auto-glass-v1') return 'windshield repair'
  if (templateId === 'transmission-v1') return 'transmission repair'
  if (templateId && /tire/.test(templateId)) return 'tire shop'
  if (niche === 'cleaning') return 'cleaning service'
  return nicheLabel(niche || 'local')
}

export function nicheLabel(niche: string): string {
  return niche.replace(/-/g, ' ').trim() || 'local'
}

export function jobNoun(niche: string): string {
  if (niche === 'auto-repair' || niche === 'auto-detailing') return 'repair'
  if (niche.includes('clean')) return 'cleaning job'
  if (niche === 'roofing') return 'roofing job'
  if (niche === 'plumbing') return 'plumbing job'
  if (niche === 'hvac') return 'service call'
  if (niche === 'electrical') return 'electrical job'
  return 'job'
}

export function locationLabel(context: Pick<OfferContext, 'city' | 'state'>): string {
  return [context.city, context.state].filter(Boolean).join(', ')
}
