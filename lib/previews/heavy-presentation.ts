import type { PreviewConfig, ReviewItem, ServiceItem } from './types'

export type HeavyServiceKey =
  | 'hydraulic'
  | 'brakes'
  | 'cooling'
  | 'electrical'
  | 'fuel'
  | 'agriculture'
  | 'construction'
  | 'mobile'
  | 'diesel'
  | 'truck'
  | 'diagnostics'
  | 'maintenance'
  | 'heavy'
  | 'automotive'
  | 'general'

export interface HeavyServiceSpec {
  key: HeavyServiceKey
  icon: string
  images: number[]
  match: RegExp
  blurb: string
}

export const heavyImage = (id: number, width = 1200) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`

// Order matters: the first match wins, so specific systems come before broad equipment words.
export const HEAVY_SERVICE_SPECS: HeavyServiceSpec[] = [
  { key: 'hydraulic', icon: 'Droplets', images: [36532643, 32489252], match: /hydraulic|cylinder|\bhoses?\b/i, blurb: 'Leaking cylinders, weak lift and failed hoses traced, rebuilt and pressure-tested.' },
  { key: 'brakes', icon: 'Disc', images: [7006667, 7541351], match: /brake/i, blurb: 'Air and hydraulic brake systems inspected, adjusted and repaired to spec.' },
  { key: 'cooling', icon: 'Thermometer', images: [7541351, 7006667], match: /cool|radiator|overheat/i, blurb: 'Overheating diagnosed and radiators, pumps and hoses repaired before they cost you an engine.' },
  { key: 'electrical', icon: 'Zap', images: [7006667, 7541356], match: /electric|wiring|battery|starter|alternator/i, blurb: 'No-starts, charging faults and wiring problems tracked down and fixed at the source.' },
  { key: 'fuel', icon: 'Fuel', images: [7541356, 6720519], match: /fuel|injector|injection/i, blurb: 'Hard starts, smoke and power loss traced through injectors, pumps and filters.' },
  { key: 'agriculture', icon: 'Tractor', images: [12982186, 33786999, 14976214], match: /agri|farm|tractor|combine|harvest/i, blurb: 'Tractors, combines and farm machinery repaired so you never lose a season.' },
  { key: 'construction', icon: 'Construction', images: [15109998, 10071297, 11973729], match: /construction|excavator|skid|dozer|loader|backhoe|earthmov/i, blurb: 'Excavators, skid steers, dozers and loaders repaired in the shop or on your job site.' },
  { key: 'mobile', icon: 'Truck', images: [31103436, 12809823], match: /mobile|on.?site|field|breakdown|roadside/i, blurb: 'We come to your job site, farm or yard, so broken equipment does not have to be hauled in.' },
  { key: 'diesel', icon: 'Cog', images: [6720519, 7541356], match: /diesel|engine/i, blurb: 'Diesel engines diagnosed and repaired, from injectors and turbos to full overhauls.' },
  { key: 'truck', icon: 'Truck', images: [7019604, 7541351], match: /truck|semi|18.?wheeler|trailer/i, blurb: 'Heavy-duty and commercial trucks repaired fast, because a parked truck makes no money.' },
  { key: 'diagnostics', icon: 'Gauge', images: [7541356, 6720519], match: /diagnos|troubleshoot|inspection/i, blurb: 'Accurate diagnostics that find the real problem the first time, not a parts-cannon guess.' },
  { key: 'maintenance', icon: 'ShieldCheck', images: [7541351, 7006667], match: /prevent|maintenance|fleet|service plan/i, blurb: 'Scheduled maintenance that catches small problems before they turn into downtime.' },
  { key: 'heavy', icon: 'HardHat', images: [11973729, 12809823, 15109998], match: /heavy|equipment|machinery|machine/i, blurb: 'Heavy-duty equipment of every make repaired by mechanics who work on it every day.' },
  { key: 'automotive', icon: 'Car', images: [3807277, 7541356], match: /auto|car\b|cars\b|vehicle|pickup/i, blurb: 'Everyday cars, pickups and SUVs repaired by the same experienced mechanics.' },
]

const GENERAL_SPEC: HeavyServiceSpec = {
  key: 'general',
  icon: 'Wrench',
  images: [12809823, 7541351],
  match: /./,
  blurb: 'Mechanical repairs done right the first time.',
}

export const HEAVY_EQUIPMENT_TYPES = [
  { label: 'Heavy-duty truck', icon: 'Truck' },
  { label: 'Construction equipment', icon: 'Construction' },
  { label: 'Excavator', icon: 'Shovel' },
  { label: 'Skid steer', icon: 'Forklift' },
  { label: 'Agricultural equipment', icon: 'Wheat' },
  { label: 'Tractor', icon: 'Tractor' },
  { label: 'Passenger vehicle', icon: 'Car' },
  { label: 'Other machinery', icon: 'Cog' },
] as const

const DEFAULT_THEMES = [
  { title: 'Mechanical expertise', description: 'Mechanics who know heavy equipment and diesel inside out.' },
  { title: 'Accurate diagnostics', description: 'The real problem found the first time.' },
  { title: 'Fair pricing', description: 'Honest quotes before any work starts.' },
  { title: 'Professional service', description: 'Clear communication from call to handoff.' },
  { title: 'On-site repairs', description: 'Repairs done where the equipment sits.' },
]

export interface HeavyServiceView {
  key: HeavyServiceKey
  name: string
  description: string
  icon: string
  image: string
}

export interface HeavyPresentation {
  headline: string
  subheadline: string
  heroImage: string
  aboutImage: string
  slogan: string
  services: HeavyServiceView[]
  themes: Array<{ title: string; description: string }>
  badges: Array<{ icon: string; label: string; description: string }>
  rating?: number
  reviewCount?: number
  reviews: ReviewItem[]
  reviewUrl?: string
  mapQuery: string
  location: string
  hasMobile: boolean
}

export function heavyServiceSpecFor(text: string): HeavyServiceSpec {
  return HEAVY_SERVICE_SPECS.find((spec) => spec.match.test(text)) || GENERAL_SPEC
}

function asServiceItems(services: PreviewConfig['services']): ServiceItem[] {
  return (services as Array<ServiceItem | string>).map((service) =>
    typeof service === 'string' ? { name: service, description: '' } : service
  )
}

export function resolveHeavyServices(config: PreviewConfig): HeavyServiceView[] {
  const used = new Set<number>()
  return asServiceItems(config.services).map((service) => {
    const spec = heavyServiceSpecFor(service.name)
    const id = spec.images.find((candidate) => !used.has(candidate)) ?? spec.images[0]
    used.add(id)
    return {
      key: spec.key,
      name: service.name,
      description: service.description?.trim() || spec.blurb,
      icon: service.icon || spec.icon,
      image: service.image || heavyImage(id, 900),
    }
  })
}

export function resolveHeavyPresentation(config: PreviewConfig): HeavyPresentation {
  const { business } = config
  const location = [business.city, business.state].filter(Boolean).join(', ')
  const services = resolveHeavyServices(config)
  const placeId = config.googleBusinessProfile?.placeId || config.placeId
  const reviews = (config.sampleReviews || []).filter((review) => review.kind === 'genuine')

  return {
    headline: config.hero?.headline || `Heavy Equipment & Diesel Repair in ${business.city}`,
    subheadline: config.hero?.subheadline || `Heavy-duty equipment, diesel engine and mobile repair in ${location}. Less downtime, back to work faster.`,
    heroImage: config.hero?.backgroundImage || heavyImage(39482368, 2000),
    aboutImage: config.about?.image || heavyImage(12809823, 1200),
    slogan: config.content?.footerTagline || 'Back to work, faster.',
    services,
    themes: config.content?.whyUsReasons?.length
      ? config.content.whyUsReasons.map(({ title, description }) => ({ title, description }))
      : DEFAULT_THEMES,
    badges: config.socialProof?.badges || [],
    rating: config.googleBusinessProfile?.rating ?? config.socialProof?.googleRating,
    reviewCount: config.googleBusinessProfile?.reviewCount ?? config.socialProof?.totalReviews,
    reviews,
    reviewUrl: placeId ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}` : undefined,
    mapQuery: encodeURIComponent(business.address || location),
    location,
    hasMobile: services.some((service) => service.key === 'mobile'),
  }
}
