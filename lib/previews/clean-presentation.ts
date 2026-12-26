import type { CleaningCategory, PreviewConfig, ReviewItem, ServiceItem } from './types'

export const CLEAN_CATEGORIES = [
  'house-cleaning',
  'commercial-cleaning',
  'carpet-cleaning',
  'upholstery-cleaning',
  'tile-cleaning',
  'leather-cleaning',
  'floor-refinishing',
  'pressure-washing',
  'window-cleaning',
  'gutter-cleaning',
  'graffiti-removal',
  'air-duct-cleaning',
  'dryer-vent-cleaning',
  'chimney-sweep',
  'water-damage',
  'fire-damage',
  'building-restoration',
  'blast-cleaning',
  'water-tank-cleaning',
  'junk-removal',
  'pool-cleaning',
  'dry-cleaner',
  'laundry-service',
  'laundromat',
  'car-detailing',
  'car-wash',
  'boat-cleaning',
] as const

export type CleanCategory = (typeof CLEAN_CATEGORIES)[number]

export const CLEAN_GOOGLE_CATEGORIES: Record<CleanCategory, string[]> = {
  'house-cleaning': ['House cleaning service', 'Cleaning service', 'Cleaners'],
  'commercial-cleaning': ['Commercial cleaning service', 'Janitorial service'],
  'carpet-cleaning': ['Carpet cleaning service'],
  'upholstery-cleaning': ['Upholstery cleaning service'],
  'tile-cleaning': ['Tile cleaning service'],
  'leather-cleaning': ['Leather cleaning service'],
  'floor-refinishing': ['Floor refinishing service', 'Floor sanding and polishing service'],
  'pressure-washing': ['Pressure washing service'],
  'window-cleaning': ['Window cleaning service'],
  'gutter-cleaning': ['Gutter cleaning service'],
  'graffiti-removal': ['Graffiti removal service'],
  'air-duct-cleaning': ['Air duct cleaning service'],
  'dryer-vent-cleaning': ['Dryer vent cleaning service'],
  'chimney-sweep': ['Chimney sweep', 'Chimney services'],
  'water-damage': ['Water damage restoration service'],
  'fire-damage': ['Fire damage restoration service'],
  'building-restoration': ['Building restoration service'],
  'blast-cleaning': ['Blast cleaning service'],
  'water-tank-cleaning': ['Water tank cleaning service'],
  'junk-removal': ['Junk removal service', 'Debris removal service'],
  'pool-cleaning': ['Pool cleaning service'],
  'dry-cleaner': ['Dry cleaner'],
  'laundry-service': ['Laundry service', 'Laundry'],
  laundromat: ['Laundromat'],
  'car-detailing': ['Car detailing service'],
  'car-wash': ['Car wash'],
  'boat-cleaning': ['Boat cleaning service', 'Boat detailing service'],
}

export const CLEAN_GOOGLE_CATEGORY_LABELS = Object.values(CLEAN_GOOGLE_CATEGORIES).flat()

const GENERIC_GOOGLE_LABELS = new Set(['cleaning service', 'cleaners'])

export type CleanServiceKey =
  | 'water-damage'
  | 'fire-damage'
  | 'graffiti'
  | 'blast'
  | 'chimney'
  | 'dryer-vent'
  | 'air-duct'
  | 'gutter'
  | 'window'
  | 'leather'
  | 'upholstery'
  | 'tile'
  | 'floor'
  | 'carpet'
  | 'building'
  | 'pressure'
  | 'tank'
  | 'pool'
  | 'junk'
  | 'dry-clean'
  | 'laundromat'
  | 'laundry'
  | 'boat'
  | 'detailing'
  | 'car-wash'
  | 'construction'
  | 'move'
  | 'rental'
  | 'deep'
  | 'commercial'
  | 'house'

