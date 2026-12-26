import type { CleaningPreviewConfig, PreviewConfig, BusinessNiche, ReviewItem, ServiceItem } from './types'
import { getDefaultServices, getColorPalettes } from './niche-defaults'
import { filterPreviewServices, inferCleaningProfile } from './cleaning-presentation'

/**
 * Default branding colors if not provided
 * These will be overridden by niche-specific defaults when available
 */
const DEFAULT_PRIMARY_COLOR = '#0EA5E9' // Sky blue
const DEFAULT_ACCENT_COLOR = '#10B981' // Emerald green

function normalizeReviews(reviews?: ReviewItem[]): ReviewItem[] {
  return (reviews || []).map((review) => {
    const genuine = review.kind === 'genuine' || review.source === 'google'
    return {
      ...review,
      kind: review.kind || 'illustrative',
      source: review.source || 'unknown',
      verified: genuine ? Boolean(review.verified) : false,
    }
  })
}

/**
 * Get niche-appropriate default colors
 */
export function getNicheDefaultColors(niche: BusinessNiche): { primary: string; accent: string } {
  const palettes = getColorPalettes(niche)
  if (palettes.length > 0) {
    return { primary: palettes[0].primary, accent: palettes[0].accent }
  }
  return { primary: DEFAULT_PRIMARY_COLOR, accent: DEFAULT_ACCENT_COLOR }
}

/**
 * Normalize services to ServiceItem[] format
 */
export function normalizeServices(services: ServiceItem[] | string[], niche: BusinessNiche): ServiceItem[] {
  if (!services || services.length === 0) {
    return getDefaultServices(niche)
  }

  const items = (typeof services[0] === 'object' && services[0] && 'name' in services[0]
    ? services as ServiceItem[]
    : (services as string[]).map((serviceName) => ({
        name: serviceName,
        description: '',
      })))
    .filter((service) => typeof service.name === 'string' && service.name.trim().length > 0)

  return items.length ? items : getDefaultServices(niche)
}

function previewIdentityText(config: Partial<PreviewConfig>): string {
  const serviceNames = (config.services || []).map((service) => typeof service === 'string' ? service : service.name).filter(Boolean)
  return [
    config.business?.name,
    config.googleBusinessProfile?.primaryCategory,
    ...(config.googleBusinessProfile?.additionalCategories || []),
    ...serviceNames,
  ].filter(Boolean).join(' ')
}

export function resolvePreviewTemplateId(config: Partial<PreviewConfig>, niche: BusinessNiche): string {
  const stored = config.templateId || `${niche}-v1`
  if (!/^(cleaning-v1|cleaning-v2|universal-v1)$/.test(stored)) return stored
  const text = previewIdentityText(config)
  if (/\b(auto repair|automotive repair|auto sales and repair)\b/i.test(text) && !/\b(detail|car wash|spa)\b/i.test(text)) {
    return 'auto-repair-v1'
  }
  return stored
}

/**
 * Applies defaults to a preview configuration
 * Works with both legacy CleaningPreviewConfig and new PreviewConfig
 */
export function applyDefaults(
  config: Partial<PreviewConfig> | Partial<CleaningPreviewConfig>
): PreviewConfig {
  const niche = (config.niche || 'cleaning') as BusinessNiche
  const defaultColors = getNicheDefaultColors(niche)
  
  // Ensure required fields exist
  const result: PreviewConfig = {
    schemaVersion: 2,
    mode: ('mode' in config && config.mode) || 'preview',
    attributionId: 'attributionId' in config ? config.attributionId : undefined,
    cleaningProfile: inferCleaningProfile(config as Partial<PreviewConfig>),
    googleBusinessProfile: 'googleBusinessProfile' in config ? config.googleBusinessProfile : undefined,
    slug: config.slug || '',
    niche,
    templateId: config.templateId || 'universal-v1',
    business: {
      name: config.business?.name || '',
      city: config.business?.city || '',
      state: config.business?.state || '',
      phone: config.business?.phone || '',
    },
    placeId: config.placeId || '',
    offer: {
      shortText: config.offer?.shortText || '',
    },
    branding: {
      primaryColor: config.branding?.primaryColor || defaultColors.primary,
      accentColor: config.branding?.accentColor || defaultColors.accent,
    },
    services: [],
    areasServed: (config.areasServed || []).slice(0, 15), // Max 15
  }

  // Keep supplied services, including descriptions. Do not invent extra services.
  if (config.services && Array.isArray(config.services) && config.services.length > 0) {
    result.services = normalizeServices(config.services as ServiceItem[] | string[], niche).slice(0, 10)
  }

  // Apply optional fields
  if (config.hours) {
    result.hours = config.hours
  }

  if (config.map) {
    result.map = {
      lat: config.map.lat,
      lng: config.map.lng,
      radiusMiles: config.map.radiusMiles ?? 15,
    }
  } else {
    result.map = {
      radiusMiles: 15,
    }
  }

  result.sampleReviews = normalizeReviews(
    'sampleReviews' in config ? (config.sampleReviews as ReviewItem[] | undefined) : undefined
  )

  // Ensure areasServed meet minimums
  if (result.areasServed.length < 2) {
    if (result.business.city) {
      result.areasServed = [result.business.city, `${result.business.city} Metro`]
    } else {
      result.areasServed = ['Local Area', 'Surrounding Areas']
    }
  }

  return result
}

