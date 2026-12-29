import type { SiteConfig } from './site/spec'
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
  trade?: SiteConfig['trade']
  edition?: boolean
  paintStudio?: boolean
  shopStudio?: boolean
  lang?: 'en' | 'es'
  languages?: SiteConfig['languages']
  /** The customer in the demo, in this shop's own words. */
  demo?: SiteConfig['demo']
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
    trade: config.site?.trade,
    paintStudio: Boolean(config.site?.paintStudio),
    shopStudio: Boolean(config.site?.shopStudio),
    languages: config.site?.languages,
    lang: config.site?.languages?.default === 'es' ? 'es' : 'en',
    edition: Boolean(config.site?.edition),
    demo: (config.site?.languages?.default === 'es' ? config.site.languages.es?.demo : config.site?.languages?.en?.demo) || config.site?.demo,
  }
}

export function searchPhraseFor(templateId?: string, niche?: string): string {
  const trade = /^shop-([a-z-]+)-v1$/.exec(templateId || '')?.[1]
  if (trade && trade in TRADE_SEARCH) return TRADE_SEARCH[trade as SiteConfig['trade']]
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

// Kept here instead of read from the presets, so the offer panel doesn't download every trade.
export const TRADE_SEARCH: Record<SiteConfig['trade'], string> = {
  mechanic: 'mechanic', transmission: 'transmission repair', exhaust: 'muffler repair', diesel: 'diesel mechanic', collision: 'body shop', dent: 'dent repair',
  detailing: 'car detailing', salvage: 'salvage yard', tires: 'tire shop', glass: 'windshield repair', 'truck-road': 'mobile diesel mechanic', roadside: 'roadside assistance', 'tire-rescue': 'mobile tire repair', performance: 'performance shop',
  restoration: 'classic car restoration', upholstery: 'auto upholstery', wheels: 'custom wheels', dealer: 'used cars', powersports: 'ATV repair', farm: 'tractor repair', 'machine-shop': 'engine machine shop', 'small-engine': 'small engine repair', 'auto-electric': 'alternator repair',
  cleaning: 'house cleaning', 'office-cleaning': 'office cleaning',
  gutters: 'gutter cleaning', 'window-cleaning': 'window cleaning', 'pressure-washing': 'pressure washing', 'carpet-cleaning': 'carpet cleaning', 'air-duct': 'air duct cleaning', 'hood-cleaning': 'restaurant hood cleaning',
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