const pexels = (id: number, width = 1200) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`

export interface CleanServiceSpec {
  key: CleanServiceKey
  label: string
  icon: string
  images: number[]
  match: RegExp
  blurb: string
  includes: string[]
  issues: string[]
}

// Order matters: the first match wins, so specific keys come before broad ones.
export const CLEAN_SERVICE_SPECS: CleanServiceSpec[] = [
  {
    key: 'water-damage',
    label: 'Water Damage Restoration',
    icon: 'Droplet',
    images: [10631759, 8624464, 30499666],
    match: /water damage|water (restoration|removal|extraction)|flood|leak|\bmou?ld\b|moisture|dry.?out|sewage|burst pipe/i,
    blurb: 'Standing water removed, rooms dried out, and moisture checked before the damage spreads.',
    includes: ['Water extraction and drying', 'Moisture readings room by room', 'Clear documentation of the damage'],
    issues: ['Flooded room or burst pipe', 'Leak stains on the ceiling', 'Musty smell after a leak'],
  },
  {
    key: 'chimney',
    label: 'Chimney Sweep',
    icon: 'Flame',
    images: [34033127, 37704237, 34020199],
    match: /chimney|fireplace|flue|creosote|wood stove/i,
    blurb: 'Creosote and soot swept out and the flue checked so your fireplace burns clean.',
    includes: ['Flue sweep and creosote removal', 'Firebox and damper check', 'Drop cloths, no mess left behind'],
    issues: ['Smoky fireplace or poor draft', 'Fireplace unused for a while', 'Strong smell from the fireplace'],
  },
  {
    key: 'fire-damage',
    label: 'Fire & Smoke Damage Cleanup',
    icon: 'FlameKindling',
    images: [10252687, 16863840],
    match: /fire|smoke|soot/i,
    blurb: 'Soot, smoke residue, and fire debris cleaned up so you can get back into your space.',
    includes: ['Soot and smoke residue cleaned', 'Odor treatment', 'Debris removal and cleanup'],
    issues: ['Smoke or soot on walls', 'Smoke smell that will not go away', 'Fire debris to clear out'],
  },
  {
    key: 'graffiti',
    label: 'Graffiti Removal',
    icon: 'Eraser',
    images: [9244165, 19482473],
    match: /graffiti|vandal|\btags?\b/i,
    blurb: 'Tags removed from brick, concrete, metal, and signs without damaging the surface.',
    includes: ['Surface-safe removal method', 'Shadow and ghosting cleanup', 'Quick response to new tags'],
    issues: ['Graffiti on a wall or sign', 'Tags keep coming back', 'Paint on brick or concrete'],
  },
  {
    key: 'blast',
    label: 'Blast Cleaning',
    icon: 'Zap',
    images: [39460955, 27531733],
    match: /blast|dry ice|paint strip|rust removal|coating removal/i,
    blurb: 'Paint, rust, and grime stripped back to the bare surface with the right blasting media.',
    includes: ['Media matched to the surface', 'Paint, rust, and coating removal', 'Cleanup when we finish'],
    issues: ['Rust or old paint to strip', 'Heavy grime on metal or masonry', 'Surface prep before painting'],
  },
  {
    key: 'boat',
    label: 'Boat Cleaning & Detailing',
    icon: 'Sailboat',
    images: [5416335, 29994840],
    match: /boat|yacht|marine|hull|vessel|pontoon/i,
    blurb: 'Hulls, decks, and interiors washed, polished, and protected from salt and sun.',
    includes: ['Hull and deck wash', 'Polish and wax', 'Interior and vinyl cleaning'],
    issues: ['Boat needs a wash and polish', 'Oxidized or chalky gelcoat'],
  },
  {
    key: 'dryer-vent',
    label: 'Dryer Vent Cleaning',
    icon: 'Fan',
    images: [32588555, 6471914],
    match: /dryer vent|lint/i,
    blurb: 'Lint cleared from the full vent line so clothes dry faster and the dryer runs safer.',
    includes: ['Full vent line cleaned', 'Airflow checked before and after', 'Exterior vent cap cleared'],
    issues: ['Clothes take forever to dry', 'Dryer gets very hot'],
  },
  {
    key: 'air-duct',
    label: 'Air Duct Cleaning',
    icon: 'Wind',
    images: [6471914, 32588555],
    match: /duct|hvac|vent clean|air quality|register/i,
    blurb: 'Dust and debris removed from supply and return ducts for fresher air at home.',
    includes: ['Supply and return vents cleaned', 'Main trunk lines cleared', 'Before and after photos'],
    issues: ['Dusty vents or allergies', 'Musty smell when the AC runs', 'Just finished a renovation'],
  },
  {
    key: 'gutter',
    label: 'Gutter Cleaning',
    icon: 'CloudRain',
    images: [14150330, 34019841],
    match: /gutter|downspout/i,
    blurb: 'Leaves and gunk cleared from gutters and downspouts so rain drains away from the house.',
    includes: ['Gutters cleared by hand', 'Downspouts flushed', 'Debris bagged and hauled away'],
    issues: ['Gutters overflow in the rain', 'Plants growing in the gutters'],
  },
  {
    key: 'window',
    label: 'Window Cleaning',
    icon: 'AppWindow',
    images: [31435403, 8811390, 37440103, 34023076, 6166469],
    match: /window|glass|storefront|\bscreens\b/i,
    blurb: 'Streak-free glass inside and out, plus screens, sills, and tracks.',
    includes: ['Inside and outside glass', 'Screens, sills, and tracks wiped', 'Streak-free finish'],
    issues: ['Streaky or hazy windows', 'Hard water spots on glass', 'Dirty storefront glass'],
  },
  {
    key: 'leather',
    label: 'Leather Cleaning',
    icon: 'Armchair',
    images: [4097999],
    match: /leather/i,
    blurb: 'Leather sofas and chairs cleaned and conditioned so they look and feel right again.',
    includes: ['Gentle leather-safe cleaning', 'Conditioning to prevent cracking', 'Spot and stain treatment'],
    issues: ['Dirty or dried-out leather', 'Stains on a leather sofa'],
  },
  {
    key: 'upholstery',
    label: 'Upholstery Cleaning',
    icon: 'Sofa',
    images: [4401537, 27176672, 30238384],
    match: /upholster|sofa|couch|sectional|mattress clean|(furniture|fabric) clean/i,
    blurb: 'Sofas, sectionals, chairs, and mattresses deep cleaned and freshened.',
    includes: ['Fabric-safe cleaning method', 'Spot and stain treatment', 'Fast dry times'],
    issues: ['Stained sofa or chairs', 'Pet hair and smells in furniture'],
  },
  {
    key: 'tile',
    label: 'Tile & Grout Cleaning',
    icon: 'Grid3x3',
    images: [9462638, 32908422, 5777344],
    match: /\btile|grout|marble|travertine|natural stone|stone floor/i,
    blurb: 'Tile floors and grout lines scrubbed back to their original color.',
    includes: ['Deep scrub of tile and grout', 'Rinse and extraction', 'Grout sealing on request'],
    issues: ['Dark or dirty grout lines', 'Dull tile floors'],
  },
  {
    key: 'floor',
    label: 'Floor Refinishing',
    icon: 'Layers',
    images: [15572622, 5466154],
    match: /refinish|sanding|\bsand\b|hardwood|wood floor|floor (polish|buff|restor|coat)|screen and recoat|epoxy/i,
    blurb: 'Hardwood floors sanded, refinished, and sealed so scratches and wear disappear.',
    includes: ['Sanding down to bare wood', 'Stain color matching', 'Durable protective finish'],
    issues: ['Scratched or dull wood floors', 'Worn finish in high-traffic areas'],
  },
  {
    key: 'carpet',
    label: 'Carpet Cleaning',
    icon: 'Brush',
    images: [6195275, 4176235, 4176226],
    match: /carpet|\brugs?\b|stain|pet odou?r/i,
    blurb: 'Deep carpet cleaning that lifts embedded dirt, stains, and odors.',
    includes: ['Pre-treatment for stains', 'Deep hot water extraction', 'Fast-dry finish'],
    issues: ['Pet stains and odors', 'Traffic lanes and spills', 'Moving in or out'],
  },
  {
    key: 'building',
    label: 'Building Restoration',
    icon: 'Landmark',
    images: [31569140, 31598081, 36054139],
    match: /(building|facade|masonry|brick|stone|historic|exterior) restor|masonry|fa[cç]ade|brick|tuckpoint|repoint|historic|heritage/i,
    blurb: 'Brick, stone, and facades cleaned and restored to bring older buildings back to life.',
    includes: ['Facade and masonry cleaning', 'Repair and repointing', 'Protective treatments'],
    issues: ['Stained or weathered facade', 'Crumbling brick or mortar'],
  },
  {
    key: 'pressure',
    label: 'Pressure Washing',
    icon: 'Droplets',
    images: [12919779],
    match: /pressure|power ?wash|soft ?wash|house wash|driveway|deck|patio|siding|concrete|sidewalk|roof (clean|wash)|fence/i,
    blurb: 'Driveways, siding, decks, and patios washed clean of dirt, mildew, and stains.',
    includes: ['Pressure or soft wash for each surface', 'Driveways, walkways, and patios', 'Siding and house washing'],
    issues: ['Green or black stains on siding', 'Dirty driveway or patio', 'Slippery mildew on the deck'],
  },
  {
    key: 'tank',
    label: 'Water Tank Cleaning',
    icon: 'Database',
    images: [29994840],
    match: /tank|cistern|reservoir/i,
    blurb: 'Tanks drained, scrubbed, and disinfected so stored water stays clean.',
    includes: ['Drain and sludge removal', 'Scrub and disinfect', 'Rinse and refill'],
    issues: ['Water tank due for cleaning', 'Sediment or smell in stored water'],
  },
  {
    key: 'junk',
    label: 'Junk Removal',
    icon: 'Truck',
    images: [7464403, 5933476, 29348622],
    match: /junk|debris|haul|clean.?out|dumpster|demolition|trash|estate|(furniture|appliance|mattress|yard waste|hot tub) removal/i,
    blurb: 'Furniture, appliances, and debris loaded up and hauled away.',
    includes: ['We do all the lifting', 'Donation and recycling when possible', 'Swept clean when we leave'],
    issues: ['Old furniture and junk to haul', 'Construction debris to clear', 'Garage or estate cleanout'],
  },
  {
    key: 'pool',
    label: 'Pool Cleaning',
    icon: 'Waves',
    images: [21327976, 30546817],
    match: /pool|\bspa\b|hot tub/i,
    blurb: 'Skimming, brushing, vacuuming, and water balance to keep the pool swim-ready.',
    includes: ['Skim, brush, and vacuum', 'Water chemistry balanced', 'Filter and equipment check'],
    issues: ['Green or cloudy pool', 'No time for weekly pool care'],
  },
  {
    key: 'dry-clean',
    label: 'Dry Cleaning',
    icon: 'Shirt',
    images: [34590180, 10557065],
    match: /dry.?clean|alteration|tailor|\bpress(ing)?\b|garment|gown|\bsuits?\b/i,
    blurb: 'Suits, dresses, and delicate garments cleaned, pressed, and ready on hangers.',
    includes: ['Stains treated before cleaning', 'Pressed and finished by hand', 'Ready on hangers'],
    issues: ['Suits or delicates to clean', 'Stain on a favorite piece'],
  },
  {
    key: 'laundromat',
    label: 'Self-Service Laundry',
    icon: 'WashingMachine',
    images: [4700410, 4700400, 4700611, 32808776],
    match: /laundromat|self.?serv|coin|washers|card.?operated/i,
    blurb: 'Clean washers and dryers in every size, including big machines for comforters.',
    includes: ['Washers in every size', 'Fast, hot dryers', 'Clean folding space'],
    issues: ['Big loads or comforters', 'Home washer is broken'],
  },
  {
    key: 'laundry',
    label: 'Wash & Fold Laundry',
    icon: 'WashingMachine',
    images: [8774511, 8774365, 11213239],
    match: /laundry|wash.?(and|&|n).?fold|fluff|linen|ironing|pick.?up/i,
    blurb: 'Drop off your laundry and pick it up washed, dried, and neatly folded.',
    includes: ['Washed to your preferences', 'Dried and neatly folded', 'Pickup details confirmed with the business'],
    issues: ['No time for laundry', 'Bedding and towels piling up'],
  },
  {
    key: 'detailing',
    label: 'Car Detailing',
    icon: 'Car',
    images: [5233258, 6870296, 35149470, 14615262, 37809559],
    match: /(auto|car|mobile|vehicle|truck|interior|exterior|full|express) detail|detailing|ceramic|paint correction|headlight|interior shampoo/i,
    blurb: 'Inside-and-out detailing that makes your car look and smell new again.',
    includes: ['Interior vacuum and shampoo', 'Hand wash and wax', 'Paint polish and protection'],
    issues: ['Car interior is a mess', 'Paint looks dull or swirled', 'Getting the car ready to sell'],
  },
  {
    key: 'car-wash',
    label: 'Car Wash',
    icon: 'CarFront',
    images: [4876675, 6872601, 6873088, 6872151],
    match: /car wash|hand wash|express wash|auto wash|wash (club|membership|package)|wash (and|&) wax|touchless|tunnel/i,
    blurb: 'Quick, thorough washes that get road grime, bugs, and salt off your car.',
    includes: ['Foam wash and rinse', 'Wheels and tires cleaned', 'Spot-free dry'],
    issues: ['Car needs a quick wash', 'Salt and road grime buildup'],
  },
  {
    key: 'construction',
    label: 'Post-Construction Cleaning',
    icon: 'HardHat',
    images: [6195129, 6197122],
    match: /construction|renovation|remodel|builder/i,
    blurb: 'Dust, debris, and residue cleared after a build or remodel so the space is move-in ready.',
    includes: ['Dust removed from every surface', 'Windows, fixtures, and floors detailed', 'Debris hauled out'],
    issues: ['Dust everywhere after a remodel'],
  },
  {
    key: 'move',
    label: 'Move-In / Move-Out Cleaning',
    icon: 'KeyRound',
    images: [6195125, 5591854],
    match: /move.?(in|out)|moving|vacan|end of lease/i,
    blurb: 'Empty-home cleaning that gets the place ready for the next owner or tenant.',
    includes: ['Inside cabinets and appliances', 'Kitchen and bathrooms deep cleaned', 'Baseboards and floors'],
    issues: ['Moving in or out soon'],
  },
  {
    key: 'rental',
    label: 'Vacation Rental Cleaning',
    icon: 'Sparkles',
    images: [27176673, 5591776],
    match: /airbnb|vacation|short.?term|turnover|vrbo|rental/i,
    blurb: 'Turnover cleans between guests, with fresh linens and a guest-ready reset.',
    includes: ['Linens changed and beds made', 'Kitchen and bathrooms reset', 'Restock checklist'],
    issues: ['Guests checking in soon'],
  },
  {
    key: 'deep',
    label: 'Deep Cleaning',
    icon: 'Sparkles',
    images: [5591854, 28576631],
    match: /deep|spring|one.?time|top.?to.?bottom/i,
    blurb: 'A top-to-bottom clean for the spots regular cleaning skips.',
    includes: ['Baseboards, doors, and trim', 'Inside microwave and oven', 'Built-up grime scrubbed'],
    issues: ['House needs a deep clean'],
  },
  {
    key: 'commercial',
    label: 'Commercial Cleaning',
    icon: 'Building2',
    images: [36729576, 209271, 6197122, 38767972],
    match: /office|janitor|commercial|restroom|facilit|warehouse|school|medical|church|\bgym\b|retail|business|floor care|strip|day porter|disinfect|sanitiz/i,
    blurb: 'Offices and workspaces cleaned on your schedule, before or after hours.',
    includes: ['Desks, floors, and trash', 'Restrooms and break rooms', 'Before or after business hours'],
    issues: ['Office looks neglected', 'Restrooms need more attention', 'Need a reliable janitorial crew'],
  },
  {
    key: 'house',
    label: 'House Cleaning',
    icon: 'Home',
    images: [6195111, 5591852, 28576631],
    match: /house|home|residential|maid|recurring|standard|apartment|condo|regular|weekly|kitchen|bathroom/i,
    blurb: 'Recurring home cleaning for kitchens, bathrooms, and every room you live in.',
    includes: ['Kitchen and bathrooms cleaned', 'Dusting and vacuuming', 'Floors mopped'],
    issues: ['No time to keep up with cleaning', 'Hosting guests soon'],
  },
]

export type CleanWizardKind =
  | 'home'
  | 'commercial'
  | 'rooms'
  | 'exterior'
  | 'project'
  | 'vents'
  | 'restoration'
  | 'haul'
  | 'tank'
  | 'pool'
  | 'laundry'
  | 'vehicle'
  | 'boat'

export interface CleanCategoryMeta {
  label: string
  hero: number
  about: number
  serviceKey: CleanServiceKey
  wizard: CleanWizardKind
  visit: 'onsite' | 'shop'
}

const CATEGORY_META: Record<CleanCategory, CleanCategoryMeta> = {
  'house-cleaning': { label: 'House Cleaning', hero: 6195111, about: 6195125, serviceKey: 'house', wizard: 'home', visit: 'onsite' },
  'commercial-cleaning': { label: 'Commercial Cleaning', hero: 36729576, about: 6195129, serviceKey: 'commercial', wizard: 'commercial', visit: 'onsite' },
  'carpet-cleaning': { label: 'Carpet Cleaning', hero: 6195275, about: 4176235, serviceKey: 'carpet', wizard: 'rooms', visit: 'onsite' },
  'upholstery-cleaning': { label: 'Upholstery Cleaning', hero: 4401537, about: 27176672, serviceKey: 'upholstery', wizard: 'rooms', visit: 'onsite' },
  'tile-cleaning': { label: 'Tile & Grout Cleaning', hero: 5777344, about: 9462638, serviceKey: 'tile', wizard: 'rooms', visit: 'onsite' },
  'leather-cleaning': { label: 'Leather Cleaning', hero: 4097999, about: 4401537, serviceKey: 'leather', wizard: 'rooms', visit: 'onsite' },
  'floor-refinishing': { label: 'Floor Refinishing', hero: 15572622, about: 5466154, serviceKey: 'floor', wizard: 'rooms', visit: 'onsite' },
  'pressure-washing': { label: 'Pressure Washing', hero: 12919779, about: 4876675, serviceKey: 'pressure', wizard: 'exterior', visit: 'onsite' },
  'window-cleaning': { label: 'Window Cleaning', hero: 31435403, about: 8811390, serviceKey: 'window', wizard: 'exterior', visit: 'onsite' },
  'gutter-cleaning': { label: 'Gutter Cleaning', hero: 34019841, about: 14150330, serviceKey: 'gutter', wizard: 'exterior', visit: 'onsite' },
  'graffiti-removal': { label: 'Graffiti Removal', hero: 9244165, about: 19482473, serviceKey: 'graffiti', wizard: 'project', visit: 'onsite' },
  'air-duct-cleaning': { label: 'Air Duct Cleaning', hero: 6471914, about: 32588555, serviceKey: 'air-duct', wizard: 'vents', visit: 'onsite' },
  'dryer-vent-cleaning': { label: 'Dryer Vent Cleaning', hero: 32588555, about: 6471914, serviceKey: 'dryer-vent', wizard: 'vents', visit: 'onsite' },
  'chimney-sweep': { label: 'Chimney Sweep', hero: 34033127, about: 37704237, serviceKey: 'chimney', wizard: 'vents', visit: 'onsite' },
  'water-damage': { label: 'Water Damage Restoration', hero: 10631759, about: 30499666, serviceKey: 'water-damage', wizard: 'restoration', visit: 'onsite' },
  'fire-damage': { label: 'Fire Damage Restoration', hero: 10252687, about: 16863840, serviceKey: 'fire-damage', wizard: 'restoration', visit: 'onsite' },
  'building-restoration': { label: 'Building Restoration', hero: 31569140, about: 36054139, serviceKey: 'building', wizard: 'project', visit: 'onsite' },
  'blast-cleaning': { label: 'Blast Cleaning', hero: 39460955, about: 27531733, serviceKey: 'blast', wizard: 'project', visit: 'onsite' },
  'water-tank-cleaning': { label: 'Water Tank Cleaning', hero: 29994840, about: 29994840, serviceKey: 'tank', wizard: 'tank', visit: 'onsite' },
  'junk-removal': { label: 'Junk Removal', hero: 7464403, about: 5933476, serviceKey: 'junk', wizard: 'haul', visit: 'onsite' },
  'pool-cleaning': { label: 'Pool Cleaning', hero: 21327976, about: 30546817, serviceKey: 'pool', wizard: 'pool', visit: 'onsite' },
  'dry-cleaner': { label: 'Dry Cleaning', hero: 34590180, about: 10557065, serviceKey: 'dry-clean', wizard: 'laundry', visit: 'shop' },
  'laundry-service': { label: 'Laundry Service', hero: 8774511, about: 11213239, serviceKey: 'laundry', wizard: 'laundry', visit: 'shop' },
  laundromat: { label: 'Laundromat', hero: 4700410, about: 4700400, serviceKey: 'laundromat', wizard: 'laundry', visit: 'shop' },
  'car-detailing': { label: 'Car Detailing', hero: 5233258, about: 6870296, serviceKey: 'detailing', wizard: 'vehicle', visit: 'onsite' },
  'car-wash': { label: 'Car Wash', hero: 4876675, about: 6872601, serviceKey: 'car-wash', wizard: 'vehicle', visit: 'shop' },
  'boat-cleaning': { label: 'Boat Cleaning & Detailing', hero: 5416335, about: 29994840, serviceKey: 'boat', wizard: 'boat', visit: 'onsite' },
}

export interface CleanWizard {
  sizeLabel: string
  sizes: string[]
  timeLabel: string
  times: string[]
  cta: string
}

const WHEN = ['As soon as possible', 'This week', 'Flexible']

interface KindCopy {
  wizard: CleanWizard
  subheadline: string
  finalHeadline: string
  promises: Array<{ icon: string; title: string; text: string }>
  steps: Array<{ title: string; text: string }>
}

const KIND_COPY: Record<CleanWizardKind, KindCopy> = {
  home: {
    wizard: { sizeLabel: 'Home size', sizes: ['Studio / 1 bed', '2–3 bedrooms', '4+ bedrooms'], timeLabel: 'How often?', times: ['Every week', 'Every 2 weeks', 'Monthly', 'One-time clean'], cta: 'Get my free quote' },
    subheadline: 'Tell us about your home and get a free quote. Careful, reliable cleaning on a schedule that fits your week.',
    finalHeadline: 'Come home to a clean house.',
    promises: [
      { icon: 'ClipboardCheck', title: 'Request a quote', text: 'Send the home size and how often you need cleaning' },
      { icon: 'ListChecks', title: 'Room-by-room checklist', text: 'Kitchens, baths, and every room' },
      { icon: 'CalendarCheck', title: 'Your schedule', text: 'Weekly, biweekly, or one time' },
    ],
    steps: [
      { title: 'Get a quote', text: 'Tell us about your home. The business confirms the price after reviewing the details.' },
      { title: 'We clean', text: 'Confirm the visit window, then the work is scheduled.' },
      { title: 'You relax', text: 'Walk into a fresh, clean home. Book the next one when you like.' },
    ],
  },
  commercial: {
    wizard: { sizeLabel: 'Space size', sizes: ['Under 2,000 sq ft', '2,000–10,000 sq ft', '10,000+ sq ft'], timeLabel: 'How often?', times: ['Daily', '2–3× a week', 'Weekly', 'One-time'], cta: 'Get a cleaning quote' },
    subheadline: 'Reliable cleaning for offices and workspaces, scheduled around your business hours. Get a free walkthrough quote.',
    finalHeadline: 'A cleaner workplace, without the hassle.',
    promises: [
      { icon: 'ClipboardCheck', title: 'Free walkthrough quote', text: 'Clear scope and pricing' },
      { icon: 'Clock', title: 'Around your hours', text: 'Before opening or after close' },
      { icon: 'ListChecks', title: 'Consistent checklist', text: 'The same standard every visit' },
    ],
    steps: [
      { title: 'Request a quote', text: 'Tell us about your space and how often you need us.' },
      { title: 'Walkthrough & plan', text: 'We confirm the scope, schedule, and a clear price.' },
      { title: 'Spotless, on schedule', text: 'Your crew shows up when planned and keeps it clean.' },
    ],
  },
  rooms: {
    wizard: { sizeLabel: 'How much?', sizes: ['1–2 rooms', '3–4 rooms', 'Whole home', 'Business'], timeLabel: 'When?', times: WHEN, cta: 'Get my free quote' },
    subheadline: 'Deep cleaning that lifts out the dirt, stains, and wear you thought were permanent. Get a free quote in a minute.',
    finalHeadline: 'Make it look new again.',
    promises: [
      { icon: 'ClipboardCheck', title: 'Free quote up front', text: 'No surprises on the bill' },
      { icon: 'Sparkles', title: 'Stain treatment', text: 'Problem spots handled first' },
      { icon: 'Clock', title: 'Fast turnaround', text: 'Back to normal quickly' },
    ],
    steps: [
      { title: 'Get a quote', text: 'Tell us what needs cleaning. The business confirms the price after reviewing the details.' },
      { title: 'We deep clean', text: 'We treat problem spots and clean everything carefully.' },
      { title: 'Enjoy the results', text: 'Fresh, clean, and ready to use again.' },
    ],
  },
  exterior: {
    wizard: { sizeLabel: 'Property', sizes: ['Single-story home', 'Two-story home', 'Business'], timeLabel: 'When?', times: WHEN, cta: 'Get my free quote' },
    subheadline: 'Bring back the curb appeal. Send a few details and get a free quote, with no pressure.',
    finalHeadline: 'Curb appeal, restored.',
    promises: [
      { icon: 'ClipboardCheck', title: 'Request a quote', text: 'Send the property details before anyone starts' },
      { icon: 'ShieldCheck', title: 'Surface-safe methods', text: 'The right approach for each surface' },
      { icon: 'Home', title: 'Homes & businesses', text: 'Residential and commercial' },
    ],
    steps: [
      { title: 'Get a quote', text: 'Tell us about the property. The business confirms the price after reviewing the details.' },
      { title: 'We clean it', text: 'Confirm the visit, then protect plants, paint, and trim while the work is done.' },
      { title: 'See the difference', text: 'A property that looks cared for again.' },
    ],
  },
  project: {
    wizard: { sizeLabel: 'Project size', sizes: ['Small area', 'Large wall or building', 'Multiple sites'], timeLabel: 'When?', times: WHEN, cta: 'Get my free quote' },
    subheadline: 'Specialist cleaning that removes what normal washing can’t, without damaging the surface underneath.',
    finalHeadline: 'Let’s get that surface back.',
    promises: [
      { icon: 'ClipboardCheck', title: 'Free site quote', text: 'Clear scope and pricing' },
      { icon: 'ShieldCheck', title: 'Surface-safe methods', text: 'Matched to brick, stone, or metal' },
      { icon: 'Building2', title: 'Homes & businesses', text: 'Residential, commercial, and public' },
    ],
    steps: [
      { title: 'Send the details', text: 'Tell us about the surface and send a photo if you can.' },
      { title: 'We quote the job', text: 'We pick the right method and give you a clear price.' },
      { title: 'Restored surface', text: 'Clean, even results that last.' },
    ],
  },
  vents: {
    wizard: { sizeLabel: 'Property', sizes: ['House', 'Apartment / condo', 'Business'], timeLabel: 'When?', times: WHEN, cta: 'Get my free quote' },
    subheadline: 'Cleaner air and safer systems at home. Get a free quote and book a visit that fits your week.',
    finalHeadline: 'Cleaner air starts here.',
    promises: [
      { icon: 'ClipboardCheck', title: 'Free quote up front', text: 'No hidden fees' },
      { icon: 'Camera', title: 'Before & after photos', text: 'See exactly what we removed' },
      { icon: 'Home', title: 'Clean, careful work', text: 'Floors and furniture protected' },
    ],
    steps: [
      { title: 'Get a quote', text: 'Tell us about your home. The business confirms the price after reviewing the details.' },
      { title: 'We clean & check', text: 'We clean the full system and check how it is running.' },
      { title: 'Breathe easier', text: 'We show you the results before we leave.' },
    ],
  },
  restoration: {
    wizard: { sizeLabel: 'Property', sizes: ['Home', 'Business', 'Rental property'], timeLabel: 'How urgent?', times: ['Emergency, right now', 'Within 48 hours', 'Planning ahead'], cta: 'Get help now' },
    subheadline: 'Fast response when damage hits. We clean up, dry out, and help you get your property back to normal.',
    finalHeadline: 'Damage happens. Get help fast.',
    promises: [
      { icon: 'Zap', title: 'Fast response', text: 'Call or request help any time' },
      { icon: 'ClipboardCheck', title: 'Clear documentation', text: 'Photos and notes of the damage' },
      { icon: 'Home', title: 'Start to finish', text: 'Cleanup through restoration' },
    ],
    steps: [
      { title: 'Call or request help', text: 'Tell us what happened. We respond fast.' },
      { title: 'We assess & stabilize', text: 'We stop the damage from spreading and explain the plan.' },
      { title: 'Clean & restore', text: 'We clean up and restore so you can move back in.' },
    ],
  },
  haul: {
    wizard: { sizeLabel: 'How much?', sizes: ['A few items', 'Half a truckload', 'Full truckload or more'], timeLabel: 'When?', times: ['Today or tomorrow', 'This week', 'Flexible'], cta: 'Get my free quote' },
    subheadline: 'Point at it and it’s gone. We do the lifting, loading, and hauling. Get a free quote in a minute.',
    finalHeadline: 'Clear the clutter.',
    promises: [
      { icon: 'ClipboardCheck', title: 'Request a quote', text: 'Send what needs to go before anything is loaded' },
      { icon: 'Truck', title: 'We do the lifting', text: 'You just point' },
      { icon: 'Recycle', title: 'Donate & recycle', text: 'Less goes to the landfill' },
    ],
    steps: [
      { title: 'Get a quote', text: 'Tell us what needs to go. We send a price.' },
      { title: 'We haul it away', text: 'We lift, load, and sweep up after ourselves.' },
      { title: 'Enjoy the space', text: 'Your garage, yard, or home back again.' },
    ],
  },
  tank: {
    wizard: { sizeLabel: 'Tank', sizes: ['Home tank', 'Commercial tank', 'Multiple tanks'], timeLabel: 'When?', times: WHEN, cta: 'Get my free quote' },
    subheadline: 'Clean, safe stored water. We drain, scrub, and disinfect your tank with minimal downtime.',
    finalHeadline: 'Clean tank, clean water.',
    promises: [
      { icon: 'ClipboardCheck', title: 'Free quote up front', text: 'Clear scope and pricing' },
      { icon: 'ShieldCheck', title: 'Thorough disinfection', text: 'Scrubbed and sanitized' },
      { icon: 'Clock', title: 'Minimal downtime', text: 'Back in service quickly' },
    ],
    steps: [
      { title: 'Get a quote', text: 'Tell us about the tank. The business confirms the price after reviewing the details.' },
      { title: 'Drain & clean', text: 'We remove sludge, scrub, and disinfect.' },
      { title: 'Back in service', text: 'Refilled and ready, with notes on its condition.' },
    ],
  },
  pool: {
    wizard: { sizeLabel: 'Pool', sizes: ['Residential pool', 'Pool + spa', 'Commercial pool'], timeLabel: 'Service', times: ['Weekly service', 'One-time clean', 'Opening / closing'], cta: 'Get my free quote' },
    subheadline: 'A clear, swim-ready pool without the weekend work. Get a free quote for weekly service or a one-time clean.',
    finalHeadline: 'Spend weekends in the pool, not cleaning it.',
    promises: [
      { icon: 'ClipboardCheck', title: 'Free quote up front', text: 'Simple, clear pricing' },
      { icon: 'Droplets', title: 'Balanced water', text: 'Tested and adjusted' },
      { icon: 'CalendarCheck', title: 'Reliable visits', text: 'Same day each week' },
    ],
    steps: [
      { title: 'Get a quote', text: 'Tell us about your pool. The business confirms the price after reviewing the details.' },
      { title: 'We clean & balance', text: 'Skim, brush, vacuum, and test the water.' },
      { title: 'Just swim', text: 'A clear pool, ready when you are.' },
    ],
  },
  laundry: {
    wizard: { sizeLabel: 'How much?', sizes: ['1 bag', '2–3 bags', 'Family size / bulk'], timeLabel: 'How?', times: ['Drop off', 'Pickup & delivery', 'Not sure yet'], cta: 'Send my request' },
    subheadline: 'Fresh, clean clothes without losing your weekend. Stop by or send a quick request.',
    finalHeadline: 'Get your time back.',
    promises: [
      { icon: 'Sparkles', title: 'Fresh & clean', text: 'Handled with care' },
      { icon: 'Clock', title: 'Ask about timing', text: 'Confirm pickup time with the business' },
      { icon: 'MapPin', title: 'Easy to find', text: 'Convenient local spot' },
    ],
    steps: [
      { title: 'Drop it off', text: 'Bring it in or send a request. It takes a minute.' },
      { title: 'We clean it', text: 'Washed, cleaned, and finished with care.' },
      { title: 'Pick it up', text: 'Fresh, folded, or on hangers, ready to go.' },
    ],
  },
  vehicle: {
    wizard: { sizeLabel: 'Vehicle', sizes: ['Car / sedan', 'SUV / truck', 'Van / 3-row'], timeLabel: 'When?', times: WHEN, cta: 'Get my free quote' },
    subheadline: 'That new-car feeling, inside and out. Pick a package and get a quote in under a minute.',
    finalHeadline: 'Love your car again.',
    promises: [
      { icon: 'ClipboardCheck', title: 'Clear pricing', text: 'Know the price up front' },
      { icon: 'Sparkles', title: 'Inside & out', text: 'Every surface, by hand' },
      { icon: 'CalendarCheck', title: 'Easy booking', text: 'Pick a time that works' },
    ],
    steps: [
      { title: 'Pick a service', text: 'Tell us about your vehicle. We send a price.' },
      { title: 'We get to work', text: 'Careful cleaning inside and out.' },
      { title: 'Drive away happy', text: 'A car that looks and smells fresh again.' },
    ],
  },
  boat: {
    wizard: { sizeLabel: 'Boat length', sizes: ['Under 20 ft', '20–30 ft', 'Over 30 ft'], timeLabel: 'When?', times: WHEN, cta: 'Get my free quote' },
    subheadline: 'Hull, deck, and interior cleaned and protected so your boat looks sharp on the water.',
    finalHeadline: 'A boat you’re proud to take out.',
    promises: [
      { icon: 'ClipboardCheck', title: 'Free quote up front', text: 'Priced by length and service' },
      { icon: 'Sparkles', title: 'Hull to interior', text: 'Wash, polish, and protect' },
      { icon: 'MapPin', title: 'At your slip or ramp', text: 'We come to the boat' },
    ],
    steps: [
      { title: 'Get a quote', text: 'Tell us about your boat. The business confirms the price after reviewing the details.' },
      { title: 'We clean & polish', text: 'Hull, deck, and interior handled with care.' },
      { title: 'Hit the water', text: 'Clean, shiny, and protected from the sun.' },
    ],
  },
}

export interface CleanServiceView {
  name: string
  description: string
  key: CleanServiceKey
  icon: string
  image: string
  includes: string[]
}

export interface CleanIssue {
  label: string
  service: CleanServiceView
}

export interface CleanPresentation {
  category: CleanCategory
  categoryLabel: string
  wizardKind: CleanWizardKind
  visit: 'onsite' | 'shop'
  headline: string
  subheadline: string
  heroImage: string
  aboutImage: string
  ctaImage: string
  about: string[]
  services: CleanServiceView[]
  issues: CleanIssue[]
  wizard: CleanWizard
  promises: KindCopy['promises']
  steps: KindCopy['steps']
  finalHeadline: string
  reasons: Array<{ title: string; description: string }>
  reviews: ReviewItem[]
  reviewsAreGenuine: boolean
  beforeAfter?: { before: string; after: string; genuine: boolean }
  rating?: number
  reviewCount?: number
}

export function cleanServiceSpecFor(text: string): CleanServiceSpec | undefined {
  return CLEAN_SERVICE_SPECS.find((spec) => spec.match.test(text))
}

function specByKey(key: CleanServiceKey): CleanServiceSpec {
  return CLEAN_SERVICE_SPECS.find((spec) => spec.key === key) as CleanServiceSpec
}

const TEXT_RULES: Array<[RegExp, CleanCategory]> = [
  [/water damage|water (restoration|removal|extraction)|flood/, 'water-damage'],
  [/fire damage|smoke damage|fire (and|&) water/, 'fire-damage'],
  [/graffiti/, 'graffiti-removal'],
  [/blast/, 'blast-cleaning'],
  [/chimney|fireplace/, 'chimney-sweep'],
  [/dryer vent/, 'dryer-vent-cleaning'],
  [/air duct|duct clean/, 'air-duct-cleaning'],
  [/gutter/, 'gutter-cleaning'],
  [/window/, 'window-cleaning'],
  [/leather/, 'leather-cleaning'],
  [/upholster/, 'upholstery-cleaning'],
  [/\btile|grout/, 'tile-cleaning'],
  [/floor (refinish|sand)|refinish|hardwood/, 'floor-refinishing'],
  [/carpet|\brug/, 'carpet-cleaning'],
  [/restoration|masonry/, 'building-restoration'],
  [/pressure|power ?wash|soft ?wash|exterior clean/, 'pressure-washing'],
  [/water tank|tank clean/, 'water-tank-cleaning'],
  [/junk|debris|hauling/, 'junk-removal'],
  [/\bpool/, 'pool-cleaning'],
  [/dry ?clean/, 'dry-cleaner'],
  [/laundromat|coin laundry/, 'laundromat'],
  [/laundry|wash (and|&|n) fold/, 'laundry-service'],
  [/boat|yacht|marine/, 'boat-cleaning'],
  [/(auto|car|mobile|vehicle) detail|detailing/, 'car-detailing'],
  [/car wash|auto wash/, 'car-wash'],
  [/janitor|commercial|office clean/, 'commercial-cleaning'],
  [/house|home|maid|residential/, 'house-cleaning'],
]

/** Map a Google category label or free text to a cleaning category. Returns undefined when nothing matches. */
export function cleanCategoryFromText(text: string): CleanCategory | undefined {
  const value = text.toLowerCase().trim()
  if (!value) return undefined
  for (const [category, labels] of Object.entries(CLEAN_GOOGLE_CATEGORIES) as Array<[CleanCategory, string[]]>) {
    if (labels.some((label) => label.toLowerCase() === value)) return category
  }
  return TEXT_RULES.find(([pattern]) => pattern.test(value))?.[1]
}

const LEGACY_CATEGORY: Record<CleaningCategory, CleanCategory> = {
  'residential-cleaning': 'house-cleaning',
  'commercial-janitorial': 'commercial-cleaning',
  'exterior-cleaning': 'pressure-washing',
  'window-cleaning': 'window-cleaning',
  'carpet-upholstery': 'carpet-cleaning',
  'vacation-rental': 'house-cleaning',
  'post-construction': 'house-cleaning',
  'mixed-specialized': 'house-cleaning',
}

function toServiceItems(services: PreviewConfig['services']): ServiceItem[] {
  return (services as Array<ServiceItem | string>).map((service) =>
    typeof service === 'string' ? { name: service, description: '' } : service,
  )
}

export function inferCleanCategory(config: PreviewConfig): CleanCategory {
  const gbp = config.googleBusinessProfile?.primaryCategory?.trim() || ''
  const fromGbp = cleanCategoryFromText(gbp)
  if (fromGbp && !GENERIC_GOOGLE_LABELS.has(gbp.toLowerCase())) return fromGbp
  const fromName = cleanCategoryFromText(config.business.name)
  if (fromName) return fromName
  const firstService = toServiceItems(config.services)[0]
  const fromService = firstService ? cleanCategoryFromText(`${firstService.name} ${firstService.description || ''}`) : undefined
  if (fromService) return fromService
  if (fromGbp) return fromGbp
  if (config.cleaningProfile?.primaryCategory) return LEGACY_CATEGORY[config.cleaningProfile.primaryCategory]
  return 'house-cleaning'
}

function viewFor(spec: CleanServiceSpec, imageId: number, name?: string, description?: string, image?: string): CleanServiceView {
  return {
    name: name || spec.label,
    description: description || spec.blurb,
    key: spec.key,
    icon: spec.icon,
    image: image || pexels(imageId, 900),
    includes: spec.includes,
  }
}

export function resolveCleanServices(config: PreviewConfig, category: CleanCategory = inferCleanCategory(config)): CleanServiceView[] {
  const fallback = specByKey(CATEGORY_META[category].serviceKey)
  const used = new Set<number>()
  const pick = (spec: CleanServiceSpec) => {
    const pool = [...spec.images, ...fallback.images]
    const id = pool.find((candidate) => !used.has(candidate)) ?? spec.images[0]
    used.add(id)
    return id
  }
  const items = toServiceItems(config.services).filter((service) => service.name?.trim()).slice(0, 9)
  if (!items.length) return [viewFor(fallback, pick(fallback))]
  return items.map((service) => {
    const spec = cleanServiceSpecFor(`${service.name} ${service.description || ''}`) || fallback
    return viewFor(spec, pick(spec), service.name.trim(), service.description?.trim(), service.image)
  })
}

function exampleReviews(meta: CleanCategoryMeta, city: string, services: CleanServiceView[]): ReviewItem[] {
  const first = services[0]?.name || meta.label
  const second = services[1]?.name || services[0]?.name || meta.label
  const place = city || 'town'
  const shop = meta.visit === 'shop'
  return [
    {
      name: 'Rachel M.',
      stars: 5,
      text: shop
        ? `Clean, friendly, and quick. I tried them for ${first.toLowerCase()} and I won't go anywhere else now.`
        : `Booked ${first.toLowerCase()} online and got a quote back fast. They showed up on time and did a really careful job.`,
      service: first,
      kind: 'illustrative',
      source: 'default',
    },
    {
      name: 'Daniel K.',
      stars: 5,
      text: `Finally found a ${meta.label.toLowerCase()} company in ${place} that does exactly what they say. Easy to book and fair pricing.`,
      kind: 'illustrative',
      source: 'default',
    },
    {
      name: 'Priya S.',
      stars: 5,
      text: `The ${second.toLowerCase()} came out great. Clear communication from start to finish. Already booked again.`,
      service: second,
      kind: 'illustrative',
      source: 'default',
    },
  ]
}