/**
 * Apply defaults for the new multi-niche PreviewConfig
 */
export function applyPreviewDefaults(config: Partial<PreviewConfig>): PreviewConfig {
  const storedNiche = config.niche || 'cleaning'
  const templateId = resolvePreviewTemplateId(config, storedNiche)
  const niche = templateId === 'auto-repair-v1' ? 'auto-repair' : storedNiche
  const defaultColors = getNicheDefaultColors(niche)
  const listedServices = config.services?.length
    ? normalizeServices(config.services, niche)
    : getDefaultServices(niche)
  const normalizedServices = filterPreviewServices({ ...config, mode: config.mode || 'preview' }, listedServices)
  
  return {
    schemaVersion: 2,
    mode: config.mode || 'preview',
    attributionId: config.attributionId,
    offerVariant: config.offerVariant,
    cleaningProfile: inferCleaningProfile({ ...config, niche, services: normalizedServices }),
    googleBusinessProfile: config.googleBusinessProfile,
    slug: config.slug || '',
    niche,
    templateId,
    business: {
      name: config.business?.name || '',
      city: config.business?.city || '',
      state: config.business?.state || '',
      phone: config.business?.phone || '',
      email: config.business?.email,
      address: config.business?.address,
      website: config.business?.website,
    },
    placeId: config.placeId || '',
    offer: {
      shortText: config.offer?.shortText || '',
      longText: config.offer?.longText,
      badge: config.offer?.badge,
    },
    branding: {
      primaryColor: config.branding?.primaryColor || defaultColors.primary,
      accentColor: config.branding?.accentColor || defaultColors.accent,
      logoUrl: config.branding?.logoUrl,
      logoAlt: config.branding?.logoAlt,
      fontFamily: config.branding?.fontFamily || 'modern',
      style: config.branding?.style || 'clean',
    },
    services: normalizedServices,
    areasServed: config.areasServed?.length 
      ? config.areasServed.slice(0, 15)
      : config.business?.city 
        ? [config.business.city, `${config.business.city} Metro`]
        : ['Local Area'],
    hours: config.hours,
    map: config.map || { radiusMiles: 15 },
    shop: config.shop,
    sampleReviews: normalizeReviews(config.sampleReviews),
    hero: config.hero,
    about: config.about,
    gallery: config.gallery,
    pricing: config.pricing,
    socialProof: config.socialProof,
    content: config.content,
    features: {
      showGallery: config.features?.showGallery ?? true,
      showPricing: config.features?.showPricing ?? false,
      showMap: config.features?.showMap ?? true,
      showReviews: config.features?.showReviews ?? true,
      showAreas: config.features?.showAreas ?? true,
      showAbout: config.features?.showAbout ?? true,
      showWhyUs: config.features?.showWhyUs ?? true,
      enableChat: config.features?.enableChat ?? false,
      enableBooking: config.features?.enableBooking ?? false,
      mobileService: config.features?.mobileService ?? false,
      insuranceHelp: config.features?.insuranceHelp ?? false,
    },
  }
}

/**
 * Generates Google Review URL from Place ID
 */
export function getGoogleReviewUrl(placeId: string): string {
  if (!placeId || placeId.trim().length === 0) {
    return '#'
  }

  const encodedPlaceId = encodeURIComponent(placeId.trim())
  return `https://search.google.com/local/writereview?placeid=${encodedPlaceId}`
}

/**
 * Validates that a config is safe to use (won't crash template)
 */
export function validateConfigSafe(config: CleaningPreviewConfig | PreviewConfig): boolean {
  if (!config.slug || config.slug.trim().length === 0) {
    throw new Error('Slug is required')
  }

  if (!config.business?.name || config.business.name.trim().length === 0) {
    throw new Error('Business name is required')
  }

  if (!config.services || config.services.length === 0) {
    throw new Error('At least one service is required')
  }

  if (!config.areasServed || config.areasServed.length === 0) {
    throw new Error('At least one area served is required')
  }

  if (config.branding?.primaryColor) {
    if (!/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(config.branding.primaryColor)) {
      throw new Error('Primary color must be a valid hex color')
    }
  }

  if (config.branding?.accentColor) {
    if (!/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(config.branding.accentColor)) {
      throw new Error('Accent color must be a valid hex color')
    }
  }

  return true
}

/**
 * Generate a slug from business name and city
 */
export function generateSlug(businessName: string, city?: string): string {
  const base = city 
    ? `${businessName}-${city}`
    : businessName
    
  return base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
}

/**
 * Format phone number for display
 */
export function formatPhoneDisplay(phone: string): string {
  const cleaned = phone.replace(/\D/g, '')
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`
  }
  if (cleaned.length === 11 && cleaned.startsWith('1')) {
    return `+1 (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7)}`
  }
  return phone
}

/**
 * Format phone number for tel: link
 */
export function formatPhoneLink(phone: string): string {
  return phone.replace(/\s/g, '')
}

/** Digits-only number for an sms: link, keeping a leading country code. */
export function formatSmsLink(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) return `+1${digits}`
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`
  return digits ? `+${digits}` : phone.replace(/\s/g, '')
}

