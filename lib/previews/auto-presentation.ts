import type { PreviewConfig, ReviewItem, ServiceItem } from './types'

export const AUTO_CATEGORIES = [
  'auto-repair',
  'brake-shop',
  'transmission-shop',
  'diesel-repair',
  'auto-ac',
  'auto-electrical',
  'tune-up',
  'body-shop',
  'radiator-repair',
  'muffler-shop',
  'oil-change',
  'wheel-alignment',
  'tire-shop',
] as const

export type AutoCategory = (typeof AUTO_CATEGORIES)[number]

export const AUTO_GOOGLE_CATEGORIES: Record<AutoCategory, string[]> = {
  'auto-repair': ['Mechanic', 'Auto repair shop', 'Car repair and maintenance service'],
  'brake-shop': ['Brake shop'],
  'transmission-shop': ['Transmission shop'],
  'diesel-repair': ['Diesel engine repair service'],
  'auto-ac': ['Auto air conditioning service'],
  'auto-electrical': ['Auto electrical service'],
  'tune-up': ['Auto tune up service'],
  'body-shop': ['Auto body shop'],
  'radiator-repair': ['Auto radiator repair service'],
  'muffler-shop': ['Muffler shop'],
  'oil-change': ['Oil change service'],
  'wheel-alignment': ['Wheel alignment service'],
  'tire-shop': ['Tire shop'],
}

export type AutoServiceKey =
  | 'diesel'
  | 'transmission'
  | 'diagnostics'
  | 'brakes'
  | 'ac'
  | 'cooling'
  | 'exhaust'
  | 'alignment'
  | 'tires'
  | 'electrical'
  | 'oil'
  | 'body'
  | 'maintenance'
  | 'engine'
  | 'general'