const ONSITE_REASONS = [
  { title: 'Quote request first', description: 'Send the job details and wait for the business to confirm the price.' },
  { title: 'Visit details', description: 'The business confirms the window before the appointment.' },
  { title: 'Job notes', description: 'Share rooms, surfaces, and anything the crew should know before arriving.' },
  { title: 'Call or send a request', description: 'Pick a service, add the details, and wait for a reply.' },
]

const SHOP_REASONS = [
  { title: 'Friendly local team', description: 'Real people who know their regulars and take care with every order.' },
  { title: 'Ask about pricing', description: 'Request a quote and confirm the price with the business.' },
  { title: 'Ask about timing', description: 'Confirm when the work will be ready before you drop it off.' },
  { title: 'Easy to get to', description: 'Convenient location and straightforward hours.' },
]

function splitAbout(story: string | undefined, name: string, city: string, meta: CleanCategoryMeta): string[] {
  const paragraphs = (story || '').split(/\n{2,}/).map((part) => part.trim()).filter(Boolean)
  if (paragraphs.length) return paragraphs.slice(0, 2)
  const where = city ? ` in ${city}` : ''
  return meta.visit === 'shop'
    ? [
        `${name} is a local ${meta.label.toLowerCase()} business${where}. We keep things simple: good work, fair prices, and friendly service.`,
        'Stop by any time during business hours, or send a quick request and we will get back to you.',
      ]
    : [
        `${name} provides ${meta.label.toLowerCase()}${where}. We treat every property like our own and leave it cleaner than we found it.`,
        'Tell us what you need, and we will send a clear quote and find a time that works for you.',
      ]
}

