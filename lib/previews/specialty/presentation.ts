import { parseHours, type HoursRow } from '../tire-presentation'
import type { PreviewConfig, ReviewItem, ServiceItem } from '../types'
import type { ModuleKey, QuoteOption, ServiceSpec, SpecialtyProfile } from './types'

/** Our own pictures have a number below 1000 and live in /public/trade-photos; everything else is a stock photo. */
export const OWN_PHOTOS = 1000
export const pexels = (id: number, width = 1200) => id < OWN_PHOTOS ? `/trade-photos/${id}.webp` :
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`

export interface SpecialtyServiceView {
  key: string
  name: string
  description: string
  icon: string
  image: string
  option: string
}

export interface AreaView {
  name: string
  slug: string
  label: string
}

export interface ShowcaseItem {
  image: string
  title: string
  tag?: string
}

export interface BeforeAfterView {
  before: string
  after: string
  label: string
}

export interface SpecialtyPresentation {
  headline: string
  subheadline: string
  heroImage: string
  services: SpecialtyServiceView[]
  quoteOptions: QuoteOption[]
  rating?: number
  reviewCount?: number
  reviews: ReviewItem[]
  reviewUrl?: string
  profileUrl?: string
  mapQuery: string
  mapEmbedQuery: string
  directionsUrl: string
  location: string
  hours: HoursRow[] | null
  /** Every day reads "open 24 hours" (or the hours text says 24/7). */
  open24: boolean
  about: string[]
  slogan: string
  badge?: string
  areas: AreaView[]
  area?: AreaView
  modules: ModuleKey[]
  gallery: { items: ShowcaseItem[]; isExample: boolean }
  beforeAfter: { pairs: BeforeAfterView[]; isExample: boolean; waiting?: boolean }
}

const slugPart = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const STATE_NAMES =
  /\b(alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming)\b/i

export function areaView(area: string, state: string): AreaView {
  const name = area.trim()
  // "Northeast Louisiana" or "Arkansas Delta" already name the state.
  const hasState = /,\s*[A-Za-z]{2}$/.test(name) || STATE_NAMES.test(name) || !state
  const label = hasState ? name : `${name}, ${state.toUpperCase()}`
  return { name: name.replace(/,\s*[A-Za-z]{2}$/, ''), slug: slugPart(label), label }
}

/** Areas other than the shop's own city, deduplicated by slug. */
export function resolveAreas(config: PreviewConfig): AreaView[] {
  const home = slugPart(config.business.city || '')
  const seen = new Set<string>()
  return (config.areasServed || [])
    .map((area) => areaView(area, config.business.state))
    .filter((area) => {
      if (!area.slug || slugPart(area.name) === home || seen.has(area.slug)) return false
      seen.add(area.slug)
      return true
    })
}

export function findArea(config: PreviewConfig, slug?: string): AreaView | undefined {
  if (!slug) return undefined
  return resolveAreas(config).find((area) => area.slug === slug.toLowerCase())
}

function asServiceItems(services: PreviewConfig['services']): ServiceItem[] {
  return (services as Array<ServiceItem | string>)
    .map((service) => (typeof service === 'string' ? { name: service, description: '' } : service))
    .filter((service) => service.name?.trim())
}

export function specialtyServiceSpec(profile: SpecialtyProfile, text: string): Pick<ServiceSpec, 'key' | 'icon' | 'images' | 'blurb' | 'option'> {
  return profile.services.find((spec) => spec.match.test(text)) || profile.generalService
}

export function resolveSpecialtyServices(config: PreviewConfig, profile: SpecialtyProfile): SpecialtyServiceView[] {
  const used = new Set<number>()
  return asServiceItems(config.services).map((service) => {
    const spec = specialtyServiceSpec(profile, service.name)
    const id = spec.images.find((candidate) => !used.has(candidate)) ?? spec.images[0]
    used.add(id)
    return {
      key: spec.key,
      name: service.name.trim(),
      description: service.description?.trim() || spec.blurb,
      icon: service.icon || spec.icon,
      image: service.image || pexels(id, 900),
      option: spec.option,
    }
  })
}

export function resolveSpecialtyPresentation(config: PreviewConfig, profile: SpecialtyProfile, areaSlug?: string): SpecialtyPresentation {
  const { business } = config
  const location = [business.city, business.state].filter(Boolean).join(', ')
  const placeId = (config.googleBusinessProfile?.placeId || config.placeId || '').trim()
  const area = findArea(config, areaSlug)
  const story = (config.about?.story || '').split(/\n{2,}/).map((part) => part.trim()).filter(Boolean)

  const ownImages = config.gallery?.images || []
  const ownGallery = ownImages.filter((item) => !item.beforeAfter && item.url).map((item) => ({ image: item.url, title: item.caption || item.alt, tag: item.category }))
  const ownPairs = ownImages
    .filter((item) => item.beforeAfter?.before && item.beforeAfter.after)
    .map((item) => ({ before: item.beforeAfter!.before, after: item.beforeAfter!.after, label: item.caption || item.alt }))

  const profileGallery = config.site?.edition ? [
    { image: '/truck-studio/lift.webp', title: 'Coil spring and shock detail', tag: 'Stance' },
    { image: profile.hero.imageSrc!, title: 'Black RAM with bronze wheels and black fender flares', tag: 'Styling' },
    { image: '/truck-studio/ram/pass.webp', title: 'RAM pickup on a mountain trail', tag: 'Inspiration' },
  ] : config.site?.truckStudio ? [
    { image: '/truck-studio/wheel.webp', title: 'Black wheels & all-terrain tires', tag: 'Chassis' },
    { image: '/truck-studio/turbo.webp', title: 'Turbocharger', tag: 'Diesel' },
    { image: '/truck-studio/lift.webp', title: 'Spring & shock', tag: 'Chassis' },
    { image: '/truck-studio/workshop.webp', title: 'Under the hood', tag: 'Diesel' },
    { image: '/truck-studio/pump.webp', title: 'Fuel pump', tag: 'Diesel' },
  ] : (profile.gallery?.items || []).map((item) => ({ image: pexels(item.image, 900), title: item.title, tag: item.tag }))
  const fallbackGallery = profile.services.flatMap((service) => service.images.slice(0, 1).map((image) => ({
    image: pexels(image, 900),
    title: service.key.replace(/-/g, ' ').replace(/^./, (char) => char.toUpperCase()),
    tag: '',
  }))).slice(0, 8)
  const gallery = ownGallery.length >= 3
    ? { items: ownGallery, isExample: false }
    : { items: profileGallery.length ? profileGallery : fallbackGallery, isExample: true }
  const catalogPairs = (profile.beforeAfter || []).map((pair) => ({ before: pexels(pair.before, 1400), after: pexels(pair.after, 1400), label: pair.label }))
  const waiting = Boolean(config.site && Array.isArray(config.site.beforeAfter) && !ownPairs.length && !catalogPairs.length)
  const beforeAfter = ownPairs.length
    ? { pairs: ownPairs, isExample: false }
    : { pairs: catalogPairs, isExample: true, waiting }

  const modules = profile.modules.filter((module) => {
    if (module === 'mobile') return Boolean(config.features?.mobileService && profile.mobile)
    if (module === 'insurance') return Boolean(config.features?.insuranceHelp && profile.insurance)
    if (module === 'gallery') return gallery.items.length > 0
    if (module === 'before-after') return beforeAfter.pairs.length > 0 || Boolean(beforeAfter.waiting)
    return true
  })

  const headline = area
    ? `${profile.areaService} in ${area.label}`
    : config.hero?.headline?.trim() || profile.hero.headline(business.city || 'Your Area')
  const subheadline = area
    ? `Serving ${area.label} from ${business.name} in ${location || 'the area'}. ${config.site?.launch ? 'The workshop is still being set up. Send the vehicle, what it is doing and any upgrade you have in mind.' : `${profile.ai.offer}.`}`
    : config.hero?.subheadline?.trim() || profile.hero.subheadline(location || 'your area')

  const hours = parseHours(config.hours)
  return {
    headline,
    subheadline,
    heroImage: config.hero?.backgroundImage || profile.hero.imageSrc || pexels(profile.hero.image, 2000),
    services: resolveSpecialtyServices(config, profile),
    quoteOptions: profile.quote.options,
    rating: config.googleBusinessProfile?.rating ?? config.socialProof?.googleRating,
    reviewCount: config.googleBusinessProfile?.reviewCount ?? config.socialProof?.totalReviews,
    reviews: (config.sampleReviews || []).filter((review) => review.kind === 'genuine' && review.text?.trim()),
    reviewUrl: placeId ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}` : undefined,
    profileUrl: config.googleBusinessProfile?.profileUrl || (placeId ? `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}` : undefined),
    mapQuery: encodeURIComponent(business.address || [business.name, location].filter(Boolean).join(' ')),
    mapEmbedQuery: profile.mapEmbed === 'area'
      ? encodeURIComponent(location || business.city || business.name)
      : profile.mapEmbed === 'address' && business.address
        ? encodeURIComponent(business.address)
        : placeId
          ? encodeURIComponent(`place_id:${placeId}`)
          : encodeURIComponent(business.address || [business.name, location].filter(Boolean).join(' ')),
    directionsUrl: placeId
      ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(business.address || [business.name, location].filter(Boolean).join(' '))}&destination_place_id=${encodeURIComponent(placeId)}`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(business.address || [business.name, location].filter(Boolean).join(' '))}`,
    location,
    hours,
    open24: Boolean(hours?.every((row) => /24\s*hours/i.test(row.hours))) || /\b24\s*\/\s*7\b|24 hours a day/i.test(config.hours || ''),
    about: story.length ? story : [profile.copy.aboutFallback(business.name, location || 'your area')],
    slogan: config.content?.footerTagline || profile.copy.slogan,
    badge: config.offer?.badge?.trim() || undefined,
    areas: resolveAreas(config),
    area,
    modules,
    gallery,
    beforeAfter,
  }
}