const pexels = (id: number, width = 1200) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`

export interface AutoServiceSpec {
  key: AutoServiceKey
  label: string
  icon: string
  image: number
  match: RegExp
  blurb: string
  checks: string[]
}

// Order matters: the first match wins, so specific keys come before broad ones.
export const AUTO_SERVICE_SPECS: AutoServiceSpec[] = [
  {
    key: 'diesel',
    label: 'Diesel Repair',
    icon: 'Truck',
    image: 6720521,
    match: /diesel|duramax|power ?stroke|cummins|semi|heavy.?duty/i,
    blurb: 'Diesel engines, injectors, and heavy-duty trucks diagnosed and repaired.',
    checks: ['Scan engine and emissions codes', 'Check fuel and injection system', 'Quote the fix before work starts'],
  },
  {
    key: 'transmission',
    label: 'Transmission Repair',
    icon: 'Cog',
    image: 4489720,
    match: /transmission|clutch|gear ?box|differential|drivetrain|cv (axle|joint)|axle|4x4|transfer case/i,
    blurb: 'Slipping, hard shifts, or leaks checked and repaired, from fluid service to rebuilds.',
    checks: ['Road test and scan for shift codes', 'Inspect fluid condition and leaks', 'Explain repair vs. rebuild options'],
  },
  {
    key: 'diagnostics',
    label: 'Engine Diagnostics',
    icon: 'Gauge',
    image: 4116193,
    match: /diagnos|check engine|engine light|scan|computer|obd|warning light|drivability/i,
    blurb: 'Check engine light on? We find the real cause instead of guessing with parts.',
    checks: ['Read and interpret trouble codes', 'Test the parts behind the code', 'Show you what we found'],
  },
  {
    key: 'brakes',
    label: 'Brake Repair',
    icon: 'Disc',
    image: 3642618,
    match: /brake|rotor|caliper|\babs\b|brake pads?/i,
    blurb: 'Pads, rotors, calipers, and fluid inspected and replaced only when needed.',
    checks: ['Measure pads and rotors', 'Check fluid, lines, and calipers', 'Quote before we replace anything'],
  },
  {
    key: 'ac',
    label: 'A/C & Heating',
    icon: 'Snowflake',
    image: 4116220,
    match: /a\/c|\bac\b|air ?condition|climate|heater|heating|refrigerant|freon|recharge/i,
    blurb: 'Warm air from the vents? We test, find leaks, and recharge or repair the system.',
    checks: ['Test vent temperature and pressures', 'Look for refrigerant leaks', 'Recharge or repair the system'],
  },
  {
    key: 'cooling',
    label: 'Radiator & Cooling',
    icon: 'Thermometer',
    image: 6720530,
    match: /radiator|coolant|cooling|overheat|water pump|thermostat|hoses?\b/i,
    blurb: 'Overheating, leaks, or a sweet smell? Radiators, water pumps, and hoses repaired.',
    checks: ['Pressure-test the cooling system', 'Inspect radiator, hoses, and pump', 'Flush or replace what failed'],
  },
  {
    key: 'exhaust',
    label: 'Exhaust & Muffler',
    icon: 'Wind',
    image: 5233284,
    match: /exhaust|muffler|catalytic|converter|emission|smog|tail ?pipe/i,
    blurb: 'Loud exhaust, rattles, or failed emissions fixed with welding and replacement parts.',
    checks: ['Inspect pipes, hangers, and muffler', 'Check for leaks and rattles', 'Repair or replace damaged parts'],
  },
  {
    key: 'alignment',
    label: 'Alignment & Suspension',
    icon: 'Crosshair',
    image: 4489732,
    match: /align|suspension|steering|shocks?\b|struts?\b|front.?end|tie rod|ball joint|control arm/i,
    blurb: 'Pulling, shaking, or uneven tire wear corrected with alignment and suspension work.',
    checks: ['Check steering and suspension parts', 'Measure alignment angles', 'Adjust to spec and road test'],
  },
  {
    key: 'tires',
    label: 'Tires & Wheels',
    icon: 'CircleDot',
    image: 3807167,
    match: /tire|tyre|wheel|rotation|balanc|flat|rim|tpms/i,
    blurb: 'New tires, rotations, balancing, and flat repairs to keep you rolling safely.',
    checks: ['Check tread depth and pressure', 'Inspect for damage and wear', 'Mount, balance, or repair'],
  },
  {
    key: 'electrical',
    label: 'Battery & Electrical',
    icon: 'BatteryCharging',
    image: 4116224,
    match: /electric|battery|alternator|starter|wiring|charging|fuse|lights?\b|no.?start|won.?t start/i,
    blurb: 'Dead batteries, no-starts, and electrical gremlins tracked down and fixed.',
    checks: ['Test battery and charging system', 'Trace wiring and fuses', 'Repair the root cause'],
  },
  {
    key: 'oil',
    label: 'Oil Change',
    icon: 'Droplets',
    image: 13065700,
    match: /oil|lube|filter|fluid/i,
    blurb: 'Oil and filter changed with a quick check of fluids, belts, and tires.',
    checks: ['Drain and refill with the right oil', 'Replace the filter', 'Top off fluids and check belts'],
  },
  {
    key: 'body',
    label: 'Collision & Body Work',
    icon: 'Car',
    image: 4489760,
    match: /body|collision|dent|paint|bumper|scratch|frame|glass|windshield|fender/i,
    blurb: 'Dents, scratches, and collision damage repaired and refinished to match.',
    checks: ['Inspect damage and hidden parts', 'Write a clear repair estimate', 'Repair, paint, and match the finish'],
  },
  {
    key: 'maintenance',
    label: 'Tune-Ups & Maintenance',
    icon: 'ClipboardCheck',
    image: 6870320,
    match: /tune|spark|ignition|maintenance|inspection|mileage|schedul|pre.?purchase|fleet|service/i,
    blurb: 'Factory-scheduled maintenance and tune-ups that keep small problems from getting expensive.',
    checks: ['Follow the maintenance schedule', 'Replace plugs, filters, and belts as due', 'Note anything coming up soon'],
  },
  {
    key: 'engine',
    label: 'Engine Repair',
    icon: 'Wrench',
    image: 13065690,
    match: /engine|motor|timing|head gasket|rebuild|belt|misfire/i,
    blurb: 'Misfires, leaks, timing belts, and major engine repairs handled in-house.',
    checks: ['Diagnose noises, leaks, and misfires', 'Explain the repair options', 'Fix it and road test'],
  },
]

const GENERAL_SPEC: AutoServiceSpec = {
  key: 'general',
  label: 'General Auto Repair',
  icon: 'Wrench',
  image: 3807277,
  match: /./,
  blurb: 'Everyday repairs for cars, trucks, and SUVs.',
  checks: ['Listen to what is going on', 'Inspect and diagnose', 'Quote before we start'],
}

const GENERAL_IMAGES = [3807277, 5835359, 4489702, 6870330, 3822843]

const CATEGORY_HERO: Record<AutoCategory, number> = {
  'auto-repair': 8986070,
  'brake-shop': 3642618,
  'transmission-shop': 4489720,
  'diesel-repair': 6720521,
  'auto-ac': 4116220,
  'auto-electrical': 4116224,
  'tune-up': 13065690,
  'body-shop': 4489760,
  'radiator-repair': 6720530,
  'muffler-shop': 5233284,
  'oil-change': 13065700,
  'wheel-alignment': 6870330,
  'tire-shop': 3807167,
}

const CATEGORY_LABEL: Record<AutoCategory, string> = {
  'auto-repair': 'Auto Repair',
  'brake-shop': 'Brake Repair',
  'transmission-shop': 'Transmission Repair',
  'diesel-repair': 'Diesel Repair',
  'auto-ac': 'Auto A/C Repair',
  'auto-electrical': 'Auto Electrical Repair',
  'tune-up': 'Tune-Ups & Maintenance',
  'body-shop': 'Collision & Body Repair',
  'radiator-repair': 'Radiator Repair',
  'muffler-shop': 'Exhaust & Muffler Repair',
  'oil-change': 'Oil Changes',
  'wheel-alignment': 'Wheel Alignment',
  'tire-shop': 'Tires & Wheels',
}

const CATEGORY_SERVICE_KEY: Partial<Record<AutoCategory, AutoServiceKey>> = {
  'brake-shop': 'brakes',
  'transmission-shop': 'transmission',
  'diesel-repair': 'diesel',
  'auto-ac': 'ac',
  'auto-electrical': 'electrical',
  'tune-up': 'maintenance',
  'body-shop': 'body',
  'radiator-repair': 'cooling',
  'muffler-shop': 'exhaust',
  'oil-change': 'oil',
  'wheel-alignment': 'alignment',
  'tire-shop': 'tires',
}

export interface AutoSymptom {
  label: string
  key: AutoServiceKey
}

export const AUTO_SYMPTOMS: AutoSymptom[] = [
  { label: 'Check engine light is on', key: 'diagnostics' },
  { label: 'Brakes squeal or grind', key: 'brakes' },
  { label: "Car won't start", key: 'electrical' },
  { label: 'A/C blows warm air', key: 'ac' },
  { label: 'Engine is overheating', key: 'cooling' },
  { label: 'Shakes or pulls to one side', key: 'alignment' },
  { label: 'Slipping or hard shifts', key: 'transmission' },
  { label: 'Loud exhaust or rattling', key: 'exhaust' },
  { label: 'Oil change is due', key: 'oil' },
  { label: 'Tires worn or losing air', key: 'tires' },
  { label: 'Dents or collision damage', key: 'body' },
  { label: 'Diesel losing power or smoking', key: 'diesel' },
  { label: 'Rough idle or misfire', key: 'engine' },
  { label: 'Maintenance is due', key: 'maintenance' },
]

export interface AutoServiceView {
  name: string
  description: string
  key: AutoServiceKey
  icon: string
  image: string
  checks: string[]
}

export interface AutoPresentation {
  category: AutoCategory
  categoryLabel: string
  headline: string
  subheadline: string
  heroImage: string
  aboutImage: string
  ctaImage: string
  about: string[]
  services: AutoServiceView[]
  symptoms: Array<AutoSymptom & { service: AutoServiceView }>
  reasons: Array<{ title: string; description: string }>
  reviews: ReviewItem[]
  reviewsAreGenuine: boolean
  rating?: number
  reviewCount?: number
}

export function autoServiceSpecFor(text: string): AutoServiceSpec {
  return AUTO_SERVICE_SPECS.find((spec) => spec.match.test(text)) || GENERAL_SPEC
}

export function autoCategoryFromText(text: string): AutoCategory {
  const value = text.toLowerCase()
  for (const [category, labels] of Object.entries(AUTO_GOOGLE_CATEGORIES) as Array<[AutoCategory, string[]]>) {
    if (labels.some((label) => label.toLowerCase() === value.trim())) return category
  }
  if (/mechanic|auto repair|car repair|general repair|complete auto/.test(value)) return 'auto-repair'
  if (/collision|body shop|auto body/.test(value)) return 'body-shop'
  if (/transmission/.test(value)) return 'transmission-shop'
  if (/diesel/.test(value)) return 'diesel-repair'
  if (/brake/.test(value)) return 'brake-shop'
  if (/muffler|exhaust/.test(value)) return 'muffler-shop'
  if (/radiator/.test(value)) return 'radiator-repair'
  if (/air condition|\ba\/?c\b/.test(value)) return 'auto-ac'
  if (/electrical|auto electric/.test(value)) return 'auto-electrical'
  if (/tune.?up/.test(value)) return 'tune-up'
  if (/oil change|lube/.test(value)) return 'oil-change'
  if (/alignment/.test(value)) return 'wheel-alignment'
  if (/tire|tyre/.test(value)) return 'tire-shop'
  return 'auto-repair'
}

function inferCategory(config: PreviewConfig, services: AutoServiceView[]): AutoCategory {
  const gbp = config.googleBusinessProfile?.primaryCategory
  if (gbp) return autoCategoryFromText(gbp)
  const fromName = autoCategoryFromText(config.business.name)
  if (fromName !== 'auto-repair') return fromName
  const distinct = new Set(services.map((service) => service.key))
  if (distinct.size === 1) {
    const only = services[0]?.key
    const match = (Object.entries(CATEGORY_SERVICE_KEY) as Array<[AutoCategory, AutoServiceKey]>).find(([, key]) => key === only)
    if (match) return match[0]
  }
  return 'auto-repair'
}

function toServiceItems(services: PreviewConfig['services']): ServiceItem[] {
  return (services as Array<ServiceItem | string>).map((service) =>
    typeof service === 'string' ? { name: service, description: '' } : service,
  )
}

function specView(key: AutoServiceKey): AutoServiceView {
  const spec = AUTO_SERVICE_SPECS.find((item) => item.key === key) || GENERAL_SPEC
  return {
    name: spec.label,
    description: spec.blurb,
    key: spec.key,
    icon: spec.icon,
    image: pexels(spec.image, 900),
    checks: spec.checks,
  }
}

export function resolveAutoServices(config: PreviewConfig): AutoServiceView[] {
  const used = new Map<number, number>()
  let generalIndex = 0
  return toServiceItems(config.services)
    .filter((service) => service.name?.trim())
    .slice(0, 9)
    .map((service) => {
      const spec = autoServiceSpecFor(`${service.name} ${service.description || ''}`)
      let imageId = spec.image
      if (spec.key === 'general' || (used.get(imageId) || 0) > 0) {
        imageId = GENERAL_IMAGES[generalIndex % GENERAL_IMAGES.length]
        generalIndex += 1
      }
      used.set(imageId, (used.get(imageId) || 0) + 1)
      return {
        name: service.name.trim(),
        description: service.description?.trim() || spec.blurb,
        key: spec.key,
        icon: spec.icon,
        image: service.image || pexels(imageId, 900),
        checks: spec.checks,
      }
    })
}

function exampleReviews(category: AutoCategory, city: string, services: AutoServiceView[]): ReviewItem[] {
  const first = services[0]?.name || CATEGORY_LABEL[category]
  const second = services[1]?.name || 'repair'
  const place = city || 'town'
  return [
    {
      name: 'Marcus T.',
      stars: 5,
      text: `Came in for ${first.toLowerCase()} and they showed me exactly what was wrong before doing anything. Fair price and done the same day.`,
      service: first,
      kind: 'illustrative',
      source: 'default',
    },
    {
      name: 'Jennifer L.',
      stars: 5,
      text: `Finally a shop in ${place} that explains things in plain English. No pressure, no surprise charges on the bill.`,
      kind: 'illustrative',
      source: 'default',
    },
    {
      name: 'David R.',
      stars: 5,
      text: `Booked online in a minute, got a text when it was ready. The ${second.toLowerCase()} was done right and the car drives great.`,
      service: second,
      kind: 'illustrative',
      source: 'default',
    },
  ]
}

const REASONS = [
  { title: 'Estimate before any work', description: 'You approve the price first. If we find something else, we call you before touching it.' },
  { title: 'We show you the problem', description: 'Photos or a walk-through of the worn part, so you know exactly what you are paying for.' },
  { title: 'Urgent vs. can-wait', description: 'We tell you what needs fixing today and what can safely wait, so you can plan.' },
  { title: 'Book in under a minute', description: 'Pick a service, tell us about your vehicle, and we will confirm your time.' },
]

function splitAbout(story: string | undefined, name: string, city: string, label: string): string[] {
  const paragraphs = (story || '').split(/\n{2,}/).map((part) => part.trim()).filter(Boolean)
  if (paragraphs.length) return paragraphs.slice(0, 2)
  return [
    `${name} is a local ${label.toLowerCase()} shop${city ? ` serving drivers in ${city}` : ''}. We work on everyday cars, trucks, and SUVs.`,
    'Tell us what your vehicle is doing, and we will find the cause, explain it, and give you a clear estimate before we start.',
  ]
}

export function resolveAutoPresentation(config: PreviewConfig): AutoPresentation {
  const services = resolveAutoServices(config)
  const category = inferCategory(config, services)
  const categoryLabel = CATEGORY_LABEL[category]
  const city = config.business.city?.trim() || ''

  const keys = new Set(services.map((service) => service.key))
  const generalShop = category === 'auto-repair' || category === 'tune-up'
  const symptoms = AUTO_SYMPTOMS
    .filter((symptom) => keys.has(symptom.key) || (generalShop && symptom.key === 'diagnostics'))
    .map((symptom) => ({
      ...symptom,
      service: services.find((service) => service.key === symptom.key) || specView(symptom.key),
    }))
    .slice(0, 8)

  const supplied = (config.sampleReviews || []).filter((review) => review.text?.trim() && review.name?.trim())
  const genuine = supplied.filter((review) => review.kind === 'genuine' || review.source === 'google')
  const reviews = genuine.length ? genuine : supplied.length ? supplied : exampleReviews(category, city, services)

  const rating = config.googleBusinessProfile?.rating ?? config.socialProof?.googleRating
  const reviewCount = config.googleBusinessProfile?.reviewCount ?? config.socialProof?.totalReviews

  const heroImageId = CATEGORY_HERO[category]
  return {
    category,
    categoryLabel,
    headline: config.hero?.headline?.trim() || `${categoryLabel}${city ? ` in ${city}` : ''}`,
    subheadline:
      config.hero?.subheadline?.trim() ||
      'Tell us what your car is doing. We find the cause, explain it in plain English, and quote it before we start.',
    heroImage: config.hero?.backgroundImage || pexels(heroImageId, 1920),
    aboutImage: config.about?.image || pexels(4489794, 1000),
    ctaImage: pexels(heroImageId === 8986070 ? 4489702 : 8986070, 1920),
    about: splitAbout(config.about?.story, config.business.name, city, categoryLabel),
    services,
    symptoms: symptoms.length >= 3 ? symptoms : [],
    reasons: config.content?.whyUsReasons?.length
      ? config.content.whyUsReasons.slice(0, 4).map(({ title, description }) => ({ title, description }))
      : REASONS,
    reviews: reviews.slice(0, 6),
    reviewsAreGenuine: genuine.length > 0,
    rating: typeof rating === 'number' && rating >= 4 ? rating : undefined,
    reviewCount: typeof reviewCount === 'number' && reviewCount > 0 ? reviewCount : undefined,
  }
}