export function resolveCleanPresentation(config: PreviewConfig): CleanPresentation {
  const category = inferCleanCategory(config)
  const meta = CATEGORY_META[category]
  const copy = KIND_COPY[meta.wizard]
  const services = resolveCleanServices(config, category)
  const city = config.business.city?.trim() || ''

  const keys = new Set<CleanServiceKey>([...services.map((service) => service.key), meta.serviceKey])
  const issues: CleanIssue[] = []
  for (const key of Array.from(keys)) {
    const spec = specByKey(key)
    const service = services.find((item) => item.key === key) || viewFor(spec, spec.images[0])
    for (const label of spec.issues) issues.push({ label, service })
  }

  const supplied = (config.sampleReviews || []).filter((review) => review.text?.trim() && review.name?.trim())
  const genuine = supplied.filter((review) => review.kind === 'genuine' || review.source === 'google')
  const reviews = genuine.length ? genuine : supplied.length ? supplied : exampleReviews(meta, city, services)

  const rating = config.googleBusinessProfile?.rating ?? config.socialProof?.googleRating
  const reviewCount = config.googleBusinessProfile?.reviewCount ?? config.socialProof?.totalReviews

  const realPair = config.gallery?.images?.find((item) => item.beforeAfter?.before && item.beforeAfter?.after)?.beforeAfter
  const heroImage = config.hero?.backgroundImage || pexels(meta.hero, 1920)
  const ctaSource = specByKey(meta.serviceKey).images.find((id) => id !== meta.hero) ?? meta.about
  const showcase = pexels(meta.hero, 1400)
  const beforeAfter = realPair
    ? { before: realPair.before, after: realPair.after, genuine: true }
    : config.mode !== 'production'
      ? { before: showcase, after: showcase, genuine: false }
      : undefined

  return {
    category,
    categoryLabel: meta.label,
    wizardKind: meta.wizard,
    visit: meta.visit,
    headline: config.hero?.headline?.trim() || `${meta.label}${city ? ` in ${city}` : ''}`,
    subheadline: config.hero?.subheadline?.trim() || copy.subheadline,
    heroImage,
    aboutImage: config.about?.image || pexels(meta.about, 1000),
    ctaImage: pexels(ctaSource, 1920),
    about: splitAbout(config.about?.story, config.business.name, city, meta),
    services,
    issues: issues.slice(0, 8),
    wizard: copy.wizard,
    promises: copy.promises,
    steps: copy.steps,
    finalHeadline: copy.finalHeadline,
    reasons: config.content?.whyUsReasons?.length
      ? config.content.whyUsReasons.slice(0, 4).map(({ title, description }) => ({ title, description }))
      : meta.visit === 'shop' ? SHOP_REASONS : ONSITE_REASONS,
    reviews: reviews.slice(0, 6),
    reviewsAreGenuine: genuine.length > 0,
    beforeAfter,
    rating: typeof rating === 'number' && rating >= 4 ? rating : undefined,
    reviewCount: typeof reviewCount === 'number' && reviewCount > 0 ? reviewCount : undefined,
  }
}
