import type { PreviewConfig, ReviewItem, ServiceItem } from './types'

export type TireServiceKey =
  | 'packages'
  | 'alignment'
  | 'balancing'
  | 'rotation'
  | 'flat'
  | 'tpms'
  | 'brakes'
  | 'mounting'
  | 'used'
  | 'custom'
  | 'wheels'
  | 'new'
  | 'general'

export type QuoteOptionKey =
  | 'new'
  | 'used'
  | 'wheels'
  | 'packages'
  | 'flat'
  | 'mounting'
  | 'rotation'
  | 'brakes'
  | 'alignment'
  | 'other'

export interface TireServiceSpec {
  key: TireServiceKey
  icon: string
  images: number[]
  match: RegExp
  blurb: string
  quote: QuoteOptionKey
}

export const tireImage = (id: number, width = 1200) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`

// Order matters: the first match wins, so "wheel alignment" and "wheel balancing" resolve before plain wheels.
export const TIRE_SERVICE_SPECS: TireServiceSpec[] = [
  { key: 'packages', icon: 'Package', images: [34386153, 16033914], match: /package/i, blurb: 'Wheels and tires matched to your vehicle, mounted, balanced and ready to roll.', quote: 'packages' },
  { key: 'alignment', icon: 'Crosshair', images: [38324578], match: /align/i, blurb: 'Pulling or uneven wear corrected so new tires last longer.', quote: 'alignment' },
  { key: 'balancing', icon: 'Gauge', images: [3806249, 9518257], match: /balanc|vibrat/i, blurb: 'Wheels balanced to stop the shake at highway speed and even out wear.', quote: 'mounting' },
  { key: 'rotation', icon: 'RefreshCw', images: [17600886, 41253565], match: /rotat/i, blurb: 'Regular rotations that spread the wear and get more miles from every set.', quote: 'rotation' },
  { key: 'flat', icon: 'LifeBuoy', images: [19499388, 41253542], match: /flat|punct|patch|plug|tire repair|leak/i, blurb: 'Nails, screws and slow leaks found and patched when the tire can be saved.', quote: 'flat' },
  { key: 'tpms', icon: 'Activity', images: [3807695], match: /tpms|pressure sensor|valve stem/i, blurb: 'Tire pressure sensors tested, replaced and reset so the warning light stays off.', quote: 'other' },
  { key: 'brakes', icon: 'Disc', images: [41657506, 35832746], match: /brake/i, blurb: 'Pads, rotors and calipers checked while the wheels are already off.', quote: 'brakes' },
  { key: 'mounting', icon: 'Wrench', images: [11198985, 6870311], match: /mount|install/i, blurb: 'Tires mounted and installed with the right equipment and torqued to spec.', quote: 'mounting' },
  { key: 'used', icon: 'Recycle', images: [9576099, 1301410], match: /used|pre.?owned|second.?hand/i, blurb: 'Quality used tires in popular sizes for drivers who need a safe set on a budget.', quote: 'used' },
  { key: 'custom', icon: 'Sparkles', images: [38539124, 17710764], match: /custom|upgrade|lift|level/i, blurb: 'Custom wheel setups that change the whole look of your truck, SUV or car.', quote: 'wheels' },
  { key: 'wheels', icon: 'CircleDot', images: [36542654, 30474839, 35612805], match: /wheel|rim|mag/i, blurb: 'Aftermarket wheels and rims in modern styles, finishes and sizes.', quote: 'wheels' },
  { key: 'new', icon: 'Circle', images: [5640639, 3807167, 20303832], match: /tire|tyre/i, blurb: 'New tires for cars, trucks and SUVs, from everyday value to premium brands.', quote: 'new' },
]

const GENERAL_SPEC: TireServiceSpec = {
  key: 'general',
  icon: 'Wrench',
  images: [6870331, 11198985],
  match: /./,
  blurb: 'Tire and wheel service done right.',
  quote: 'other',
}

export const QUOTE_OPTIONS: Record<QuoteOptionKey, { label: string; short: string; icon: string }> = {
  new: { label: 'New tires', short: 'New tires', icon: 'Circle' },
  used: { label: 'Used tires', short: 'Used tires', icon: 'Recycle' },
  wheels: { label: 'Custom wheels & rims', short: 'Wheels & rims', icon: 'CircleDot' },
  packages: { label: 'Tire & wheel package', short: 'Package', icon: 'Package' },
  flat: { label: 'Flat tire repair', short: 'Flat repair', icon: 'LifeBuoy' },
  mounting: { label: 'Mounting & balancing', short: 'Mount & balance', icon: 'Wrench' },
  rotation: { label: 'Tire rotation', short: 'Rotation', icon: 'RefreshCw' },
  brakes: { label: 'Brake service', short: 'Brakes', icon: 'Disc' },
  alignment: { label: 'Wheel alignment', short: 'Alignment', icon: 'Crosshair' },
  other: { label: 'Something else', short: 'Other', icon: 'MessageSquare' },
}

// Tire and wheel quotes never apply to repair-only requests, so the form asks size/count only when it matters.
export const SIZE_RELEVANT = new Set<QuoteOptionKey>(['new', 'used', 'packages', 'wheels', 'mounting'])
export const WHEEL_SIZES = ['15"', '16"', '17"', '18"', '20"', '22"', '24"+', 'Not sure']
export const TIRE_COUNTS = ['1', '2', '4', 'Full set + spare']

export interface QuickMatch {
  id: string
  problem: string
  detail: string
  icon: string
  quote: QuoteOptionKey
  answer: string
  requires?: TireServiceKey[]
}

export const QUICK_MATCHES: QuickMatch[] = [
  { id: 'flat', problem: 'Flat or losing air', detail: 'Nail, screw, slow leak or a blowout', icon: 'LifeBuoy', quote: 'flat', answer: 'Most punctures in the tread can be patched. If the tire is not repairable, we can quote a replacement on the spot.' },
  { id: 'worn', problem: 'Worn or bald tires', detail: 'Low tread, cracks or a failed inspection', icon: 'Circle', quote: 'new', answer: 'Tell us your size and budget. We quote new and, when available, quality used options so you can choose.' },
  { id: 'vibration', problem: 'Shaking or vibration', detail: 'Steering wheel shakes at speed', icon: 'Gauge', quote: 'mounting', answer: 'Vibration usually means an out-of-balance wheel or uneven wear. A balance and rotation often fixes it.' },
  { id: 'upgrade', problem: 'Upgrade my look', detail: 'New wheels, bigger tires, a fresh stance', icon: 'Sparkles', quote: 'wheels', answer: 'Pick a style and size. We check fitment for your vehicle and quote wheels alone or as a mounted package.', requires: ['wheels', 'custom', 'packages'] },
  { id: 'brakes', problem: 'Squeaking brakes', detail: 'Grinding, squealing or a soft pedal', icon: 'Disc', quote: 'brakes', answer: 'We inspect pads and rotors and quote the repair before any work starts.', requires: ['brakes'] },
]

export type WheelStyle = 'black' | 'chrome' | 'gold' | 'truck'

export const WHEEL_STYLES: Array<{ id: WheelStyle | 'all'; label: string }> = [
  { id: 'all', label: 'All styles' },
  { id: 'black', label: 'Black & gloss' },
  { id: 'chrome', label: 'Chrome & machined' },
  { id: 'gold', label: 'Gold & bronze' },
  { id: 'truck', label: 'Truck & off-road' },
]

export interface WheelShowcaseItem {
  id: number
  name: string
  finish: string
  style: WheelStyle
  fits: string
}

export const WHEEL_SHOWCASE: WheelShowcaseItem[] = [
  { id: 32609646, name: 'Split-spoke', finish: 'Gloss black', style: 'black', fits: 'Cars & SUVs' },
  { id: 34386153, name: 'Lifted truck setup', finish: 'Black with all-terrains', style: 'truck', fits: 'Trucks' },
  { id: 35612805, name: 'Deep-lip', finish: 'Polished chrome', style: 'chrome', fits: 'Cars & trucks' },
  { id: 13387441, name: 'Mesh', finish: 'Gold with polished lip', style: 'gold', fits: 'Cars' },
  { id: 30474839, name: 'Twin-spoke', finish: 'Satin black', style: 'black', fits: 'Cars & SUVs' },
  { id: 37534895, name: 'Truck wheel', finish: 'Polished aluminum', style: 'chrome', fits: 'Trucks & work vehicles' },
  { id: 9331811, name: 'Multi-spoke', finish: 'Bronze gold', style: 'gold', fits: 'Cars' },
  { id: 16033914, name: 'Off-road package', finish: 'Black with mud-terrains', style: 'truck', fits: 'Trucks & Jeeps' },
  { id: 39370861, name: 'Five-spoke', finish: 'Machined face', style: 'chrome', fits: 'Cars & SUVs' },
  { id: 41657506, name: 'Performance', finish: 'Gloss black', style: 'black', fits: 'Sports cars' },
  { id: 38539124, name: 'Leveled pickup', finish: 'Black on white', style: 'truck', fits: 'Trucks' },
  { id: 36542654, name: 'Directional', finish: 'Gunmetal', style: 'black', fits: 'Cars & SUVs' },
]

export interface TireServiceView {
  key: TireServiceKey
  name: string
  description: string
  icon: string
  image: string
  quote: QuoteOptionKey
}

export interface HoursRow {
  day: number
  label: string
  hours: string
}

export interface TirePresentation {
  headline: string
  subheadline: string
  heroImage: string
  services: TireServiceView[]
  offers: Record<'new' | 'used' | 'wheels' | 'packages' | 'brakes' | 'trailer' | 'sameDay', boolean>
  quoteOptions: QuoteOptionKey[]
  quickMatches: QuickMatch[]
  rating?: number
  reviewCount?: number
  reviews: ReviewItem[]
  reviewUrl?: string
  profileUrl?: string
  mapQuery: string
  location: string
  hours: HoursRow[] | null
  openEveryDay: boolean
  about: string[]
  slogan: string
}

export function tireServiceSpecFor(text: string): TireServiceSpec {
  return TIRE_SERVICE_SPECS.find((spec) => spec.match.test(text)) || GENERAL_SPEC
}

function asServiceItems(services: PreviewConfig['services']): ServiceItem[] {
  return (services as Array<ServiceItem | string>)
    .map((service) => (typeof service === 'string' ? { name: service, description: '' } : service))
    .filter((service) => service.name?.trim())
}

export function resolveTireServices(config: PreviewConfig): TireServiceView[] {
  const used = new Set<number>()
  return asServiceItems(config.services).map((service) => {
    const spec = tireServiceSpecFor(service.name)
    const id = spec.images.find((candidate) => !used.has(candidate)) ?? spec.images[0]
    used.add(id)
    return {
      key: spec.key,
      name: service.name.trim(),
      description: service.description?.trim() || spec.blurb,
      icon: service.icon || spec.icon,
      image: service.image || tireImage(id, 900),
      quote: spec.quote,
    }
  })
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY_PATTERN = '(sun|mon|tue|wed|thu|fri|sat)[a-z]*\\.?(?![a-z])'

const DAY_RANGE = `${DAY_PATTERN}(?:\\s*(?:-|–|—|to|through)\\s*${DAY_PATTERN})?`.replace(/\(sun/g, '(?:sun')

/** People also write "Monday–Friday, 9 AM–5 PM. Sunday closed." and "Open 24 hours, Monday through Sunday". */
function tidyHours(text: string): string {
  return text
    .replace(/\.\s*$/, '')
    .replace(new RegExp(`^\\s*open (?:24\\s*/\\s*7|24 hours),?\\s*(${DAY_RANGE})\\s*$`, 'i'), '$1 Open 24 hours')
    .replace(new RegExp(`(${DAY_RANGE}),\\s*(?=\\d|open|closed)`, 'gi'), '$1 ')
    .replace(/\.\s+(?=(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\b)/gi, '; ')
}

/** Parses "Monday–Saturday 8 AM–7 PM, Sunday 9 AM–6 PM" style strings; returns null when unsure. */
export function parseHours(text?: string): HoursRow[] | null {
  if (!text?.trim()) return null
  const table = new Map<number, string>()
  const segment = new RegExp(`^${DAY_PATTERN}(?:\\s*(?:-|–|—|to|through)\\s*${DAY_PATTERN})?\\s*:?\\s*(.+)$`, 'i')
  for (const part of tidyHours(text).split(/[,;\n|]/)) {
    const match = segment.exec(part.trim())
    if (!match) continue
    const start = DAYS.indexOf(match[1].toLowerCase())
    const end = match[2] ? DAYS.indexOf(match[2].toLowerCase()) : start
    // "may vary" or "and Sunday, except…" doesn't fit a table. The page shows the shop's own sentence instead.
    if (!/\d|closed|appointment/i.test(match[3]) || /^and\b/i.test(match[3]) || match[3].length > 45) return null
    const hours = match[3].trim().replace(/\s*[-–—]\s*/g, ' – ').replace(/(\d)\s*([ap])\.?m\b\.?/gi, (_, digit: string, half: string) => `${digit} ${half.toUpperCase()}M`)
    for (let offset = 0; offset < 7; offset++) {
      const day = (start + offset) % 7
      table.set(day, hours)
      if (day === end) break
    }
  }
  if (table.size < 5) return null
  return [1, 2, 3, 4, 5, 6, 0].map((day) => ({ day, label: DAY_LABELS[day], hours: table.get(day) || 'Closed' }))
}

export function resolveTirePresentation(config: PreviewConfig): TirePresentation {
  const { business } = config
  const location = [business.city, business.state].filter(Boolean).join(', ')
  const services = resolveTireServices(config)
  const keys = new Set(services.map((service) => service.key))
  const placeId = (config.googleBusinessProfile?.placeId || config.placeId || '').trim()
  const allText = [config.offer?.shortText, config.hero?.subheadline, config.about?.story, ...services.map((service) => `${service.name} ${service.description}`)].join(' ')
  const hours = parseHours(config.hours)

  const offers = {
    new: keys.has('new') || !keys.has('used'),
    used: keys.has('used'),
    wheels: keys.has('wheels') || keys.has('custom') || keys.has('packages'),
    packages: keys.has('packages') || ((keys.has('wheels') || keys.has('custom')) && (keys.has('new') || keys.has('mounting'))),
    brakes: keys.has('brakes'),
    trailer: services.some((service) => /trailer/i.test(service.name)),
    sameDay: /same.?day/i.test(allText),
  }

  const quoteOptions = (Object.keys(QUOTE_OPTIONS) as QuoteOptionKey[]).filter((key) => {
    if (key === 'other' || key === 'new' || key === 'flat' || key === 'mounting') return true
    if (key === 'used') return offers.used
    if (key === 'wheels') return offers.wheels
    if (key === 'packages') return offers.packages
    if (key === 'brakes') return offers.brakes
    return services.some((service) => service.quote === key)
  })

  const story = (config.about?.story || '').split(/\n{2,}/).map((part) => part.trim()).filter(Boolean)

  return {
    headline: config.hero?.headline?.trim() || `Tires & Wheels in ${business.city || 'Your Area'}`,
    subheadline:
      config.hero?.subheadline?.trim() ||
      `New and used tires, custom wheels and fast tire service in ${location || 'your area'}. Tell us your vehicle and we quote it fast.`,
    heroImage: config.hero?.backgroundImage || tireImage(32609646, 2000),
    services,
    offers,
    quoteOptions,
    quickMatches: QUICK_MATCHES.filter((match) => !match.requires || match.requires.some((key) => keys.has(key))),
    rating: config.googleBusinessProfile?.rating ?? config.socialProof?.googleRating,
    reviewCount: config.googleBusinessProfile?.reviewCount ?? config.socialProof?.totalReviews,
    reviews: (config.sampleReviews || []).filter((review) => review.kind === 'genuine' && review.text?.trim()),
    reviewUrl: placeId ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}` : undefined,
    profileUrl: config.googleBusinessProfile?.profileUrl || (placeId ? `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}` : undefined),
    mapQuery: encodeURIComponent(business.address || [business.name, location].filter(Boolean).join(' ')),
    location,
    hours,
    openEveryDay: Boolean(hours && hours.every((row) => row.hours !== 'Closed')),
    about: story.length
      ? story
      : [`${business.name} is a tire and wheel shop in ${location || 'your area'}. We help drivers find the right tires for their vehicle and budget, and fix tire problems fast.`],
    slogan: config.content?.footerTagline || 'Roll out on the right set.',
  }
}
