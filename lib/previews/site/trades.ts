import { agEquipmentProfile } from '../specialty/profiles/ag-equipment'
import { autoDealerProfile } from '../specialty/profiles/auto-dealer'
import { cottonSalvageProfile } from '../specialty/profiles/cotton-salvage'
import { customWheelsProfile } from '../specialty/profiles/custom-wheels'
import { glassProfile } from '../specialty/profiles/glass'
import { machineShopProfile } from '../specialty/profiles/machine-shop'
import { mufflerProfile } from '../specialty/profiles/muffler'
import { performanceProfile } from '../specialty/profiles/performance'
import { restorationProfile } from '../specialty/profiles/restoration'
import { roadsideProfile } from '../specialty/profiles/roadside'
import { tireAutoProfile } from '../specialty/profiles/tire-auto'
import { transmissionProfile } from '../specialty/profiles/transmission'
import { twoLMotorsportsProfile } from '../specialty/profiles/2l-motorsports'
import { whitesAutoShopProfile } from '../specialty/profiles/whites-auto-shop'
import { CARPET, cleaningKind, DUCTS, GUTTERS, HOODS, PRESSURE, WINDOWS } from './cleaning-kinds'
import type { CheckHref, GalleryItem, ModuleKey, QuoteOption, ServiceSpec, SpecialtyProfile } from '../specialty/types'

// One entry per kind of shop. A new business picks an entry and fills in its own words; nothing here
// may mention a real business (site.test.ts checks that).

/** fx and fy say where the subject is, so phone crops keep it in the picture. */
export interface HeroPhoto { id: number; label: string; fx?: number; fy?: number }

export interface Topic extends ServiceSpec {
  /** Button on the problem card that opens this topic. */
  cta: string
}

export interface TradePreset {
  label: string
  /** What the visitor can do on the page, in one line. */
  tool: string
  category: string
  /** What people type into Google, without the city. */
  search: string
  /** "<this> in Tulsa, OK" on the area pages. */
  areaService: string
  heroes: HeroPhoto[]
  topics: Topic[]
  /** Topic names from before a trade was rebuilt, so pages that are already out keep every service. */
  renamed?: (key: string, words: string) => string | undefined
  /** Starting points used when the shop's file has none. */
  problems: Array<{ topic: string; says: string }>
  defaultHeroCta: string
  facts: string[]
  /** Homes and offices instead of vehicles: light backgrounds, friendlier letters, our cleaning sales page. */
  cleaning?: boolean
  /** A cleaner whose pages are dark, like the vehicle shops. */
  dark?: boolean
  /** "We clean" over the map, when another word fits better. */
  around?: string
  /** What the AI has to know to sound like this trade. */
  voice?: string
  /** Things this trade may only say when somebody has checked them. */
  claims?: Array<[RegExp, string]>
  /** Only ask about what this shop does: form choices for services that aren't in its file stay out. */
  trimForm?: boolean
  /** Neutral profile for everything the shop doesn't write itself. */
  profile: SpecialtyProfile
}

const never = /(?!)/
const topic = (key: string, icon: string, images: number[], option: string, cta: string, rest: Partial<Topic> = {}): Topic => ({ key, icon, images, match: never, blurb: '', option, cta, ...rest })
const topicsFrom = (profile: SpecialtyProfile, cta: string, keys?: string[]): Topic[] =>
  profile.services.filter((service) => !keys || keys.includes(service.key)).map((service) => ({ ...service, match: never, cta }))
const heroesFrom = (profile: SpecialtyProfile): HeroPhoto[] => {
  const seen = new Set<number>()
  return [{ id: profile.hero.image, label: 'Main photo for this trade' }, ...(profile.gallery?.items || []).map((item) => ({ id: item.image, label: item.title }))]
    .filter((item) => !seen.has(item.id) && seen.add(item.id)).slice(0, 8)
}

/** Fields every preset shares. The shop's file overrides the words. */
function neutral(source: SpecialtyProfile, own: Partial<SpecialtyProfile>): SpecialtyProfile {
  return {
    ...source,
    key: 'shop',
    name: '', description: '', features: [], industry: '',
    favicon: undefined, logoPlate: undefined, logoFit: undefined, mapEmbed: undefined, visit: undefined,
    detect: { identity: never },
    ...own,
  }
}

const HOW = (steps: Array<[string, string]>) => steps.map(([title, text]) => ({ title, text }))

/* ---------- Mechanics: see-through truck and working dashboard ---------- */

const MECHANIC_HEROES: HeroPhoto[] = [
  { id: 4489749, label: 'Mechanic working at a wheel, warm light, dark shop', fx: 0.5, fy: 0.45 },
  { id: 4489702, label: 'Hazy garage with a car up on the lift and a red hood in front', fx: 0.5, fy: 0.4 },
  { id: 4489708, label: 'Mechanic facing a black car on the lift', fx: 0.68, fy: 0.45 },
  { id: 4489732, label: 'Mechanic fitting a wheel on a black classic', fx: 0.4, fy: 0.5 },
  { id: 28942186, label: 'White classic pickup with the hood off, home-garage feel', fx: 0.5, fy: 0.5 },
  { id: 7019600, label: 'Mechanic with a light under a vehicle, very dark', fx: 0.42, fy: 0.5 },
  { id: 3807277, label: 'Mechanic leaning into an engine bay, gray tones', fx: 0.55, fy: 0.45 },
  { id: 8985613, label: 'Mechanic in blue under a lifted car, bright', fx: 0.6, fy: 0.4 },
  { id: 7541350, label: 'Mechanic lifting the front of a big yellow truck', fx: 0.5, fy: 0.5 },
  { id: 7541987, label: 'Mechanic in a plaid shirt looking into a yellow truck, dark on a phone', fx: 0.75, fy: 0.5 },
  { id: 29149427, label: 'Hands inside a truck engine bay', fx: 0.5, fy: 0.5 },
]

const MECHANIC_GALLERY: GalleryItem[] = [
  { image: 28942186, title: 'Classic pickup, hood off', tag: 'Engines' },
  { image: 30470930, title: 'New brake rotor', tag: 'Underneath' },
  { image: 17575475, title: 'Inline six', tag: 'Engines' },
  { image: 8985613, title: 'Up on the lift', tag: 'Underneath' },
  { image: 32282233, title: 'Battery and charging', tag: 'Engines' },
  { image: 4489749, title: 'Wheel end work', tag: 'Underneath' },
  { image: 29149427, title: 'Truck engine bay', tag: 'Engines' },
  { image: 34277923, title: 'Front brake job', tag: 'Underneath' },
  { image: 190574, title: 'Belts and pulleys', tag: 'Engines' },
  { image: 7019600, title: 'Checking underneath', tag: 'Underneath' },
]

const MECHANIC_TOPICS: Topic[] = [
  topic('engine', 'Gauge', [190574, 29149427], 'engine', 'Look at the engine', { symptoms: { view: 'xray', region: 'engine' } }),
  topic('no-start', 'BatteryWarning', [5572275, 32282233], 'electrical', 'Tell us what it does', { symptoms: { view: 'xray', region: 'electrical' } }),
  topic('light', 'Lightbulb', [4116193], 'light', 'Find your light', { symptoms: { view: 'dash' } }),
  topic('noise', 'Volume2', [8985618, 8985514], 'unsure', 'Find the noise', { symptoms: { view: 'xray', prompt: 'Where’s the noise?', among: ['front-brakes', 'rear-brakes', 'suspension', 'engine', 'transmission', 'exhaust'] } }),
  topic('brakes', 'Disc', [30470930, 34277923], 'brakes', 'Show us the brakes', { symptoms: { view: 'xray', region: 'front-brakes' } }),
  topic('transmission', 'Settings', [7568427, 29181492], 'transmission', 'Show us the transmission', { symptoms: { view: 'xray', region: 'transmission' } }),
  topic('steering', 'MoveVertical', [8985613, 17109075], 'steering', 'Show us the front end', { symptoms: { view: 'xray', region: 'suspension' } }),
  topic('cooling', 'Thermometer', [27665740, 14240068], 'cooling', 'Show us where it’s hot', { symptoms: { view: 'xray', region: 'cooling' } }),
  topic('exhaust', 'Wind', [10827691, 27258913], 'exhaust', 'Show us the exhaust', { symptoms: { view: 'xray', region: 'exhaust' } }),
  topic('ac', 'Snowflake', [10611959], 'cabin', 'Tell us about the AC', { symptoms: { view: 'xray', region: 'cabin' } }),
  topic('maintenance', 'Droplet', [13065690, 3807517], 'maintenance', 'Book it in'),
  topic('inspection', 'Search', [8478239, 6870332], 'unsure', 'Show us the problem', { symptoms: { view: 'xray' } }),
  topic('machine', 'Cog', [33559286, 33559354], 'machine', 'Ask about machine work'),
  topic('diesel', 'Truck', [7564861, 7541350], 'engine', 'Look at the engine', { symptoms: { view: 'xray', region: 'engine' } }),
  topic('fleet', 'Truck', [18468416, 28264496], 'maintenance', 'Ask about your trucks'),
]

const mechanicProfile = neutral(whitesAutoShopProfile, {
  logoIcon: 'Wrench',
  hero: { ...whitesAutoShopProfile.hero, directionsCta: 'Get directions', primaryCta: 'Show us the problem', headline: () => 'Car trouble? Let’s figure it out.', subheadline: () => 'Show us what your car is doing and we’ll take it from there.' },
  areaService: 'Auto repair',
  quickMatch: { ...whitesAutoShopProfile.quickMatch, items: [] },
  modules: ['symptom-explorer', 'gallery', 'paint'],
  gallery: { nav: 'The shop', kicker: 'In the shop', title: 'Engines, brakes and pickups', intro: '', filters: [], items: MECHANIC_GALLERY },
  paint: {
    kicker: 'How it works', title: ['From your driveway', 'to our shop'], intro: 'The more we know before you get here, the faster we get to it.', image: 8985518, option: 'unsure', cta: 'Show us the problem',
    steps: HOW([
      ['Show us where', 'Tap the spot on the truck, or find the light on the dashboard.'],
      ['Tell us what you drive', 'Year, make and model. A photo or a short video helps too.'],
      ['We call you back', 'You hear from us about the problem and when to bring it in.'],
    ]),
  },
  copy: {
    ...whitesAutoShopProfile.copy,
    servicesKicker: 'What we fix', servicesTitle: ['Bring us', 'the problem'], whyKicker: 'About the shop', serviceCta: 'Tell us about it',
    aboutFallback: (name, location) => `${name} fixes cars and trucks in ${location}.`,
  },
  images: { about: 28942186, process: 4489702 },
  ai: { ...whitesAutoShopProfile.ai, subject: 'an independent auto repair shop', offer: 'Show us what your car is doing and get in touch with the shop' },
})

const mechanic: TradePreset = {
  label: 'Mechanic / general auto repair',
  tool: 'See-through truck and working dashboard. The driver taps where the problem is.',
  category: 'Auto repair shop',
  search: 'mechanic',
  areaService: 'Auto repair',
  heroes: MECHANIC_HEROES,
  topics: MECHANIC_TOPICS,
  problems: [
    { topic: 'no-start', says: 'My car won’t start.' },
    { topic: 'noise', says: 'It makes a weird noise.' },
    { topic: 'light', says: 'A warning light came on.' },
    { topic: 'brakes', says: 'The brakes don’t feel right.' },
  ],
  defaultHeroCta: 'Show us the problem',
  facts: ['Cars, trucks and SUVs', 'Photos and videos welcome', 'No need to know the part’s name', 'Call or send a request'],
  profile: mechanicProfile,
}

/** Same truck and dashboard, different starting place and words. */
function mechanicVariant(own: Partial<Omit<TradePreset, 'profile'>> & { gallery: GalleryItem[]; galleryTitle: string; how: number; modules?: ModuleKey[]; first: string[] }): TradePreset {
  const options = mechanicProfile.quote.options
  const visible = (option: QuoteOption) => ({ ...option, hidden: !own.first.includes(option.key) && option.key !== 'unsure' })
  return {
    ...mechanic,
    ...own,
    profile: {
      ...mechanicProfile,
      areaService: own.areaService || mechanic.areaService,
      quote: { ...mechanicProfile.quote, options: [...options.filter((item) => own.first.includes(item.key)).sort((a, b) => own.first.indexOf(a.key) - own.first.indexOf(b.key)), ...options.filter((item) => !own.first.includes(item.key))].map(visible) },
      gallery: { ...mechanicProfile.gallery!, title: own.galleryTitle, items: own.gallery },
      paint: { ...mechanicProfile.paint!, image: own.how },
    },
  }
}

const diesel = mechanicVariant({
  label: 'Diesel and truck repair',
  category: 'Diesel engine repair service',
  search: 'diesel mechanic',
  areaService: 'Diesel and truck repair',
  first: ['engine', 'transmission', 'electrical', 'brakes', 'maintenance'],
  heroes: [
    { id: 7019604, label: 'Red semi in a dark shop with its lights on', fx: 0.62, fy: 0.5 },
    { id: 7541350, label: 'Mechanic lifting the front of a big yellow truck', fx: 0.5, fy: 0.5 },
    { id: 7564861, label: 'Mechanic standing over an open diesel, very dark', fx: 0.55, fy: 0.5 },
    { id: 6720519, label: 'Mechanic at the front of a blue truck with the hood up', fx: 0.6, fy: 0.5 },
    { id: 7541987, label: 'Mechanic in a plaid shirt looking into a yellow truck', fx: 0.75, fy: 0.5 },
    { id: 28942186, label: 'White classic pickup with the hood off', fx: 0.5, fy: 0.5 },
  ],
  problems: [
    { topic: 'diesel', says: 'It lost power on the hill.' },
    { topic: 'no-start', says: 'It cranks but won’t start.' },
    { topic: 'cooling', says: 'It runs hot when I tow.' },
    { topic: 'light', says: 'A warning light came on.' },
  ],
  facts: ['Pickups and work trucks', 'Tell us what you haul', 'Photos and videos welcome', 'Call or send a request'],
  galleryTitle: 'Diesels and work trucks',
  how: 7564863,
  gallery: [
    { image: 7564861, title: 'Diesel, opened up', tag: 'Engines' },
    { image: 6720519, title: 'Front end apart', tag: 'Trucks' },
    { image: 7019604, title: 'Night in the shop', tag: 'Trucks' },
    { image: 7541344, title: 'Head work on the bench', tag: 'Engines' },
    { image: 28264496, title: 'Back on the road', tag: 'Trucks' },
    { image: 6720551, title: 'Heavy brakes', tag: 'Trucks' },
  ],
})

/* ---------- Body shops: mark the damage on the vehicle ---------- */

const collisionProfile = neutral(whitesAutoShopProfile, {
  logoIcon: 'Car',
  symptomExplorer: undefined,
  hero: { ...whitesAutoShopProfile.hero, directionsCta: 'Get directions', primaryHref: '#damage-studio', primaryCta: 'Show us the damage', headline: () => 'It got hit. We fix it.', subheadline: () => 'Tap the damage on the truck, add your photos and send it to the shop.' },
  areaService: 'Collision and body repair',
  quote: {
    title: 'Damage estimate',
    subtitle: 'Show us the damage. We’ll get back to you.',
    optionsTitle: 'What happened?',
    options: [
      { key: 'collision', label: 'It was in an accident', icon: 'Car' },
      { key: 'dent', label: 'Dent or ding', icon: 'CircleDot' },
      { key: 'scratch', label: 'Scratch or scrape', icon: 'Brush' },
      { key: 'crack', label: 'Cracked bumper or light', icon: 'RectangleHorizontal' },
      { key: 'paint', label: 'Paint or rust', icon: 'PaintBucket' },
      { key: 'hail', label: 'Hail damage', icon: 'Snowflake' },
      { key: 'unsure', label: 'Something else', icon: 'HelpCircle' },
      { key: 'several', label: 'Several kinds of damage', icon: 'ClipboardList', hidden: true },
    ],
    fields: [
      { key: 'concerns', label: 'Marked damage', type: 'concerns' },
      { key: 'year', label: 'Year', type: 'year', half: true },
      { key: 'make', label: 'Make', type: 'make', half: true },
      { key: 'model', label: 'Model', type: 'text', placeholder: 'Model', half: true },
      { key: 'color', label: 'Color', type: 'text', placeholder: 'Color', half: true },
      { key: 'drives', label: 'Can you drive it?', type: 'chips', options: ['Yes', 'No', 'Not sure'] },
      { key: 'insurance', label: 'Is insurance paying?', type: 'chips', options: ['Yes', 'No', 'Not sure yet'] },
      { key: 'notes', label: 'What happened?', type: 'textarea', placeholder: 'What happened, in your own words' },
    ],
    photo: true,
    video: true,
    photoLabel: 'Add photos of the damage',
    submit: 'Send to the shop',
    summaryNoun: 'damage',
    ticket: { heading: 'Here’s what the shop gets', title: 'New damage estimate' },
  },
  damageStudio: {
    kicker: 'Show us the damage',
    title: ['Tap where', 'it got hit'],
    intro: 'Pick the kind of damage, then tap the spot. Your list goes straight to the shop.',
    tapTitle: 'Tap the damage',
    startTitle: 'Where is it?',
    startText: 'Turn the vehicle, choose the kind of damage under it, and tap the spot. Mark as many as you need.',
    listTitle: 'Damage list',
    emptyText: 'Everything you mark lands here.',
    cta: 'Get my estimate',
    option: 'unsure',
    severalOption: 'several',
    kinds: [
      { id: 'dent', label: 'Dent', option: 'dent', tip: 'Take one photo from the side, low down. The light shows how deep it is.' },
      { id: 'scratch', label: 'Scratch', option: 'scratch', tip: 'Run a fingernail across it. If it catches, tell us in the notes.' },
      { id: 'crack', label: 'Crack', option: 'crack', tip: 'Get close, and take one more from farther back so we can see the whole piece.' },
      { id: 'rust', label: 'Rust', option: 'paint', tip: 'Show us how far it goes, and look underneath if you can.' },
      { id: 'hail', label: 'Hail', option: 'hail', tip: 'Park in the shade and take the photo at an angle. The dings show up better.' },
      { id: 'paint', label: 'Peeling paint', option: 'paint', tip: 'Tell us the color name or code if you know it. It’s often on the door jamb.' },
    ],
  },
  quickMatch: { layout: 'cards', kicker: 'What happened?', title: ['Start with', 'the damage'], intro: 'Pick the one that sounds like yours.', items: [] },
  modules: ['damage-studio', 'before-after', 'gallery', 'paint'],
  leadModules: ['damage-studio'],
  beforeAfter: undefined,
  gallery: {
    nav: 'The shop', kicker: 'In the shop', title: 'Bodywork, paint and finish', intro: '', filters: [],
    items: [
      { image: 33814680, title: 'Fresh out of the booth', tag: 'Paint' },
      { image: 4489760, title: 'Masked and ready', tag: 'Body' },
      { image: 14615263, title: 'Spraying parts', tag: 'Paint' },
      { image: 30767226, title: 'Deep red finish', tag: 'Finish' },
      { image: 35149611, title: 'Working out a dent', tag: 'Body' },
      { image: 33814683, title: 'Final check', tag: 'Finish' },
      { image: 40649187, title: 'Prep before paint', tag: 'Body' },
      { image: 41465493, title: 'Custom paint', tag: 'Finish' },
      { image: 18136808, title: 'Shell in the booth', tag: 'Paint' },
    ],
  },
  paint: {
    kicker: 'How it works', title: ['From the first photo', 'to the last coat'], intro: 'No guessing, and no driving around for quotes.', image: 14615263, option: 'collision', cta: 'Show us the damage',
    steps: HOW([
      ['Mark the damage', 'Tap it on the truck and add a few photos.'],
      ['We look it over', 'You get a call or a text about the repair and the next step.'],
      ['Bring it in', 'We fix it, paint it, and you pick it up.'],
    ]),
  },
  copy: {
    ...whitesAutoShopProfile.copy,
    servicesKicker: 'What we fix', servicesTitle: ['Bent, scraped', 'or cracked'], whyKicker: 'About the shop', serviceCta: 'Show us',
    finalTitle: 'Show us the damage.', aboutFallback: (name, location) => `${name} repairs dents, bumpers and paint in ${location}.`,
  },
  images: { about: 33814736, process: 4489760 },
  ai: { ...whitesAutoShopProfile.ai, subject: 'a collision and auto body shop', categories: ['Auto body shop'], offer: 'Show us the damage and get an estimate from the shop' },
})

const COLLISION_TOPICS: Topic[] = [
  topic('collision', 'Car', [1230677, 10126667], 'collision', 'Mark the damage', { studio: { view: 'front', pick: 'dent' } }),
  topic('bumper', 'RectangleHorizontal', [33749906, 30250199], 'crack', 'Show us the bumper', { studio: { view: 'front', pick: 'crack', part: 'front-bumper' } }),
  topic('dent', 'CircleDot', [35149611, 37809549], 'dent', 'Show us the dent', { studio: { view: 'driver', pick: 'dent' } }),
  topic('scratch', 'Brush', [5233262, 6870296], 'scratch', 'Show us the scratch', { studio: { view: 'driver', pick: 'scratch' } }),
  topic('paint', 'PaintBucket', [14615263, 6870314], 'paint', 'Show us the paint', { studio: { view: 'driver', pick: 'paint' } }),
  topic('hail', 'Snowflake', [37809549, 35149611], 'hail', 'Mark the hail', { studio: { view: 'driver', pick: 'hail' } }),
  topic('rust', 'Droplet', [29960489, 27531733], 'paint', 'Show us the rust', { studio: { view: 'driver', pick: 'rust' } }),
  topic('frame', 'Construction', [33814736, 33814732], 'collision', 'Mark the damage', { studio: { view: 'front', pick: 'dent' } }),
  topic('restoration', 'Sparkles', [41465493, 30767226], 'paint', 'Tell us about it'),
  topic('insurance', 'FileText', [6870321], 'collision', 'Start your estimate', { studio: { view: 'rear', pick: 'dent' } }),
]

const COLLISION_HEROES: HeroPhoto[] = [
  { id: 33814680, label: 'White sports car in a bright paint booth', fx: 0.5, fy: 0.6 },
  { id: 41465493, label: 'Orange classic pickup with painted flames, close', fx: 0.6, fy: 0.5 },
  { id: 30767226, label: 'Front corner of a deep red classic', fx: 0.4, fy: 0.5 },
  { id: 33814683, label: 'White off-roader in a paint booth', fx: 0.5, fy: 0.55 },
  { id: 4489760, label: 'Car masked for paint in an old body shop', fx: 0.55, fy: 0.5 },
  { id: 10126667, label: 'Silver SUV with a door open in a workshop', fx: 0.5, fy: 0.5 },
  { id: 14615263, label: 'Spray gun over dark parts', fx: 0.6, fy: 0.4 },
  { id: 40649187, label: 'Painter next to a car in primer', fx: 0.65, fy: 0.5 },
]

const collision: TradePreset = {
  label: 'Collision and auto body',
  tool: 'A truck or car the visitor marks with dents, scratches, cracks, rust or hail.',
  category: 'Auto body shop',
  search: 'body shop',
  areaService: 'Collision and body repair',
  heroes: COLLISION_HEROES,
  topics: COLLISION_TOPICS,
  problems: [
    { topic: 'collision', says: 'Someone hit my truck.' },
    { topic: 'bumper', says: 'My bumper is cracked.' },
    { topic: 'dent', says: 'There’s a dent in the door.' },
    { topic: 'paint', says: 'The paint is peeling.' },
  ],
  defaultHeroCta: 'Show us the damage',
  facts: ['Send photos from your phone', 'Insurance or out of pocket', 'Cars, trucks and SUVs', 'Bodywork and paint'],
  profile: collisionProfile,
}

const dent: TradePreset = {
  ...collision,
  label: 'Dent and hail repair (PDR)',
  category: 'Auto dent removal service',
  search: 'dent repair',
  areaService: 'Dent and hail repair',
  heroes: [{ id: 5233259, label: 'Hands polishing a dark hood with light strips in the paint', fx: 0.6, fy: 0.5 }, ...COLLISION_HEROES],
  problems: [
    { topic: 'dent', says: 'Someone dinged my door.' },
    { topic: 'hail', says: 'Hail got my hood.' },
    { topic: 'scratch', says: 'A cart scraped the side.' },
    { topic: 'bumper', says: 'I backed into a pole.' },
  ],
  facts: ['Door dings and hail', 'Send photos from your phone', 'Insurance or out of pocket', 'Cars, trucks and SUVs'],
  profile: {
    ...collisionProfile,
    areaService: 'Dent and hail repair',
    hero: { ...collisionProfile.hero, primaryCta: 'Show us the dent' },
    images: { about: 37809549, process: 5233259 },
    paint: { ...collisionProfile.paint!, title: ['From the first photo', 'to smooth again'], image: 35149611, steps: HOW([['Mark the dents', 'Tap them on the truck and add a few photos.'], ['We look them over', 'You get a call or a text with the next step.'], ['Bring it in', 'We work the metal back into shape.']]) },
    copy: { ...collisionProfile.copy, servicesTitle: ['Dings, dents', 'and hail'] },
  },
}

/* ---------- Detailers: wash the mud off by hand ---------- */

const detailingProfile = neutral(whitesAutoShopProfile, {
  logoIcon: 'Sparkles',
  symptomExplorer: undefined,
  hero: { ...whitesAutoShopProfile.hero, directionsCta: 'Get directions', primaryHref: '#detail-studio', primaryCta: 'Wash this truck', headline: () => 'Bring it in dirty.', subheadline: () => 'Wash the truck on this page, pick what yours needs, and send it over for a price.' },
  areaService: 'Auto detailing',
  quote: {
    title: 'Get a detail price',
    subtitle: 'Tell us about the vehicle. We’ll get back to you with a price.',
    optionsTitle: 'What does it need?',
    options: [
      { key: 'full', label: 'The full detail', icon: 'Sparkles' },
      { key: 'exterior', label: 'Outside only', icon: 'Droplets' },
      { key: 'interior', label: 'Inside only', icon: 'Car' },
      { key: 'paint', label: 'Polish or scratches', icon: 'Sun' },
      { key: 'ceramic', label: 'Ceramic coating', icon: 'ShieldCheck' },
      { key: 'unsure', label: 'I’m not sure', icon: 'HelpCircle' },
      { key: 'several', label: 'My picks', icon: 'ClipboardList', hidden: true },
    ],
    fields: [
      { key: 'concerns', label: 'What it needs', type: 'concerns' },
      { key: 'year', label: 'Year', type: 'year', half: true },
      { key: 'make', label: 'Make', type: 'make', half: true },
      { key: 'model', label: 'Model', type: 'text', placeholder: 'Model', half: true },
      { key: 'color', label: 'Color', type: 'text', placeholder: 'Color', half: true },
      { key: 'when', label: 'When works for you?', type: 'select', options: ['As soon as you can', 'This week', 'This weekend', 'Next week', 'Just checking the price'] },
      { key: 'notes', label: 'Anything else', type: 'textarea', placeholder: 'Pet hair, stains, a smell, something you’re selling it for' },
    ],
    photo: true,
    photoLabel: 'Add a photo of the vehicle (optional)',
    submit: 'Get my price',
    summaryNoun: 'detail',
    ticket: { heading: 'Here’s what the shop gets', title: 'New detail request' },
  },
  detailStudio: {
    kicker: 'Try it',
    title: ['Go ahead,', 'wash it'],
    intro: 'Drag across the truck. Then pick what yours needs and we’ll send you a price.',
    dragTitle: 'Drag to wash it',
    washingTitle: 'Keep going',
    doneTitle: 'That’s the feeling',
    choiceTitle: 'Now yours',
    listTitle: 'Your detail',
    emptyText: 'Pick what it needs and it lands here.',
    cta: 'Get my price',
    option: 'full',
    severalOption: 'several',
    levels: [
      { id: 'light', label: 'Just dusty', amount: 0.45 },
      { id: 'dirty', label: 'Pretty dirty', amount: 0.78 },
      { id: 'mud', label: 'Covered in mud', amount: 1 },
    ],
    choices: [
      { id: 'exterior', group: 'Outside', label: 'Hand wash & wax', option: 'exterior' },
      { id: 'correction', group: 'Outside', label: 'Polish out swirls', option: 'paint' },
      { id: 'ceramic', group: 'Outside', label: 'Ceramic coating', option: 'ceramic' },
      { id: 'wheels', group: 'Outside', label: 'Wheels & tires', option: 'exterior' },
      { id: 'headlights', group: 'Outside', label: 'Cloudy headlights', option: 'exterior' },
      { id: 'engine', group: 'Outside', label: 'Engine bay', option: 'exterior' },
      { id: 'interior', group: 'Inside', label: 'Seats & carpets', option: 'interior' },
      { id: 'pets', group: 'Inside', label: 'Pet hair & smells', option: 'interior' },
    ],
  },
  quickMatch: { layout: 'cards', kicker: 'Sound familiar?', title: ['What does', 'yours look like?'], intro: 'Pick the one that sounds like yours.', items: [] },
  modules: ['detail-studio', 'gallery', 'paint'],
  leadModules: ['detail-studio'],
  gallery: {
    nav: 'Our work', kicker: 'The work', title: 'Foam, polish and shine', intro: '', filters: [],
    items: [
      { image: 5233259, title: 'Hand polish on a dark hood', tag: 'Paint' },
      { image: 4870705, title: 'Wheels, by hand', tag: 'Outside' },
      { image: 6873119, title: 'Vacuum and wipe-down', tag: 'Inside' },
      { image: 30564616, title: 'Foam bath', tag: 'Outside' },
      { image: 14231684, title: 'Machine polish', tag: 'Paint' },
      { image: 6873185, title: 'Console and trim', tag: 'Inside' },
      { image: 5233262, title: 'Bringing back the red', tag: 'Paint' },
      { image: 5233285, title: 'Deep-cleaned seats', tag: 'Inside' },
      { image: 6872149, title: 'Suds on the headlights', tag: 'Outside' },
    ],
  },
  paint: {
    kicker: 'How it works', title: ['Dirty this morning,', 'done tonight'], intro: 'You send it, we price it, you pick the day.', image: 28995187, option: 'full', cta: 'Pick what it needs',
    steps: HOW([
      ['Pick what it needs', 'Tap your list on this page and add a photo if you like.'],
      ['We send a price', 'You get a call or a text with the price and open days.'],
      ['Drive it home clean', 'Drop it off dirty and pick it up looking right.'],
    ]),
  },
  copy: {
    ...whitesAutoShopProfile.copy,
    servicesKicker: 'What we do', servicesTitle: ['Inside, outside', 'and the paint'], whyKicker: 'About us', serviceCta: 'Add it to my detail',
    finalTitle: 'Bring it in dirty.', aboutFallback: (name, location) => `${name} details cars and trucks in ${location}.`,
  },
  images: { about: 6873129, process: 4870705 },
  ai: { ...whitesAutoShopProfile.ai, subject: 'an auto detailing shop', categories: ['Car detailing service'], offer: 'Pick what your car needs and get a price from the shop' },
})

const detailing: TradePreset = {
  label: 'Auto detailing and car wash',
  tool: 'A muddy truck or car the visitor washes clean with a finger, in their own color, and a dirty cabin they vacuum. Then they pick what theirs needs.',
  category: 'Car detailing service',
  search: 'car detailing',
  areaService: 'Auto detailing',
  heroes: [
    { id: 6873129, label: 'Detailer wiping down a black car in a dark wash bay', fx: 0.42, fy: 0.5 },
    { id: 5233259, label: 'Hands polishing a dark hood with light strips in the paint', fx: 0.6, fy: 0.5 },
    { id: 261985, label: 'Black coupe on pure black, very glossy', fx: 0.5, fy: 0.45 },
    { id: 20354945, label: 'Black hatchback in a dark studio', fx: 0.48, fy: 0.5 },
    { id: 6873119, label: 'White sports car being vacuumed', fx: 0.45, fy: 0.5 },
    { id: 9661342, label: 'Dark blue sedan in a parking garage', fx: 0.45, fy: 0.5 },
    { id: 5233262, label: 'Polisher on a bright red door', fx: 0.6, fy: 0.5 },
    { id: 4870705, label: 'Hand washing a wheel with suds', fx: 0.5, fy: 0.5 },
    { id: 20706251, label: 'Clean black muscle car outdoors', fx: 0.45, fy: 0.5 },
  ],
  topics: [
    topic('full', 'Sparkles', [6873129, 20706251], 'full', 'Start with a wash', { studio: { view: 'driver' } }),
    topic('exterior', 'Droplets', [30564616, 28995187], 'exterior', 'Wash it on screen', { studio: { view: 'driver', pick: 'exterior' } }),
    topic('interior', 'Car', [5233285, 6873185], 'interior', 'Add the inside', { studio: { pick: 'interior' } }),
    topic('correction', 'Sun', [14231684, 5233259], 'paint', 'Add a polish', { studio: { view: 'front', pick: 'correction' } }),
    topic('ceramic', 'ShieldCheck', [20051453, 5233259], 'ceramic', 'Add ceramic', { studio: { view: 'front', pick: 'ceramic' } }),
    topic('wheels', 'CircleDot', [4870705, 15002717], 'exterior', 'Add the wheels', { studio: { view: 'driver', pick: 'wheels' } }),
    topic('headlights', 'Lightbulb', [6872149, 4870702], 'exterior', 'Add the headlights', { studio: { view: 'front', pick: 'headlights' } }),
    topic('pets', 'Wind', [5233264, 5233285], 'interior', 'Get rid of it', { studio: { pick: 'pets' } }),
    topic('engine', 'Cog', [29149427], 'exterior', 'Add the engine bay', { studio: { view: 'front', pick: 'engine' } }),
    topic('fleet', 'Truck', [28264496], 'several', 'Ask about your trucks'),
    topic('sale', 'Tag', [20706251], 'full', 'Get it ready', { studio: { view: 'driver' } }),
  ],
  problems: [
    { topic: 'exterior', says: 'It’s covered in mud.' },
    { topic: 'pets', says: 'The dog rides in back.' },
    { topic: 'correction', says: 'The paint is all swirls.' },
    { topic: 'sale', says: 'I’m about to sell it.' },
  ],
  defaultHeroCta: 'Wash this truck',
  facts: ['Cars, trucks and SUVs', 'Inside and out', 'Price before you book', 'Call or send a request'],
  profile: detailingProfile,
}

/* ---------- Salvage and used parts: tap the part ---------- */

const salvageProfile = neutral(cottonSalvageProfile, {
  hero: { ...cottonSalvageProfile.hero, directionsCta: 'Get directions', subheadline: () => 'Tap the part on the truck, tell us what you drive, and we’ll check the yard.' },
  quickMatch: { ...cottonSalvageProfile.quickMatch, layout: 'cards', items: [] },
  gallery: {
    ...cottonSalvageProfile.gallery!, intro: '', filters: [],
    items: cottonSalvageProfile.gallery!.items.map((item) => ({ ...item, title: item.title.replace(/^Example /, '').replace(/^./, (char) => char.toUpperCase()) })),
  },
  copy: { ...cottonSalvageProfile.copy, finalTitle: 'What part do you need?', aboutFallback: (name, location) => `${name} sells used auto parts in ${location}.` },
})

const salvage: TradePreset = {
  label: 'Salvage yard and used parts',
  tool: 'A truck and car that come apart. The visitor taps the parts they need.',
  category: 'Salvage yard',
  search: 'salvage yard',
  areaService: 'Used auto parts',
  heroes: [
    { id: 8909589, label: 'Old pickups lined up in a yard', fx: 0.5, fy: 0.5 },
    { id: 35521868, label: 'Yard in low evening sun', fx: 0.5, fy: 0.5 },
    { id: 18353976, label: 'Classic cars at sunset', fx: 0.5, fy: 0.5 },
    { id: 35503911, label: 'Cars stacked on a rack', fx: 0.5, fy: 0.5 },
    { id: 12502073, label: 'Stacked cars, tall', fx: 0.5, fy: 0.5 },
  ],
  topics: topicsFrom(cottonSalvageProfile, 'Pick the part'),
  problems: [
    { topic: 'panels', says: 'I need a door for my truck.' },
    { topic: 'lights', says: 'My taillight is busted.' },
    { topic: 'engine', says: 'I’m looking for an engine.' },
    { topic: 'glass', says: 'Someone took off my mirror.' },
  ],
  defaultHeroCta: 'Find your part',
  facts: ['Tap the part you need', 'Ask for several at once', 'Photos of the old part welcome', 'We check before you drive over'],
  profile: salvageProfile,
}

/* ---------- Tire shops: tap the tires, wear down the tread, read the size ---------- */

const tireProfile = neutral(tireAutoProfile, {
  logoIcon: 'CircleDot',
  hero: { ...tireAutoProfile.hero, eyebrow: undefined, shopCta: undefined, directionsCta: 'Get directions', primaryHref: '#tire-studio', primaryCta: 'Get a tire price', headline: () => 'Four tires. One price.', subheadline: () => 'Tap the tires you need, add your size and we’ll tell you what we have and what it costs.' },
  areaService: 'New and used tires',
  quote: {
    title: 'Get a tire price',
    subtitle: 'Tell us what you drive. We’ll get back to you with a price.',
    optionsTitle: 'What do you need?',
    options: [
      { key: 'new', label: 'New tires', icon: 'Circle' },
      { key: 'used', label: 'Used tires', icon: 'Recycle' },
      { key: 'flat', label: 'Flat or losing air', icon: 'LifeBuoy' },
      { key: 'mount', label: 'Mounting or balancing', icon: 'RefreshCw' },
      { key: 'valve', label: 'Valve stem', icon: 'Activity' },
      { key: 'order', label: 'A certain tire', icon: 'Search' },
      { key: 'wheels', label: 'Wheels or rims', icon: 'CircleDot' },
      { key: 'roadside', label: 'Stuck with a flat', icon: 'MapPin' },
      { key: 'alignment', label: 'Alignment', icon: 'Crosshair' },
      { key: 'brakes', label: 'Brakes', icon: 'Disc' },
      { key: 'oil', label: 'Oil change', icon: 'Droplets' },
      { key: 'unsure', label: 'I’m not sure', icon: 'HelpCircle' },
      { key: 'several', label: 'Tires and a few other things', icon: 'ClipboardList', hidden: true },
    ],
    fields: [
      { key: 'concerns', label: 'Your tires', type: 'concerns' },
      { key: 'size', label: 'Tire size', type: 'text', placeholder: 'Tire size, like 225/65R17', showFor: ['new', 'used', 'order', 'wheels', 'several', 'unsure'] },
      { key: 'count', label: 'How many?', type: 'chips', options: ['1', '2', '3', '4'], showFor: ['new', 'used', 'order', 'wheels', 'flat', 'mount', 'several', 'unsure'] },
      { key: 'year', label: 'Year', type: 'year', half: true },
      { key: 'make', label: 'Make', type: 'make', half: true },
      { key: 'model', label: 'Model', type: 'text', placeholder: 'Model, like Equinox or F-150' },
      { key: 'when', label: 'When do you need them?', type: 'select', options: ['As soon as you can', 'This week', 'This weekend', 'Next week', 'Just checking the price'] },
      { key: 'notes', label: 'Anything else', type: 'textarea', placeholder: 'A brand you like, your budget, how it drives' },
    ],
    photo: true,
    photoLabel: 'Add a photo of the sidewall (optional)',
    submit: 'Get my price',
    summaryNoun: 'tire',
    ticket: { heading: 'Here’s what the shop gets', title: 'New tire request' },
  },
  tireStudio: {
    kicker: 'Your tires',
    title: ['Tap the ones', 'you need'],
    intro: 'Pick the tires, see how worn they are and add your size. The shop gets all of it at once.',
    tapTitle: 'Tap your tires',
    askTitle: 'What’s going on?',
    listTitle: 'Your request',
    emptyText: 'Everything you tap lands here.',
    cta: 'Get my tire price',
    option: 'new',
    severalOption: 'several',
    problems: [
      { id: 'worn', label: 'Worn out', option: 'new', show: 'tread', depth: 2, text: 'Worn on just one edge? Tell us which one. It says a lot about why.' },
      { id: 'screw', label: 'Nail or screw', option: 'flat', show: 'tread', text: 'Leave it where it is. Pulling it out lets the air go all at once.' },
      { id: 'leak', label: 'Keeps losing air', option: 'flat', text: 'Tell us how often you top it up. The leak can be in the tread, the rim or the valve stem.' },
      { id: 'shake', label: 'Shakes at speed', option: 'mount', text: 'Often a wheel that’s out of balance. Tell us how fast you’re going when it starts.' },
      { id: 'bulge', label: 'Crack or bulge', option: 'new', text: 'A bulge means the tire is broken on the inside. Stay off the highway until someone looks at it.' },
      { id: 'fresh', label: 'Just want new ones', option: 'new', text: 'Add your size on the next step and we’ll come back with a price for the set.' },
    ],
    kindTitle: 'New or used?',
    kinds: [{ label: 'New', option: 'new' }, { label: 'Used', option: 'used' }, { label: 'Either', option: 'new' }],
  },
  quickMatch: { layout: 'cards', kicker: 'Sound familiar?', title: ['What are yours', 'doing?'], intro: 'Pick the one that sounds like yours.', items: [] },
  modules: ['tire-studio', 'gallery', 'paint'],
  leadModules: ['tire-studio'],
  tireSize: undefined, paths: undefined, pathsCopy: undefined,
  gallery: {
    nav: 'The shop', kicker: 'In the shop', title: 'Rubber, rims and tread', intro: '', filters: [],
    items: [
      { image: 113, title: 'All-terrains on a black pickup', tag: 'Trucks' },
      { image: 112, title: 'Pulling your size', tag: 'Tires' },
      { image: 105, title: 'Going on the rim', tag: 'Service' },
      { image: 107, title: 'Four new ones on the SUV', tag: 'Cars' },
      { image: 106, title: 'Used, with miles left', tag: 'Tires' },
      { image: 103, title: 'On the balancer', tag: 'Service' },
      { image: 111, title: 'Torqued by hand', tag: 'Service' },
      { image: 108, title: 'A full set', tag: 'Tires' },
      { image: 104, title: 'New valve stem', tag: 'Service' },
      { image: 39375196, title: 'All-terrain on a red pickup', tag: 'Trucks' },
      { image: 5640639, title: 'On the rack', tag: 'Tires' },
    ],
  },
  paint: {
    kicker: 'How it works', title: ['From your phone', 'to four new tires'], intro: 'No calling around with a flashlight in your mouth, reading numbers off a tire.', image: 102, option: 'new', cta: 'Get a tire price',
    steps: HOW([
      ['Tap your tires', 'One, two or all four. Add the size if you have it, or a photo of the sidewall.'],
      ['We check what we have', 'You get a call or a text with the price, new or used.'],
      ['Pull in', 'We mount them, balance them and you drive home on them.'],
    ]),
  },
  copy: {
    ...tireAutoProfile.copy,
    servicesKicker: 'What we do', servicesTitle: ['Tires and wheels,', 'start to finish'], whyKicker: 'About the shop', serviceCta: 'Get a price',
    finalTitle: 'What size do you need?', aboutFallback: (name, location) => `${name} sells and mounts new and used tires in ${location}.`,
  },
  images: { about: 112, process: 103 },
  ai: { ...tireAutoProfile.ai, subject: 'a tire shop', categories: ['Tire shop'], offer: 'Tap the tires you need and get a price from the shop' },
})

const tires: TradePreset = {
  label: 'Tire shop',
  tool: 'A see-through car or pickup with four real tires to tap, a tread the visitor wears down with a penny test, and the size on the sidewall.',
  category: 'Tire shop',
  search: 'tire shop',
  areaService: 'New and used tires',
  trimForm: true,
  heroes: [
    { id: 101, label: 'Big all-terrain on a black wheel in front of full tire racks, dark, room for text on the left', fx: 0.7, fy: 0.5 },
    { id: 113, label: 'Black lifted pickup on all-terrains outside a shop, sunset', fx: 0.45, fy: 0.5 },
    { id: 102, label: 'Gloved hands lifting a new tire onto a dark truck, warm light', fx: 0.66, fy: 0.5 },
    { id: 112, label: 'Worker pulling a tire off a full wall of tires', fx: 0.6, fy: 0.5 },
    { id: 106, label: 'Row of used tires outside at sunrise, bright', fx: 0.6, fy: 0.5 },
    { id: 107, label: 'Silver SUV at the shop door in daylight, bright', fx: 0.5, fy: 0.5 },
    { id: 4833561, label: 'Dark alloy wheel, close', fx: 0.5, fy: 0.5 },
  ],
  topics: [
    topic('new', 'Circle', [108, 112], 'new', 'Pick your tires', { studio: { view: 'tires', pick: 'fresh' } }),
    topic('set', 'CircleDot', [107, 108], 'new', 'Price a full set', { studio: { view: 'tires', part: 'all' } }),
    topic('used', 'Recycle', [106, 5640639], 'used', 'Ask for used ones', { studio: { view: 'tires' } }),
    topic('worn', 'Gauge', [9576099, 109], 'new', 'Check your tread', { studio: { view: 'tread', pick: 'worn' } }),
    topic('flat', 'LifeBuoy', [19499388, 110], 'flat', 'Show us which one', { studio: { view: 'tread', pick: 'screw' } }),
    topic('leak', 'Wind', [104, 110], 'flat', 'Show us which one', { studio: { view: 'tires', pick: 'leak' } }),
    topic('mounting', 'Wrench', [105, 11198985], 'mount', 'Tell us the size', { studio: { view: 'size' } }),
    topic('balance', 'RefreshCw', [103, 111], 'mount', 'Tell us where it shakes', { studio: { view: 'tires', pick: 'shake' } }),
    topic('valve', 'Activity', [104, 110], 'valve', 'Show us which one', { studio: { view: 'tires', pick: 'leak' } }),
    topic('order', 'Search', [112, 5640639], 'order', 'Tell us the size', { studio: { view: 'size' } }),
    topic('truck', 'Truck', [113, 39375196], 'new', 'Pick your tires', { studio: { view: 'tires', pick: 'fresh' } }),
    topic('wheels', 'CircleDot', [4833561, 107], 'wheels', 'Tell us what you drive'),
    topic('roadside', 'MapPin', [110, 19499388], 'roadside', 'Tell us where you are'),
    topic('rotation', 'RefreshCw', [17600886, 111], 'mount', 'Set it up', { studio: { view: 'tires' } }),
    topic('alignment', 'Crosshair', [38324578], 'alignment', 'Tell us what it does'),
    topic('brakes', 'Disc', [3642618], 'brakes', 'Tell us what it does'),
    topic('oil', 'Droplets', [13065700], 'oil', 'Book it in'),
  ],
  renamed: (key, words) => ({ tires: /wheel|rim/i.test(words) && !/tire/i.test(words) ? 'wheels' : 'new', install: 'mounting', tpms: 'valve', repair: 'roadside' })[key],
  problems: [
    { topic: 'worn', says: 'Mine are about bald.' },
    { topic: 'set', says: 'I need all four.' },
    { topic: 'used', says: 'I just need one used tire.' },
    { topic: 'balance', says: 'It shakes on the highway.' },
  ],
  defaultHeroCta: 'Get a tire price',
  facts: ['New and used tires', 'Cars, SUVs and pickups', 'Send a photo of the sidewall', 'Call or send a request'],
  profile: tireProfile,
}

/* ---------- Trades that reuse the older tools ---------- */

/** The words around an older tool. They were written for another shop, so every trade brings its own. */
interface TradeWords {
  services: { kicker: string; title: [string, string]; cta: string }
  quote: { title: string; subtitle: string; ask?: string; notes?: string }
  how: { title: [string, string]; intro: string; image: number; steps: Array<[string, string]> }
}

const TOOL_LINKS: Partial<Record<ModuleKey, CheckHref>> = {
  'truck-check': '#truck-check', 'atv-check': '#atv-check', 'field-check': '#field-check', 'engine-check': '#engine-check', 'exhaust-check': '#exhaust-check', drivetrain: '#drivetrain',
  stance: '#stance', build: '#build', inventory: '#inventory', 'damage-selector': '#damage',
}

function reuse(source: SpecialtyProfile, own: Omit<TradePreset, 'profile' | 'heroes' | 'topics'> & { heroes?: HeroPhoto[]; topics?: Topic[]; modules: ModuleKey[]; words: TradeWords; cards?: string; gallery?: { title: string; items: GalleryItem[]; nav?: string; kicker?: string } }): TradePreset {
  const { modules, words, cards = 'Tell us about it', heroes, topics, gallery, ...rest } = own
  const { options, fields } = source.quote
  // The tool is what the page is about: the main button opens it and it sits right under the first screen.
  const tool = TOOL_LINKS[modules[0]]
  return {
    ...rest,
    trimForm: true,
    heroes: heroes || heroesFrom(source),
    topics: topics || topicsFrom(source, cards),
    profile: neutral(source, {
      modules: [...modules, 'paint'],
      paint: { kicker: 'How it works', title: words.how.title, intro: words.how.intro, image: words.how.image, option: options[0].key, cta: own.defaultHeroCta, steps: HOW(words.how.steps) },
      quote: {
        ...source.quote, title: words.quote.title, subtitle: words.quote.subtitle, optionsTitle: words.quote.ask || source.quote.optionsTitle,
        options: options.some((item) => item.key === 'unsure') ? options : [...options, { key: 'unsure', label: 'Something else', icon: 'HelpCircle' }],
        fields: fields.map((field) => (field.key === 'notes' && words.quote.notes ? { ...field, placeholder: words.quote.notes } : field)),
      },
      copy: { ...source.copy, servicesKicker: words.services.kicker, servicesTitle: words.services.title, serviceCta: words.services.cta, whyKicker: 'About the shop', aboutFallback: (name, location) => `${name} in ${location}.` },
      areaService: own.areaService,
      inventory: source.inventory && { ...source.inventory, intro: 'Tap one to see it bigger, then ask us about it.' },
      hero: { ...source.hero, directionsCta: 'Get directions', eyebrow: undefined, ...(tool && { primaryHref: tool, primaryCta: own.defaultHeroCta }) },
      quickMatch: { ...source.quickMatch, layout: 'cards', kicker: 'Sound familiar?', title: ['Start with', 'your problem'], intro: 'Pick the one that sounds like yours.', items: [] },
      gallery: gallery
        ? { nav: 'The shop', kicker: 'In the shop', intro: '', filters: [], ...gallery }
        : source.gallery && { ...source.gallery, intro: '', filters: [] },
    }),
  }
}

const transmissionBase = reuse(transmissionProfile, {
  label: 'Transmission shop',
  tool: 'Gearbox symptom check. The visitor picks slipping, a late shift, a leak, a noise or a warning light, and the drivetrain shows where that usually starts.',
  category: 'Transmission shop',
  search: 'transmission repair',
  areaService: 'Transmission repair',
  modules: ['drivetrain', 'gallery'],
  defaultHeroCta: 'Show the symptoms',
  heroes: [
    { id: 7568428, label: 'Transmission gears, dark and close', fx: 0.6, fy: 0.5 },
    { id: 32152042, label: 'Transmission open under the vehicle', fx: 0.55, fy: 0.45 },
    { id: 29181493, label: 'Transmission apart on the bench', fx: 0.4, fy: 0.55 },
    { id: 28721763, label: 'Cutaway transmission, gears and clutches', fx: 0.5, fy: 0.5 },
  ],
  topics: [
    topic('diagnostics', 'ScanLine', [32152042, 7568428], 'diagnostics', 'Tell us the symptoms'),
    topic('repair', 'Cog', [32152042, 29181493, 7568427, 41610816, 29181492, 5680755], 'transmission', 'Tell us about the shift'),
    topic('rebuild', 'RefreshCw', [29181493, 28721763], 'rebuild', 'Ask about a rebuild'),
    topic('replacement', 'RefreshCw', [28721763, 32152042], 'rebuild', 'Ask about a replacement'),
    topic('fluid', 'Droplet', [32152042, 29181493], 'transmission', 'Tell us about the fluid'),
    topic('drivetrain', 'Activity', [37175105, 7568427], 'drivetrain', 'Tell us about the noise'),
  ],
  gallery: {
    title: 'Gears and the drivetrain',
    items: [
      { image: 7568427, title: 'Gear set, up close', tag: 'Gears' },
      { image: 32152042, title: 'Open under the vehicle', tag: 'Repair' },
      { image: 29181493, title: 'Apart on the bench', tag: 'Rebuild' },
      { image: 28721763, title: 'Gears and clutches', tag: 'Rebuild' },
      { image: 37175105, title: 'Axle and driveline', tag: 'Driveline' },
      { image: 7568428, title: 'Gear teeth, close', tag: 'Gears' },
    ],
  },
  words: {
    services: { kicker: 'What we work on', title: ['Transmissions', 'and shifting'], cta: 'Ask about this' },
    quote: { title: 'Request a quote', subtitle: 'Year, make, model, and what it is doing.', ask: 'What do you need?', notes: 'Slipping, a late shift, a noise, a leak, or a warning light' },
    how: { title: ['From the symptom', 'to the shop'], intro: 'Pick what the vehicle is doing, then tell us the year, make and model.', image: 29181493, steps: [['Show the symptoms', 'Pick slipping, a late shift, a leak, a noise or a warning light.'], ['Tell us what you drive', 'Year, make and model. A photo of the leak or the dash helps.'], ['We call you back', 'You hear what we will check and when to bring it in.']] },
  },
  problems: [
    { topic: 'repair', says: 'It slips between gears.' },
    { topic: 'repair', says: 'It takes a second to shift.' },
    { topic: 'drivetrain', says: 'It whines or clunks.' },
    { topic: 'diagnostics', says: 'A warning light came on.' },
  ],
  facts: ['Cars, trucks and SUVs', 'Year, make and model', 'Symptoms help us start', 'Call or ask for a quote'],
})
const transmission: TradePreset = {
  ...transmissionBase,
  profile: {
    ...transmissionBase.profile,
    quote: {
      ...transmissionBase.profile.quote,
      options: [
        { key: 'transmission', label: 'Transmission repair', icon: 'Cog' },
        { key: 'diagnostics', label: 'Diagnostics', icon: 'ScanLine' },
        { key: 'rebuild', label: 'Rebuild or replacement', icon: 'RefreshCw' },
        { key: 'drivetrain', label: 'Drivetrain noise', icon: 'Activity' },
        { key: 'unsure', label: 'Something else', icon: 'HelpCircle' },
      ],
    },
  },
}

const exhaustBase = reuse(mufflerProfile, {
  label: 'Muffler and exhaust shop',
  tool: 'A see-through pickup with the full exhaust. The visitor taps the muffler, converter, pipe, hangers or tips, or picks what the exhaust is doing.',
  category: 'Muffler shop',
  search: 'muffler repair',
  areaService: 'Exhaust and muffler repair',
  modules: ['exhaust-check', 'gallery'],
  defaultHeroCta: 'Show us the exhaust',
  heroes: [
    { id: 10827691, label: 'Twin polished tips on a dark car', fx: 0.4, fy: 0.5 },
    { id: 27258913, label: 'Chrome tip, close and dark', fx: 0.5, fy: 0.5 },
    { id: 30090368, label: 'Rear of a red classic muscle car', fx: 0.6, fy: 0.5 },
    { id: 20706251, label: 'Black muscle car, front three-quarter', fx: 0.45, fy: 0.5 },
    { id: 4489708, label: 'Mechanic facing a black car on the lift', fx: 0.68, fy: 0.45 },
    { id: 8985613, label: 'Mechanic in blue under a lifted car, bright', fx: 0.6, fy: 0.4 },
  ],
  topics: [
    topic('exhaust', 'Wind', [10827691, 27258913], 'estimate', 'Show us the muffler', { check: 'muffler' }),
    topic('noise', 'Volume2', [8985514, 27258913], 'estimate', 'Show us the leak', { check: 'smell' }),
    topic('light', 'Lightbulb', [10827691, 8985514], 'estimate', 'Show us the converter', { check: 'light' }),
    topic('engine', 'Gauge', [190574, 29149427], 'engine', 'Tell us what it does'),
    topic('brakes', 'Disc', [30470930, 34277923], 'brakes', 'Tell us about the brakes'),
    topic('performance', 'Zap', [20706251, 30090368], 'performance', 'Show us the tips', { check: 'tip' }),
    topic('converter', 'ShieldCheck', [8985514, 10827691], 'estimate', 'Show us the converter', { check: 'converter' }),
  ],
  gallery: {
    title: 'Pipes, tips and welds',
    items: [
      { image: 10827691, title: 'Polished twin tips', tag: 'Tips' },
      { image: 8985514, title: 'Full system from below', tag: 'Repair' },
      { image: 30090368, title: 'Classic rear end', tag: 'Custom' },
      { image: 5846247, title: 'Welding in the shop', tag: 'Repair' },
      { image: 40206134, title: 'Built-in tips', tag: 'Tips' },
      { image: 27258913, title: 'Straight and clean', tag: 'Tips' },
    ],
  },
  words: {
    services: { kicker: 'What we fix', title: ['Mufflers, leaks', 'and converters'], cta: 'Ask about this' },
    quote: { title: 'Tell us about the exhaust', subtitle: 'The vehicle, and what it is doing.', ask: 'What do you need?', notes: 'The sound, where you hear it, or the exhaust you want fitted' },
    how: { title: ['From the noise', 'to the shop'], intro: 'Show us where it starts, then tell us what you drive.', image: 8985514, steps: [['Show us the exhaust', 'Tap the muffler, the pipe, the converter or the tips.'], ['Tell us what you drive', 'Year, make and model. A photo of the leak helps too.'], ['We call you back', 'You hear what we will check and when to bring it in.']] },
  },
  problems: [
    { topic: 'exhaust', says: 'It got really loud.' },
    { topic: 'exhaust', says: 'Something rattles underneath.' },
    { topic: 'noise', says: 'I smell exhaust.' },
    { topic: 'light', says: 'The check engine light is on.' },
  ],
  facts: ['Cars, trucks and SUVs', 'Send us the sound on video', 'Repairs and custom pipes', 'Call or send a request'],
})
const exhaust: TradePreset = {
  ...exhaustBase,
  profile: {
    ...exhaustBase.profile,
    leadModules: ['exhaust-check'],
    quote: {
      ...exhaustBase.profile.quote,
      options: [
        { key: 'estimate', label: 'Exhaust estimate', icon: 'Wind' },
        { key: 'performance', label: 'Performance exhaust', icon: 'Zap' },
        { key: 'engine', label: 'Engine diagnostics', icon: 'Gauge' },
        { key: 'brakes', label: 'Brakes', icon: 'Disc' },
        { key: 'unsure', label: 'Something else', icon: 'HelpCircle' },
      ],
    },
    copy: {
      ...exhaustBase.profile.copy,
      aboutFallback: (name, location) => `${name} repairs mufflers and exhaust systems in ${location}.`,
      facts: ['Muffler and exhaust work', 'Leak checks before parts go on', 'Cars, pickups and trucks', 'Call or send a request'],
    },
  },
}
const glass = reuse(glassProfile, {
  label: 'Auto glass', tool: 'Chip-or-crack picker that says whether it can likely be repaired.', category: 'Auto glass shop', search: 'windshield repair', areaService: 'Auto glass repair',
  heroes: [
    { id: 11950155, label: 'Installer in gloves setting a windshield, bright', fx: 0.4, fy: 0.5 },
    { id: 11734702, label: 'Dark car with a smashed windshield, gray sky', fx: 0.6, fy: 0.5 },
    { id: 7049027, label: 'Long cracks in dark glass, close', fx: 0.5, fy: 0.5 },
    { id: 6872159, label: 'Wet windshield, dark and close', fx: 0.5, fy: 0.5 },
    { id: 34242746, label: 'View through a windshield at night', fx: 0.6, fy: 0.4 },
  ],
  gallery: { title: 'Chips, cracks and clear glass', items: [
    { image: 11950155, title: 'Setting the new glass', tag: 'Install' },
    { image: 7049027, title: 'A crack on the move', tag: 'Damage' },
    { image: 11734702, title: 'This one gets replaced', tag: 'Damage' },
    { image: 2265634, title: 'Side window, in pieces', tag: 'Damage' },
    { image: 7409799, title: 'Wipers and camera area', tag: 'Install' },
    { image: 6872159, title: 'Clear again', tag: 'Install' },
  ] },
  modules: ['damage-selector', 'gallery'], defaultHeroCta: 'Check my glass',
  words: { services: { kicker: 'What we do', title: ['Chips, cracks', 'and broken glass'], cta: 'Send a photo' }, quote: { title: 'Get a glass price', subtitle: 'Tell us what broke. A photo helps.' }, how: { title: ['From a photo', 'to clear glass'], intro: 'A picture of the chip next to a coin tells us most of what we need.', image: 2265634, steps: [['Show us the damage', 'Pick the glass, say how big it is and add a photo.'], ['We tell you what it takes', 'Repair or new glass, and what it costs.'], ['We set the glass', 'You get a time, and the car back with a clear view.']] } },
  problems: [{ topic: 'chip', says: 'A rock chipped it.' }, { topic: 'crack', says: 'The crack is spreading.' }, { topic: 'side-rear', says: 'Someone broke my window.' }, { topic: 'calibration', says: 'My car has cameras up there.' }],
  facts: ['Windshields and side glass', 'Send a photo of the chip', 'Insurance or out of pocket', 'Call or send a request'],
})
const roadsideBase = reuse(roadsideProfile, {
  label: 'Roadside help and towing (mostly cars)', tool: 'See-through car, pickup and semi. The visitor picks what happened, the spot lights up, and their location goes along.', category: 'Towing service', search: 'roadside assistance', areaService: 'Roadside help',
  heroes: [
    { id: 11053643, label: 'Truck on a dark road at dusk', fx: 0.4, fy: 0.55 },
    { id: 7019604, label: 'Red semi in a dark shop with its lights on', fx: 0.62, fy: 0.5 },
    { id: 28264496, label: 'White semi on an open highway, low sun', fx: 0.5, fy: 0.5 },
    { id: 7018493, label: 'Mechanic working under a red truck, dark', fx: 0.6, fy: 0.5 },
    { id: 13601011, label: 'RV alone in open country at dusk', fx: 0.5, fy: 0.5 },
    { id: 110, label: 'Dark SUV on a flat tire in a parking lot at dusk', fx: 0.4, fy: 0.55 },
    { id: 34242746, label: 'View through a windshield at night, for cars and lockouts', fx: 0.6, fy: 0.4 },
  ],
  topics: [
    topic('tow', 'Truck', [6496813, 11053643], 'emergency', 'Ask for a tow', { check: 'tow' }),
    topic('lockout', 'Key', [34242746, 6873119], 'emergency', 'Tell us where you are', { check: 'lock' }),
    topic('jump', 'BatteryWarning', [32282233, 37177070], 'emergency', 'Get a jump', { check: 'start' }),
    topic('flat', 'CircleDot', [110, 19499388], 'emergency', 'Get it changed', { check: 'flat' }),
    topic('stuck', 'MapPin', [13601011, 33799044], 'emergency', 'Tell us where you are', { check: 'stuck' }),
    ...topicsFrom(roadsideProfile, 'Tell us about it').map((item) => ({ ...item, images: item.images.filter((id) => id !== 5180600), check: ({ electrical: 'start', air: 'air', cooling: 'hot', engine: 'diesel' } as Record<string, string>)[item.key] })),
  ],
  gallery: { title: 'Out where it broke down', items: [
    { image: 28264496, title: 'Rolling again', tag: 'Road' },
    { image: 7019604, title: 'Night call', tag: 'Repair' },
    { image: 110, title: 'Flat at the end of the day', tag: 'Road' },
    { image: 17600886, title: 'Wheel off, spare on', tag: 'Repair' },
    { image: 7018493, title: 'Under the truck', tag: 'Repair' },
    { image: 32282232, title: 'Battery and cables', tag: 'Repair' },
    { image: 6720542, title: 'Into the front end', tag: 'Repair' },
    { image: 18468416, title: 'The whole fleet', tag: 'Road' },
  ] },
  modules: ['truck-check', 'fleet', 'gallery'], defaultHeroCta: 'Show us what happened',
  words: { services: { kicker: 'What we do on the road', title: ['Help that comes', 'to you'], cta: 'Ask for this' }, quote: { title: 'Get help', subtitle: 'Tell us where you are and what happened.', notes: 'What it did before it stopped, warning lights, anything heavy on board' }, how: { title: ['From the shoulder', 'to rolling again'], intro: 'The more we know before we leave, the better we show up prepared.', image: 17600886, steps: [['Send your location', 'One tap on your phone, or a highway and exit.'], ['Tell us what it does', 'What you drive and what happened.'], ['We call you', 'You hear who is coming and what to do until then.']] } },
  problems: [{ topic: 'tow', says: 'It died on the shoulder.' }, { topic: 'jump', says: 'It just clicks.' }, { topic: 'flat', says: 'I’ve got a flat and no jack.' }, { topic: 'lockout', says: 'My keys are on the seat.' }],
  facts: ['We come to you', 'Cars, trucks and trailers', 'Send your location in one tap', 'Call first if you’re in traffic'],
})
/** The older form was written for semis. Most calls are a car with a flat, so cars come first here. */
const ROADSIDE_PROBLEMS = [
  { label: 'Needs a tow', icon: 'Truck' },
  { label: 'Won’t start', icon: 'BatteryWarning' },
  { label: 'Flat tire', icon: 'CircleDot' },
  { label: 'Locked out', icon: 'Key' },
  { label: 'Stuck or off the road', icon: 'MapPin' },
  { label: 'Overheating', icon: 'Thermometer' },
  { label: 'Air or brake problem', icon: 'Wind' },
  { label: 'Something else', icon: 'HelpCircle' },
]
const ROADSIDE_VEHICLES = [
  { label: 'Car or SUV', icon: 'Car', image: 110 },
  { label: 'Pickup', icon: 'Truck', image: 113 },
  { label: 'Semi or box truck', icon: 'Truck', image: 40115475 },
  { label: 'RV or motorhome', icon: 'Caravan', image: 33799044 },
]
const roadside: TradePreset = {
  ...roadsideBase,
  profile: {
    ...roadsideBase.profile,
    emergency: roadsideBase.profile.emergency && { ...roadsideBase.profile.emergency, secondaryOption: 'unsure', secondaryCta: 'Not stranded? Send us a question' },
    quote: {
      ...roadsideBase.profile.quote,
      fields: roadsideBase.profile.quote.fields.map((field) => (
        field.key === 'vehicle' ? { ...field, options: ROADSIDE_VEHICLES.map((item) => item.label) }
          : field.key === 'make' ? { key: 'make', label: 'Make', type: 'make', showFor: field.showFor }
            : field.key === 'model' ? { ...field, placeholder: 'Model and year' }
              : field.key === 'problem' ? { ...field, options: ROADSIDE_PROBLEMS.map((item) => item.label) }
                : field)),
    },
    dispatch: undefined,
    truckCheck: {
      kicker: 'What happened?', title: ['Show us', 'what happened'],
      intro: 'Pick what you drive and what it’s doing. Add where you are and it all comes to us in one go.',
      ask: 'What’s going on?', location: 'Where are you?',
      vehicles: ROADSIDE_VEHICLES.slice(0, 3),
      systems: [
        { id: 'battery', label: 'Battery', text: 'Clicking, slow or nothing at all. Leave the key off, turn your hazards on, and tell us what you hear when you try it.', option: 'emergency' },
        { id: 'tires', label: 'Tires', text: 'Don’t drive on it. Tell us which corner it is and whether you have a spare.', option: 'emergency' },
        { id: 'diesel', label: 'Engine', text: 'If it’s hot, shut it off and leave the cap closed. Tell us about any smoke, puddle or warning light.', option: 'emergency' },
        { id: 'brakes', label: 'Brakes', text: 'If it doesn’t stop right, don’t try to limp it home. Leave it where it’s safe and tell us what it did.', option: 'emergency' },
      ],
      symptoms: [
        { id: 'start', label: 'Won’t start', systems: ['battery', 'diesel'], option: 'emergency' },
        { id: 'flat', label: 'Flat tire', systems: ['tires'], option: 'emergency', needs: ['flat', 'roadside'] },
        { id: 'tow', label: 'Needs a tow', systems: [], option: 'emergency', needs: ['tow'], text: 'Tell us where it is, where it has to go, and whether it still rolls and steers.' },
        { id: 'lock', label: 'Locked out', systems: [], option: 'emergency', needs: ['lockout'], text: 'Tell us the make and year and where the keys are. If a child or a pet is inside, call 911 first.' },
        { id: 'stuck', label: 'Stuck or off the road', systems: [], option: 'emergency', needs: ['stuck', 'tow'], text: 'Tell us how far off the road it is and what it’s sitting in. A photo helps us bring the right gear.' },
        { id: 'hot', label: 'Overheating', systems: ['diesel'], option: 'emergency' },
        { id: 'air', label: 'Air or brake problem', systems: ['brakes'], option: 'emergency' },
      ],
      note: 'If you’re in traffic, get to a safe spot first. We go over the rest on the phone.',
      cta: 'Send this and my location',
    },
  },
}

/* ---------- Mobile tires: they drive out with the tire, and help with the rest of the roadside while they are there ---------- */

const RESCUE_VEHICLES = [
  { label: 'Car or SUV', icon: 'Car', image: 110 },
  { label: 'Pickup', icon: 'Truck', image: 113 },
  { label: 'Semi', icon: 'Truck', image: 40115475, needs: ['semi', 'truck', 'fleet'] },
  { label: 'Trailer', icon: 'Container', image: 117, needs: ['trailer'] },
]
const RESCUE_PROBLEMS = ['Flat or low tire', 'Blowout', 'Need a tire put on', 'Won’t start', 'Locked out', 'Out of gas', 'Needs a tow', 'Stuck or off the road', 'Something else']
const RESCUE_CALLS = ['emergency', 'tires', 'jump', 'roadside']
const tireRescueBase = reuse(roadsideProfile, {
  label: 'Mobile tire repair (they drive out to flats and blowouts, often with jump-starts and other roadside help)',
  tool: 'See-through car, pickup, semi and trailer. The driver taps the bad tire, says which side, axle and dual, adds the size, and the location goes along.',
  category: 'Tire repair shop', search: 'mobile tire repair', areaService: 'Mobile tire repair and roadside help',
  heroes: [
    { id: 114, label: 'Tire tech in orange at a semi wheel at night, service truck lights behind, dark empty road on the left', fx: 0.72, fy: 0.5 },
    { id: 119, label: 'Tire tech in a hi-vis vest tightening a semi wheel on the shoulder, bright day, cones', fx: 0.6, fy: 0.5 },
    { id: 116, label: 'Tech putting a wheel on a dark car at the roadside, blue evening, amber light', fx: 0.6, fy: 0.5 },
    { id: 118, label: 'Open tire service truck at dusk: tires, compressor, orange hose', fx: 0.6, fy: 0.55 },
    { id: 117, label: 'Trailer wheels and a warning triangle at sunset', fx: 0.6, fy: 0.6 },
    { id: 115, label: 'Shredded truck tire on the shoulder at sunset', fx: 0.35, fy: 0.5 },
    { id: 110, label: 'Dark SUV on a flat tire in a parking lot at dusk', fx: 0.4, fy: 0.55 },
    { id: 28264496, label: 'White semi on an open highway, low sun', fx: 0.5, fy: 0.5 },
  ],
  topics: [
    topic('flat', 'CircleDot', [110, 19499388], 'emergency', 'Show us which tire', { check: 'flat' }),
    topic('blowout', 'AlertOctagon', [115, 116], 'emergency', 'Show us which tire', { check: 'blowout' }),
    topic('semi', 'Truck', [6720551, 114], 'emergency', 'Show us on the truck', { check: 'tire-drive@Semi' }),
    topic('trailer', 'Container', [117, 40115475], 'emergency', 'Show us on the trailer', { check: 'tire-trailer@Trailer' }),
    topic('jump', 'BatteryWarning', [37177070, 32282233], 'jump', 'Get a jump', { check: 'start' }),
    topic('new', 'Disc', [118, 112], 'tires', 'Tell us the size', { check: 'mount' }),
    topic('used', 'Repeat', [106, 108], 'tires', 'Tell us the size', { check: 'mount' }),
    topic('mount', 'Wrench', [116, 105], 'tires', 'Show us where it goes', { check: 'mount' }),
    topic('spare', 'RefreshCw', [17600886, 102], 'emergency', 'Show us which tire', { check: 'flat' }),
    topic('lockout', 'Key', [34242746, 6873119], 'roadside', 'Tell us where you are', { check: 'lock' }),
    topic('gas', 'Fuel', [13601011, 34242746], 'roadside', 'Tell us where you are', { check: 'gas' }),
    topic('tow', 'Siren', [6496813, 11053643], 'roadside', 'Ask for a tow', { check: 'tow' }),
    topic('stuck', 'MapPin', [33799044, 13601011], 'roadside', 'Tell us where you are', { check: 'stuck' }),
    topic('fleet', 'Building2', [18468416, 35996049], 'fleet', 'Tell us about your trucks'),
  ],
  gallery: { nav: 'Photos', kicker: 'On the road', title: 'Out where the tire quit', items: [
    { image: 119, title: 'Steer tire, back on', tag: 'Trucks' },
    { image: 118, title: 'The shop, on wheels', tag: 'Road' },
    { image: 116, title: 'Wheel on, almost done', tag: 'Cars' },
    { image: 115, title: 'What a blowout leaves', tag: 'Road' },
    { image: 117, title: 'Triangle out first', tag: 'Trucks' },
    { image: 114, title: 'Night call', tag: 'Trucks' },
    { image: 19499388, title: 'Found the screw', tag: 'Cars' },
    { image: 17600886, title: 'Wheel off, spare on', tag: 'Cars' },
    { image: 28264496, title: 'Rolling again', tag: 'Road' },
    { image: 110, title: 'Flat at the end of the day', tag: 'Cars' },
    { image: 32282233, title: 'Battery and cables', tag: 'Cars' },
  ] },
  modules: ['truck-check', 'fleet', 'gallery'], defaultHeroCta: 'Show us the tire',
  words: {
    services: { kicker: 'What we do on the road', title: ['Tires and help', 'where you sit'], cta: 'Ask for this' },
    quote: { title: 'Get us out there', subtitle: 'Where you are, what you drive and which tire it is.', notes: 'Do you have a spare? Which way were you headed? Anything heavy on board?' },
    how: { title: ['From flat', 'to rolling again'], intro: 'The right tire has to be on our truck before we leave. That’s why we ask first.', image: 116, steps: [['Tap the bad tire', 'Pick what you drive and touch the tire. Add the size if you can read it.'], ['Send where you are', 'One tap on your phone, or a highway and mile marker.'], ['We call you', 'We go over the tire and the price with you, then head out.']] },
  },
  problems: [{ topic: 'flat', says: 'I’ve got a flat and no spare.' }, { topic: 'blowout', says: 'My tire just came apart.' }, { topic: 'semi', says: 'I lost a dual on my semi.' }, { topic: 'jump', says: 'It just clicks.' }],
  facts: ['We come to you', 'Cars, trucks and trailers', 'Send your location in one tap', 'In traffic? Call first'],
})
const tireRescue: TradePreset = {
  ...tireRescueBase,
  profile: {
    ...tireRescueBase.profile,
    emergency: { callCta: 'Call for tire help', requestCta: 'Send my location', requestOption: 'emergency', secondaryOption: 'unsure', secondaryCta: 'Not stranded? Send us a question' },
    dispatch: undefined,
    copy: { ...tireRescueBase.profile.copy, whyKicker: 'Who shows up' },
    fleet: tireRescueBase.profile.fleet && {
      ...tireRescueBase.profile.fleet,
      kicker: 'Trucks and trailers', title: ['Tires for', 'the whole yard'],
      intro: 'A truck on the shoulder doesn’t earn. Give your drivers one number for tires.',
      points: [
        { icon: 'Siren', title: 'On the road', text: 'Your driver sends the location and the tire. You don’t have to play telephone.' },
        { icon: 'MapPinned', title: 'In your yard', text: 'Worn or damaged tires changed where your trucks park.' },
        { icon: 'ClipboardList', title: 'Sizes on file', text: 'Tell us what your trucks and trailers run, so we know it before the call.' },
        { icon: 'Truck', title: 'Steer, drive, trailer', text: 'Singles and duals, inside and outside.' },
      ],
      cta: 'Talk to us about your trucks',
    },
    quote: {
      ...tireRescueBase.profile.quote,
      optionsTitle: 'What do you need?',
      options: [
        { key: 'emergency', label: 'Flat or blowout', icon: 'CircleDot' },
        { key: 'tires', label: 'A new or used tire', icon: 'Disc' },
        { key: 'jump', label: 'Jump-start', icon: 'BatteryWarning' },
        { key: 'roadside', label: 'Other roadside help', icon: 'Siren' },
        { key: 'fleet', label: 'Tires for our trucks', icon: 'Building2' },
        { key: 'unsure', label: 'Something else', icon: 'HelpCircle' },
      ],
      fields: [
        { key: 'location', label: 'Where are you?', type: 'geo', placeholder: 'Highway, exit, mile marker or address', showFor: RESCUE_CALLS },
        { key: 'vehicle', label: 'What do you drive?', type: 'chips', options: [...RESCUE_VEHICLES.map((item) => item.label), 'Box truck', 'RV'], showFor: RESCUE_CALLS },
        { key: 'problem', label: 'What happened?', type: 'chips', options: RESCUE_PROBLEMS, showFor: ['emergency', 'roadside'] },
        { key: 'wheel', label: 'Which tire?', type: 'text', placeholder: 'Which tire? Front or rear, side, inside or outside', showFor: ['emergency', 'tires'] },
        { key: 'size', label: 'Tire size', type: 'text', placeholder: 'Tire size, like 225/65R17', showFor: ['emergency', 'tires'] },
        { key: 'model', label: 'Make and model', type: 'text', placeholder: 'Make, model and year', showFor: ['jump', 'roadside'] },
        { key: 'urgency', label: 'How urgent?', type: 'chips', options: ['Stranded now', 'Safe spot, need it today', 'This week'], showFor: RESCUE_CALLS },
        ...tireRescueBase.profile.quote.fields.filter((field) => ['company', 'fleetSize', 'notes'].includes(field.key)),
      ],
      photoLabel: 'Photo of the tire or the numbers on its side (optional)',
      summaryNoun: 'tire call',
    },
    truckCheck: {
      kicker: 'Which tire is it?', title: ['Tap the tire', 'that quit'],
      intro: 'Pick what you drive and touch the bad tire. Add the size and where you are, and it all comes to us in one go.',
      ask: 'What’s going on?', location: 'Where are you?', tires: true, nav: 'Tire check',
      vehicles: RESCUE_VEHICLES,
      systems: [
        { id: 'tire-front', label: 'Front tire', text: 'Don’t drive on it. Tell us the side, and whether you have a spare that holds air.', option: 'emergency' },
        { id: 'tire-rear', label: 'Rear tire', text: 'Don’t drive on it. Tell us the side, and whether you have a spare that holds air.', option: 'emergency' },
        { id: 'tire-steer', label: 'Steer tire', text: 'Leave the truck where it’s safe. Tell us the side and read us the size if you can get to it.', option: 'emergency' },
        { id: 'tire-drive', label: 'Drive tires', text: 'Two axles, two tires on each end. Tell us which one, because an inside dual takes more work than an outside one.', option: 'emergency' },
        { id: 'tire-trailer', label: 'Trailer tires', text: 'Tell us the axle and the side. On a small trailer the size matters most, so read it to us if you can.', option: 'emergency' },
        { id: 'battery', label: 'Battery', text: 'Clicking, slow or nothing at all. Leave the key off, and tell us what you hear when you try it.', option: 'jump', needs: ['jump'] },
      ],
      symptoms: [
        { id: 'flat', label: 'Flat or low tire', systems: ['tire-front', 'tire-rear', 'tire-steer', 'tire-drive', 'tire-trailer'], option: 'emergency', tap: true, text: 'Tap the tire that’s down. If there’s a nail or a screw in it, leave it in.' },
        { id: 'blowout', label: 'Blowout', systems: ['tire-front', 'tire-rear', 'tire-steer', 'tire-drive', 'tire-trailer'], option: 'emergency', tap: true, text: 'Tap the tire that came apart. Stay away from the wheel and the traffic side until we get there.' },
        { id: 'mount', label: 'Need a tire put on', systems: ['tire-front', 'tire-rear', 'tire-steer', 'tire-drive', 'tire-trailer'], option: 'tires', tap: true, needs: ['new', 'used', 'mount'], text: 'Tap where it goes and add the size. If you already have the tire with you, say so in the notes.' },
        { id: 'start', label: 'Won’t start', systems: ['battery'], option: 'jump', needs: ['jump'] },
        { id: 'lock', label: 'Locked out', systems: [], option: 'roadside', needs: ['lockout'], text: 'Tell us the make and year and where the keys are. If a child or a pet is inside, call 911 first.' },
        { id: 'gas', label: 'Out of gas', systems: [], option: 'roadside', needs: ['gas'], text: 'Tell us gas or diesel, and which way you were headed.' },
        { id: 'tow', label: 'Needs a tow', systems: [], option: 'roadside', needs: ['tow'], text: 'Tell us where it is, where it has to go, and whether it still rolls and steers.' },
        { id: 'stuck', label: 'Stuck or off the road', systems: [], option: 'roadside', needs: ['stuck'], text: 'Tell us how far off the road it is and what it’s sitting in. A photo helps.' },
      ],
      note: 'In traffic? Hazards on, get to a safe spot, then call us.',
      cta: 'Send this and my location',
    },
  },
}
/* ---------- Truck road service: the shop drives out to semis and trailers ---------- */

const TRUCK_VEHICLES = [
  { label: 'Semi / tractor-trailer', icon: 'Truck', image: 40115475 },
  { label: 'Trailer', icon: 'Container', image: 2199293, needs: ['trailer', 'tires', 'air'] },
  { label: 'Box / straight truck', icon: 'Truck', image: 6720532 },
  { label: 'Pickup / diesel', icon: 'Truck', image: 34261459 },
]
const TRUCK_PROBLEMS = ['Won’t start', 'Low air or brakes locked', 'Losing power', 'Overheating or losing coolant', 'Flat or blown tire', 'Won’t go into gear', 'Lights or electrical', 'Trailer problem', 'Something else']
const truckRoadBase = reuse(roadsideProfile, {
  label: 'Truck road service (mobile diesel repair, they drive out to semis and trailers)',
  tool: 'See-through semi, trailer, box truck and pickup. The driver picks what it is doing, the spot lights up, and their location goes along.',
  category: 'Truck repair shop', search: 'mobile diesel mechanic', areaService: 'Mobile truck repair',
  heroes: [
    { id: 11053643, label: 'Semi on a dark road at dusk', fx: 0.4, fy: 0.55 },
    { id: 7019604, label: 'Red semi in the dark with its lights on', fx: 0.62, fy: 0.5 },
    { id: 28264496, label: 'White semi on an open highway, low sun', fx: 0.5, fy: 0.5 },
    { id: 7019378, label: 'Mechanic beside a red semi, dark, headlight on', fx: 0.6, fy: 0.5 },
    { id: 7018493, label: 'Mechanic working under a red truck, dark', fx: 0.6, fy: 0.5 },
    { id: 7541350, label: 'Mechanic lifting the front of a big yellow truck', fx: 0.5, fy: 0.5 },
    { id: 40115475, label: 'Red semi with a white trailer on the highway, daylight', fx: 0.6, fy: 0.5 },
    { id: 2199293, label: 'White semis on a hill road in fall', fx: 0.45, fy: 0.5 },
  ],
  topics: [
    topic('mobile', 'MapPinned', [6720542, 7018493], 'emergency', 'Tell us where it sits'),
    topic('roadside', 'Siren', [11053643, 7019598], 'emergency', 'Tell us where you are'),
    topic('engine', 'Cog', [7564861, 7541350], 'diagnostic', 'Show us on the truck', { check: 'power' }),
    topic('air', 'Wind', [6720551, 6720539], 'service', 'Show us on the truck', { check: 'air' }),
    topic('electrical', 'BatteryWarning', [32282232, 7006667], 'service', 'Show us on the truck', { check: 'start' }),
    topic('cooling', 'Thermometer', [6720519, 6720532], 'service', 'Show us on the truck', { check: 'hot' }),
    topic('fuel', 'Fuel', [7541356, 7564858], 'service', 'Show us on the truck', { check: 'power' }),
    topic('tires', 'CircleDot', [6720539, 34261459], 'emergency', 'Show us which one', { check: 'tire' }),
    topic('trailer', 'Container', [2199293, 40115475], 'service', 'Show us on the trailer', { check: 'trailer' }),
    topic('driveline', 'Settings', [7568427, 32152042], 'service', 'Show us on the truck', { check: 'gear' }),
    topic('semi', 'Truck', [40115475, 28264496], 'emergency', 'Tell us about the truck'),
    topic('heavy', 'Wrench', [6720516, 7019378], 'service', 'Tell us about the truck'),
    topic('fleet', 'Building2', [35996049, 18468416], 'fleet', 'Tell us about your trucks'),
    topic('rv', 'Caravan', [33799044, 13601011], 'emergency', 'Tell us where you are'),
  ],
  gallery: { title: 'Trucks we get rolling', items: [
    { image: 28264496, title: 'Rolling again', tag: 'Road' },
    { image: 7019604, title: 'Lights on, back to work', tag: 'Repair' },
    { image: 40115475, title: 'Truck and trailer', tag: 'Road' },
    { image: 6720519, title: 'Front end open', tag: 'Repair' },
    { image: 7018493, title: 'Under the truck', tag: 'Repair' },
    { image: 6720551, title: 'Down at the wheel', tag: 'Repair' },
    { image: 7564861, title: 'Diesel, opened up', tag: 'Repair' },
    { image: 35996049, title: 'Ready for the next load', tag: 'Road' },
    { image: 32282232, title: 'Battery and cables', tag: 'Repair' },
    { image: 2199293, title: 'Over the hill', tag: 'Road' },
  ] },
  modules: ['truck-check', 'fleet', 'gallery'], defaultHeroCta: 'Show us what broke',
  words: {
    services: { kicker: 'What we fix', title: ['We fix it', 'where it sits'], cta: 'Ask for this' },
    quote: { title: 'Get your truck moving', subtitle: 'Where it sits, what it is and what it’s doing.', notes: 'Codes, warning lights, what you’re hauling, gate or dock number' },
    how: { title: ['From parked', 'to rolling'], intro: 'The more we know before we leave, the better we load the truck.', image: 6720542, steps: [['Show us on the truck', 'Pick the truck or trailer and what it’s doing.'], ['Send where it sits', 'One tap on your phone, or a highway and exit, a yard or a dock.'], ['We call you', 'We go over it with you before we head out.']] },
  },
  problems: [{ topic: 'air', says: 'The air won’t build up.' }, { topic: 'electrical', says: 'It just clicks.' }, { topic: 'engine', says: 'It’s down on power with a load.' }, { topic: 'cooling', says: 'It’s dumping coolant.' }],
  facts: ['We come to the truck', 'Semis, trailers and box trucks', 'Send your location in one tap', 'On the shoulder? Call first'],
})
const truckRoad: TradePreset = {
  ...truckRoadBase,
  profile: {
    ...truckRoadBase.profile,
    emergency: { callCta: 'Call for road service', requestCta: 'Send my location', requestOption: 'emergency', secondaryOption: 'service', secondaryCta: 'Not broken down? Plan a repair' },
    dispatch: undefined,
    quote: {
      ...truckRoadBase.profile.quote,
      fields: truckRoadBase.profile.quote.fields.map((field) => (
        field.key === 'vehicle' ? { ...field, options: [...TRUCK_VEHICLES.map((item) => item.label), 'RV / motorhome'] }
          : field.key === 'problem' ? { ...field, options: TRUCK_PROBLEMS }
            : field)),
    },
    truckCheck: {
      kicker: 'What’s it doing?', title: ['Show us', 'where it hurts'],
      intro: 'Pick the truck and what it’s doing. Add where it sits, and we know what to bring before we leave.',
      ask: 'What is the truck doing?', location: 'Where is it?',
      vehicles: TRUCK_VEHICLES,
      systems: [
        { id: 'battery', label: 'Batteries and starting', text: 'Batteries, cables, starter and charging. Tell us if it clicks, cranks slow or does nothing at all.', option: 'emergency' },
        { id: 'brakes', label: 'Air and brakes', text: 'Low air sets the spring brakes, and then it won’t roll. Don’t force it. Tell us where you hear it hissing.', option: 'emergency' },
        { id: 'diesel', label: 'Engine and power', text: 'Fuel, coolant, power and getting it into gear. Any code, smoke or light on the dash helps us bring the right parts.', option: 'emergency' },
        { id: 'tires', label: 'Tires', text: 'Steer, drive or trailer, inside or outside. Read us the size off the sidewall if you can get to it safely.', option: 'emergency', needs: ['tires'] },
        { id: 'trailer', label: 'Trailer', text: 'Lights, landing gear, doors and air lines. Tell us what kind of trailer it is and if it’s loaded.', option: 'emergency', needs: ['trailer'] },
      ],
      symptoms: [
        { id: 'start', label: 'Won’t start', systems: ['battery', 'diesel'], option: 'emergency' },
        { id: 'air', label: 'Low air or brakes locked', systems: ['brakes', 'trailer'], option: 'emergency' },
        { id: 'power', label: 'Losing power', systems: ['diesel'], option: 'emergency' },
        { id: 'hot', label: 'Overheating or losing coolant', systems: ['diesel'], option: 'emergency' },
        { id: 'tire', label: 'Flat or blown tire', systems: ['tires'], option: 'emergency', needs: ['tires'] },
        { id: 'gear', label: 'Won’t go into gear', systems: ['diesel'], option: 'emergency', needs: ['driveline'] },
        { id: 'lights', label: 'Lights or electrical', systems: ['battery', 'trailer'], option: 'emergency' },
        { id: 'trailer', label: 'Trailer problem', systems: ['trailer', 'brakes'], option: 'emergency', needs: ['trailer'] },
      ],
      note: 'On the shoulder? Hazards on, get clear of traffic, then call us.',
      cta: 'Send this and my location',
    },
  },
}
const performance = reuse(performanceProfile, {
  label: 'Performance and custom builds', tool: 'Build planner with vehicle, goal and focus.', category: 'Auto tune up service', search: 'performance shop', areaService: 'Performance work',
  gallery: { title: 'Power, sound and paint', items: performanceProfile.gallery!.items },
  modules: ['build', 'gallery'], defaultHeroCta: 'Plan my build',
  words: { services: { kicker: 'What we build', title: ['Power, sound', 'and stance'], cta: 'Start with this' }, quote: { title: 'Plan your build', subtitle: 'Tell us about the car and what you want out of it.', ask: 'Where do we start?', notes: 'What’s already done to it, and what you want next' }, how: { title: ['From your list', 'to the first pull'], intro: 'Good builds start with a straight talk about the car, the goal and the money.', image: 17575475, steps: [['Tell us about the car', 'What it is, what’s done to it and what you want.'], ['We plan it with you', 'Parts, order of work and what it costs.'], ['Come get it', 'We build it and go over it with you before you drive off.']] } },
  problems: [{ topic: 'tuning', says: 'I want more power.' }, { topic: 'exhaust', says: 'I want it to sound right.' }, { topic: 'suspension', says: 'I want it lower.' }, { topic: 'brakes', says: 'It’s fast, but it won’t stop.' }],
  facts: ['Street and track', 'Bring us your parts list', 'Photos of the car welcome', 'Call or send a request'],
})
const restoration = reuse(restorationProfile, {
  label: 'Classic car restoration', tool: 'Project planner with vehicle, goal and focus.', category: 'Car restoration service', search: 'classic car restoration', areaService: 'Classic car restoration',
  modules: ['build', 'gallery'], defaultHeroCta: 'Plan my project',
  words: { services: { kicker: 'What we do', title: ['Metal, motor', 'and the details'], cta: 'Tell us about yours' }, quote: { title: 'Tell us about the car', subtitle: 'Finished, half done or still in the barn. All fine.', notes: 'What’s there, what’s missing and what you want it to be' }, how: { title: ['From the barn', 'to the road'], intro: 'It starts with photos. Rust and all.', image: 28942186, steps: [['Send photos', 'The good sides and the bad ones, and what you know about it.'], ['We go over it', 'What it needs, what comes first and what it could cost.'], ['We work through it', 'One stage at a time, so you always know where it stands.']] } },
  problems: [{ topic: 'restoration', says: 'It’s been in the barn for years.' }, { topic: 'swap', says: 'I want a modern engine in it.' }, { topic: 'fabrication', says: 'I can’t find the metal for it.' }, { topic: 'build', says: 'I started it and got stuck.' }],
  facts: ['Full projects or one job', 'Send photos of the car', 'Tell us what you have so far', 'Call or send a request'],
})
const upholsteryBase = reuse(restorationProfile, {
  label: 'Automotive upholstery and interior restoration',
  tool: 'Interior planner. The visitor picks the vehicle, the work and where it should focus, then sends the brief.',
  category: 'Auto upholstery shop',
  search: 'auto upholstery',
  areaService: 'Auto upholstery and interior restoration',
  modules: ['build', 'gallery'],
  defaultHeroCta: 'Plan the interior',
  heroes: [
    { id: 32725848, label: 'Classic cabin with cognac diamond-stitched seats', fx: 0.48, fy: 0.55 },
    { id: 37055105, label: 'Close leather seat with contrast stitching', fx: 0.55, fy: 0.48 },
    { id: 29352561, label: 'Rear seats and the headliner above them', fx: 0.5, fy: 0.45 },
    { id: 11790230, label: 'Cabin seen through the open doors', fx: 0.52, fy: 0.5 },
    { id: 8723330, label: 'Red leather door panel and speaker', fx: 0.42, fy: 0.5 },
  ],
  topics: [
    topic('seats', 'Car', [37055105, 32725848], 'seats', 'Tell us about the seat'),
    topic('leather', 'Sparkles', [32725848, 37055105], 'leather', 'Tell us about the material'),
    topic('custom', 'Sparkles', [32725848, 11790230], 'custom', 'Tell us the idea'),
    topic('headliner', 'Layers', [29352561, 11790230], 'headliner', 'Tell us about the headliner'),
    topic('foam', 'Car', [37055105, 29352561], 'foam', 'Tell us about the seat'),
    topic('doors', 'Car', [8723330, 10358217], 'doors', 'Tell us about the door'),
    topic('console', 'Car', [28957935, 12190255], 'console', 'Tell us about the console'),
    topic('trim', 'Car', [12190255, 11790230], 'trim', 'Tell us about the trim'),
  ],
  gallery: {
    title: 'Seats, panels and stitching',
    items: [
      { image: 32725848, title: 'Cognac seats, diamond stitch', tag: 'Seats' },
      { image: 37055105, title: 'Leather and contrast stitch', tag: 'Seats' },
      { image: 29352561, title: 'Rear seats and headliner', tag: 'Headliner' },
      { image: 11790230, title: 'The cabin, doors open', tag: 'Interior' },
      { image: 8723330, title: 'Door panel in red leather', tag: 'Doors' },
      { image: 28957935, title: 'Center console', tag: 'Console' },
      { image: 12190255, title: 'Dash, console and seat', tag: 'Trim' },
      { image: 10358217, title: 'Door leather and handle', tag: 'Doors' },
    ],
  },
  words: {
    services: { kicker: 'What we do', title: ['Seats, panels', 'and stitching'], cta: 'Ask about this' },
    quote: { title: 'Tell us about the interior', subtitle: 'Year, make, model, and what you want done.', ask: 'What does it need?', notes: 'What is worn, torn or missing, and what you want it to look like' },
    how: { title: ['From the photos', 'to the seat'], intro: 'A photo of the tear, the sag or the color is enough to start.', image: 37055105, steps: [['Send the vehicle', 'Year, make, model, and photos of the seats, headliner or panels.'], ['We look it over', 'What can be repaired, what needs new material, and what it takes.'], ['Bring it in', 'We match the material and go over the stitching with you.']] },
  },
  problems: [
    { topic: 'seats', says: 'The seat is torn where I sit.' },
    { topic: 'headliner', says: 'The headliner is hanging down.' },
    { topic: 'foam', says: 'The foam is flat on one side.' },
    { topic: 'custom', says: 'I want the inside done differently.' },
  ],
  facts: ['Seats, headliners and panels', 'Leather and fabric', 'Photos of the interior help', 'Call or send a request'],
})
const upholstery: TradePreset = {
  ...upholsteryBase,
  profile: {
    ...upholsteryBase.profile,
    logoIcon: 'Car',
    images: { about: 11790230, process: 29352561 },
    quote: {
      ...upholsteryBase.profile.quote,
      options: [
        { key: 'seats', label: 'Seat repair', icon: 'Car' },
        { key: 'leather', label: 'Leather or fabric', icon: 'Sparkles' },
        { key: 'custom', label: 'Custom interior', icon: 'Sparkles' },
        { key: 'headliner', label: 'Headliner', icon: 'Layers' },
        { key: 'foam', label: 'Seat foam', icon: 'Car' },
        { key: 'doors', label: 'Door panels', icon: 'Car' },
        { key: 'console', label: 'Center console', icon: 'Car' },
        { key: 'trim', label: 'Interior trim', icon: 'Car' },
        { key: 'unsure', label: 'Something else', icon: 'HelpCircle' },
      ],
      fields: [
        { key: 'vehicle', label: 'What are you bringing in?', type: 'chips', options: ['Classic car', 'Pickup or truck', 'Daily driver', 'SUV'] },
        { key: 'year', label: 'Year', type: 'year', half: true },
        { key: 'make', label: 'Make', type: 'make', half: true },
        { key: 'model', label: 'Model', type: 'text', placeholder: 'Model' },
        { key: 'notes', label: 'What do you want done?', type: 'textarea', placeholder: 'What is worn, torn or missing, and what you want it to look like' },
      ],
      photo: true,
      photoLabel: 'Add photos of the interior (optional)',
      submit: 'Send the request',
      summaryNoun: 'interior',
    },
    build: {
      kicker: 'The interior',
      title: ['Pick the vehicle.', 'Then the work.'],
      intro: 'Tell us what you drive and what the inside needs. The request fills itself in.',
      vehicles: [
        { label: 'Classic car', icon: 'Car', image: 32725848, tip: 'Year, make and model are enough to start. A photo of the seat, the headliner or the door panel shows the material.' },
        { label: 'Pickup or truck', icon: 'Truck', image: 11790230, tip: 'Bench seats, consoles and door panels on trucks wear in the same places. Photos of the tear or the sag help.' },
        { label: 'Daily driver', icon: 'Car', image: 37055105, tip: 'A split seam, cracked leather or a cushion that went flat. Send the year and a photo of the spot.' },
        { label: 'SUV', icon: 'Car', image: 29352561, tip: 'Rear seats and headliners on SUVs often go first. Tell us which row and what you want done.' },
      ],
      goals: [
        { label: 'Repair a seat', text: 'A tear, a split seam or worn leather.', option: 'seats' },
        { label: 'Leather or fabric', text: 'Match the material and bring the surface back.', option: 'leather' },
        { label: 'New headliner', text: 'Sagging, stained or coming loose.', option: 'headliner' },
        { label: 'Seat foam', text: 'A cushion that is flat or broken down.', option: 'foam' },
        { label: 'Door panels or console', text: 'Panels, armrests and the console.', option: 'doors' },
        { label: 'Custom interior', text: 'A different color, stitch or material.', option: 'custom' },
      ],
      focuses: [
        { label: 'Seats', icon: 'Car' },
        { label: 'Foam', icon: 'Car' },
        { label: 'Headliner', icon: 'Layers' },
        { label: 'Door panels', icon: 'Car' },
        { label: 'Console', icon: 'Car' },
        { label: 'Trim', icon: 'Sparkles' },
      ],
      cta: 'Send this interior',
    },
    copy: {
      ...upholsteryBase.profile.copy,
      aboutFallback: (name, location) => `${name} repairs and rebuilds automotive interiors in ${location}.`,
    },
    ai: {
      ...upholsteryBase.profile.ai,
      subject: 'an automotive upholstery and interior restoration shop',
      categories: ['Auto upholstery shop'],
      offer: 'Tell us about the interior and get a quote',
    },
  },
}
const wheels = reuse(customWheelsProfile, {
  label: 'Custom wheels, lift kits and accessories', tool: 'Stance builder. The visitor lifts, levels or lowers a real truck or car, rolls on new wheels and picks the paint.', category: 'Wheel store', search: 'custom wheels', areaService: 'Wheels and lift kits',
  modules: ['stance', 'gallery'], defaultHeroCta: 'Build my stance',
  words: { services: { kicker: 'What we do', title: ['Wheels, tires', 'and height'], cta: 'Ask about this' }, quote: { title: 'Get a price on your setup', subtitle: 'Tell us what you drive and how you want it to sit.', notes: 'Wheel brand, tire size, how much lift, or a photo of one you like' }, how: { title: ['From stock', 'to your stance'], intro: 'See it on the screen first, then on the truck.', image: 4833561, steps: [['Build it on the page', 'Pick the height, the wheels and the paint.'], ['We check the fit', 'What clears, what rubs and what it costs.'], ['Bring it in', 'We put it on and you drive it home.']] } },
  problems: [{ topic: 'lift', says: 'I want it higher.' }, { topic: 'wheels', says: 'I want new wheels.' }, { topic: 'lower', says: 'I want it lower.' }, { topic: 'tires', says: 'I need tires that fit.' }],
  facts: ['Wheels, tires and lift kits', 'See the stance first', 'Send a photo of your truck', 'Call or send a request'],
})
const dealer = reuse(autoDealerProfile, {
  label: 'Used cars and truck sales', tool: 'Browsable inventory with photos and details.', category: 'Used car dealer', search: 'used cars', areaService: 'Used cars and trucks',
  modules: ['inventory', 'gallery'], defaultHeroCta: 'See what’s on the lot',
  words: { services: { kicker: 'What we do', title: ['Cars and trucks', 'you can look at today'], cta: 'Ask about this' }, quote: { title: 'Ask us about a vehicle', subtitle: 'Tell us what you’re looking for.', notes: 'What you need it for, your budget, anything you’re trading in' }, how: { title: ['From the photos', 'to the keys'], intro: 'Look at it here first, then come sit in it.', image: 7019372, steps: [['Pick one', 'Open the photos and tell us which one you like.'], ['We call you back', 'You hear if it’s still here and when you can see it.'], ['Come drive it', 'Take your time with it. Then we do the paperwork.']] } },
  problems: [{ topic: 'used', says: 'I need a car I can afford.' }, { topic: 'truck', says: 'I need a work truck.' }, { topic: 'repair', says: 'Mine needs work first.' }, { topic: 'used', says: 'My kid just got a license.' }],
  facts: ['Cars and trucks', 'Ask about any vehicle', 'Come take a look', 'Call or send a request'],
})
const powersports = reuse(twoLMotorsportsProfile, {
  label: 'ATV, UTV and motorcycle repair', tool: 'See-through ATV and side-by-side. The visitor picks what it is doing and the likely system lights up.', category: 'ATV repair shop', search: 'ATV repair', areaService: 'ATV and UTV repair',
  modules: ['atv-check', 'gallery'], defaultHeroCta: 'Check my machine',
  words: { services: { kicker: 'What we fix', title: ['Back on', 'the trail'], cta: 'Ask about this' }, quote: { title: 'Tell us about your machine', subtitle: 'What is it, and what is it doing?', notes: 'What it does, when it started and how you ride it' }, how: { title: ['From the garage', 'to the trail'], intro: 'Load it up once, not three times.', image: 4706695, steps: [['Tell us what it does', 'Pick the machine and the problem, or send a video.'], ['We call you back', 'You hear what it could be and when to bring it.'], ['Bring it on the trailer', 'We go through it and call you before we order parts.']] } },
  problems: [{ topic: 'diagnose', says: 'It sat all winter.' }, { topic: 'electrical', says: 'It won’t start.' }, { topic: 'drivetrain', says: 'It won’t pull.' }, { topic: 'maintenance', says: 'I’m getting ready to ride.' }],
  facts: ['ATVs, UTVs and dirt bikes', 'Send a video of the noise', 'Tell us how you ride', 'Call or send a request'],
})
const farm = reuse(agEquipmentProfile, {
  label: 'Farm and heavy equipment repair', tool: 'See-through tractor, combine and excavator. The visitor picks what it is doing and the likely system lights up.', category: 'Tractor repair shop', search: 'tractor repair', areaService: 'Farm equipment repair',
  modules: ['field-check', 'gallery'], defaultHeroCta: 'Check my machine',
  words: { services: { kicker: 'What we fix', title: ['Tractors, combines', 'and iron'], cta: 'Ask about this' }, quote: { title: 'Tell us about the machine', subtitle: 'Make, model and what it’s doing.', notes: 'Hours, codes, leaks, or what it did right before it quit' }, how: { title: ['From the field', 'to running again'], intro: 'You don’t have time for a second trip, so we ask first.', image: 7541344, steps: [['Tell us what quit', 'Pick the machine and what it’s doing.'], ['We call you', 'You hear what we think and what parts it may need.'], ['We get to work', 'And you hear from us when it’s ready to go.']] } },
  problems: [{ topic: 'breakdown', says: 'It quit in the field.' }, { topic: 'hydraulic', says: 'The hydraulics are weak.' }, { topic: 'diesel', says: 'It’s smoking and slow.' }, { topic: 'maintenance', says: 'Planting starts soon.' }],
  facts: ['Tractors and implements', 'Tell us the make and hours', 'Photos and videos welcome', 'Call or send a request'],
})
const machineShop = reuse(machineShopProfile, {
  label: 'Automotive machine shop', tool: 'A real engine. The visitor picks what it is doing and the likely part lights up.', category: 'Machine shop', search: 'engine machine shop', areaService: 'Engine machine work',
  modules: ['engine-check', 'gallery'], defaultHeroCta: 'Check my engine',
  words: { services: { kicker: 'What we do', title: ['Heads, blocks', 'and rebuilds'], cta: 'Ask about this' }, quote: { title: 'Tell us about the engine', subtitle: 'What’s it out of, and what do you need done?', ask: 'What does it need?', notes: 'Casting numbers, sizes, what you measured or what it was doing' }, how: { title: ['From your bench', 'to ours'], intro: 'Bring the part, or the whole engine.', image: 33559376, steps: [['Tell us what it is', 'The engine, the part and what you want done.'], ['We measure it', 'You hear what it needs before we cut anything.'], ['Pick it up ready', 'Clean, checked and ready to go back together.']] } },
  problems: [{ topic: 'machine', says: 'My head needs work.' }, { topic: 'rebuild', says: 'I want it rebuilt.' }, { topic: 'engine', says: 'It’s burning oil.' }, { topic: 'diagnose', says: 'I don’t know what it needs.' }],
  facts: ['Heads, blocks and cranks', 'Tell us the engine', 'Photos of the part welcome', 'Call or send a request'],
})

const smallEngineBase = reuse(machineShopProfile, {
  label: 'Small engine and outdoor power equipment', tool: 'A small engine. The visitor picks what the machine is doing and the likely system lights up.', category: 'Small engine repair shop', search: 'small engine repair', areaService: 'Small engine repair',
  modules: ['engine-check', 'gallery'], defaultHeroCta: 'Check the engine',
  heroes: [
    { id: 32208764, label: 'Push mower on the shop floor, person working the engine', fx: 0.62, fy: 0.72 },
    { id: 5163431, label: 'Push mower engine being worked on in the grass', fx: 0.72, fy: 0.55 },
    { id: 4162009, label: 'Red push mower close on the deck and engine cover', fx: 0.5, fy: 0.55 },
    { id: 9229815, label: 'Riding mower parked under trees', fx: 0.5, fy: 0.58 },
    { id: 40645014, label: 'Hands working a chainsaw on a bench', fx: 0.42, fy: 0.55 },
    { id: 18816918, label: 'Portable generator being checked outdoors', fx: 0.55, fy: 0.55 },
  ],
  topics: [
    topic('mower', 'Wrench', [4162009, 32208764, 5163431], 'mower', 'Tell us about the mower'),
    topic('rider', 'Wrench', [9229815, 13326340], 'rider', 'Tell us about the rider'),
    topic('handheld', 'Wrench', [6014520, 19828695, 40645014], 'handheld', 'Tell us about it'),
    topic('generator', 'Zap', [40736532, 18816918], 'generator', 'Tell us about the generator'),
    topic('washer', 'Droplets', [5652626, 20296972], 'washer', 'Tell us about the washer'),
    topic('diagnose', 'Search', [30199751, 40645014], 'diagnose', 'Tell us what it does'),
    topic('fuel', 'Droplet', [40645014, 32208764], 'diagnose', 'Tell us what it does'),
    topic('starting', 'Zap', [32208764, 5163431], 'diagnose', 'Tell us what it does'),
    topic('maintenance', 'ClipboardCheck', [5163431, 9395032], 'mower', 'Tell us about the service'),
  ],
  gallery: {
    title: 'Mowers, saws and small engines',
    items: [
      { image: 4162009, title: 'Push mower, deck and engine', tag: 'Mowers' },
      { image: 9229815, title: 'Riding mower', tag: 'Mowers' },
      { image: 13326340, title: 'Garden tractor', tag: 'Mowers' },
      { image: 6014520, title: 'String trimmer', tag: 'Handheld' },
      { image: 19828695, title: 'Leaf blower', tag: 'Handheld' },
      { image: 40645014, title: 'Chainsaw on the bench', tag: 'Handheld' },
      { image: 30199751, title: 'Chainsaw opened up', tag: 'Handheld' },
      { image: 40736532, title: 'Portable generator', tag: 'Power' },
      { image: 18816918, title: 'Generator being checked', tag: 'Power' },
      { image: 5652626, title: 'Pressure washer at a house', tag: 'Power' },
      { image: 9395032, title: 'Saws on the shop shelf', tag: 'Shop' },
      { image: 5163431, title: 'Mower engine in the yard', tag: 'Mowers' },
    ],
  },
  words: {
    services: { kicker: 'What we fix', title: ['Mowers, saws', 'and small engines'], cta: 'Ask about this' },
    quote: { title: 'Equipment repair request', subtitle: 'The machine, the model and what it is doing.', ask: 'What needs work?', notes: 'What it does, the fuel, and whether it sat over the winter' },
    how: { title: ['From the shed', 'to running again'], intro: 'Bring the machine in. We look at it before any parts get ordered.', image: 40645014, steps: [['Tell us what it is', 'The kind of machine, the brand and the model if you know it.'], ['Tell us what it does', 'Won’t start, dies, leaks, or will not cut.'], ['Bring it in', 'We check it and call you before the work goes further.']] },
  },
  problems: [
    { topic: 'starting', says: 'The mower won’t start.' },
    { topic: 'fuel', says: 'It dies after a few minutes.' },
    { topic: 'mower', says: 'It runs but will not cut.' },
    { topic: 'generator', says: 'The generator quit.' },
  ],
  facts: ['Mowers and outdoor equipment', 'Bring the machine in', 'Tell us the brand and model', 'Call or send a request'],
})

const autoElectricBase = reuse(machineShopProfile, {
  label: 'Starter, alternator and automotive electrical rebuilding',
  tool: 'An open engine bay and the starter. The visitor picks what the starting or charging is doing, and the battery, cables, starter or alternator light up.',
  category: 'Auto electrical service',
  search: 'alternator repair',
  areaService: 'Alternator and starter repair',
  modules: ['engine-check', 'gallery'],
  defaultHeroCta: 'Check the starting',
  heroes: [
    { id: 190574, label: 'Alternator and belt on the front of an engine, black and white', fx: 0.62, fy: 0.58 },
    { id: 191738, label: 'Alternator and pulleys on the front of an engine, workshop behind', fx: 0.78, fy: 0.42 },
    { id: 13177819, label: 'Open engine bay with the alternator in the middle', fx: 0.48, fy: 0.55 },
    { id: 32282233, label: 'Battery with jumper leads clipped on', fx: 0.62, fy: 0.55 },
    { id: 13065689, label: 'Gloved hand testing a battery in the engine bay', fx: 0.7, fy: 0.62 },
    { id: 6473244, label: 'Jumper clamps on a battery under the hood', fx: 0.55, fy: 0.55 },
    { id: 3807277, label: 'Mechanic leaning into an engine bay with a work light', fx: 0.55, fy: 0.45 },
    { id: 5532985, label: 'Motor opened on a wooden bench, brushes and end cover beside it', fx: 0.55, fy: 0.5 },
  ],
  topics: [
    topic('starter', 'Zap', [5532985, 190574], 'starter', 'Tell us about the starter', { check: 'click' }),
    topic('alternator', 'Zap', [190574, 191738, 13177819], 'alternator', 'Tell us about the alternator', { check: 'light' }),
    topic('generator', 'Zap', [16048266, 5532985], 'generator', 'Tell us about the generator'),
    topic('charging', 'BatteryWarning', [32282233, 6473244], 'charging', 'Tell us what it does', { check: 'jump' }),
    topic('diagnose', 'Search', [8478264, 13065689], 'diagnose', 'Tell us what it does', { check: 'jump' }),
    topic('rebuild', 'RefreshCw', [5532985, 16048266], 'rebuild', 'Ask about a rebuild'),
    topic('repair', 'Wrench', [3807277, 13177819], 'repair', 'Tell us what it does'),
  ],
  gallery: {
    title: 'Starters, alternators and charging',
    items: [
      { image: 190574, title: 'Alternator and drive belt', tag: 'Charging' },
      { image: 191738, title: 'Alternator on the front of the engine', tag: 'Charging' },
      { image: 13177819, title: 'Alternator in the engine bay', tag: 'Charging' },
      { image: 32282233, title: 'Battery and jumper leads', tag: 'Starting' },
      { image: 6473244, title: 'Clamps on the battery', tag: 'Starting' },
      { image: 13065689, title: 'Battery check in the engine bay', tag: 'Testing' },
      { image: 8478264, title: 'Hands on a wiring connector', tag: 'Testing' },
      { image: 5532985, title: 'Motor opened on the bench', tag: 'Rebuild' },
      { image: 16048266, title: 'Windings on the workshop bench', tag: 'Rebuild' },
      { image: 3807277, title: 'Looking into the engine bay', tag: 'Starting' },
      { image: 5572275, title: 'Jump leads on the battery', tag: 'Starting' },
    ],
  },
  words: {
    services: { kicker: 'What we work on', title: ['Starters, alternators', 'and charging'], cta: 'Ask about this' },
    quote: { title: 'Starting and charging request', subtitle: 'Year, make, model and what it does when you turn the key.', ask: 'What does it need?', notes: 'Clicks, a slow crank, a battery light, or a part you want looked at' },
    how: { title: ['From the click', 'to the part'], intro: 'Tell us what it did. We check the starter and the charging before a part comes off.', image: 5532985, steps: [['Tell us what it does', 'Clicks, slow crank, battery light, or it dies after a jump.'], ['We check the circuit', 'Battery, cables, starter and alternator, in that order.'], ['You hear what it needs', 'Repair, rebuild, or a part that is done.']] },
  },
  problems: [
    { topic: 'starter', says: 'It just clicks.' },
    { topic: 'alternator', says: 'The battery light stays on.' },
    { topic: 'charging', says: 'It will not hold a charge.' },
    { topic: 'diagnose', says: 'It died right after a jump.' },
  ],
  facts: ['Starters and alternators', 'Bring the vehicle or the part', 'Tell us what it did', 'Call or send a request'],
})

const autoElectric: TradePreset = {
  ...autoElectricBase,
  profile: {
    ...autoElectricBase.profile,
    logoIcon: 'Zap',
    leadModules: ['engine-check'],
    images: { about: 13065689, process: 5532985 },
    quote: {
      ...autoElectricBase.profile.quote,
      options: [
        { key: 'starter', label: 'Starter', icon: 'Zap' },
        { key: 'alternator', label: 'Alternator', icon: 'Zap' },
        { key: 'generator', label: 'Generator', icon: 'Zap' },
        { key: 'charging', label: 'Starting or charging', icon: 'BatteryWarning' },
        { key: 'diagnose', label: 'Electrical diagnosis', icon: 'Search' },
        { key: 'rebuild', label: 'Component rebuild', icon: 'RefreshCw' },
        { key: 'repair', label: 'Something else on the vehicle', icon: 'Wrench' },
        { key: 'unsure', label: 'Not sure', icon: 'HelpCircle' },
      ],
      fields: [
        { key: 'year', label: 'Year', type: 'year', half: true },
        { key: 'make', label: 'Make', type: 'make', half: true },
        { key: 'model', label: 'Model', type: 'text', placeholder: 'Model' },
        { key: 'symptom', label: 'What is it doing?', type: 'chips', options: ['It just clicks', 'Slow crank', 'Battery light is on', 'Won’t hold a charge', 'Grinds when it starts', 'Died after a jump'] },
        { key: 'urgency', label: 'Is the vehicle down?', type: 'chips', options: ['Down now', 'Running, needs attention', 'Planning ahead'] },
        { key: 'notes', label: 'What it is doing', type: 'textarea', placeholder: 'Clicks, a slow crank, a battery light, or a part you want looked at' },
      ],
      photoLabel: 'Add a photo of the vehicle or the part (optional)',
      submit: 'Send the request',
      summaryNoun: 'request',
    },
    engineCheck: {
      picture: 'charging',
      nav: 'Starting check',
      kicker: 'Starting check',
      title: ['Where does it', 'usually start?'],
      intro: 'Pick what it does when you turn the key, or while it is running. The picture lights the battery, the cables, the starter or the alternator those symptoms usually point to. It is a starting point, not a diagnosis.',
      ask: 'What is it doing?',
      cta: 'Send this with my request',
      emptyCta: 'Send a starting request',
      systems: [
        { id: 'battery', label: 'Battery', text: 'The battery has to turn the starter and hold a charge. A click, a slow crank, or a car that dies after a jump often begins here, or with the cables on the posts.', option: 'charging' },
        { id: 'cables', label: 'Cables and grounds', text: 'Power leaves the battery through the cables and comes back through the grounds. A loose or corroded connection can look like a bad starter or a bad alternator.', option: 'charging' },
        { id: 'starter', label: 'Starter', text: 'The starter turns the engine when you turn the key. A single click, a grind, or a slow crank can begin at the starter, after the battery and cables have been checked.', option: 'starter' },
        { id: 'alternator', label: 'Alternator', text: 'The alternator charges the battery while the engine runs. A battery light, or a battery that will not stay up, usually begins with the alternator or the belt that drives it.', option: 'alternator' },
      ],
      symptoms: [
        { id: 'click', label: 'It just clicks', systems: ['starter', 'battery', 'cables'] },
        { id: 'slow', label: 'Slow crank', systems: ['battery', 'cables', 'starter'] },
        { id: 'light', label: 'Battery light is on', systems: ['alternator', 'cables'] },
        { id: 'charge', label: 'Won’t hold a charge', systems: ['alternator', 'battery'] },
        { id: 'grind', label: 'Grinds when it starts', systems: ['starter'] },
        { id: 'jump', label: 'Died after a jump', systems: ['battery', 'cables', 'alternator'] },
      ],
      note: 'Common starting points only. The year, make, model and a check of the battery, cables, starter and alternator confirm the cause before any repair.',
    },
  },
}

const smallEngine: TradePreset = {
  ...smallEngineBase,
  profile: {
    ...smallEngineBase.profile,
    logoIcon: 'Wrench',
    leadModules: ['engine-check'],
    images: { about: 30199751, process: 9395032 },
    quote: {
      ...smallEngineBase.profile.quote,
      options: [
        { key: 'mower', label: 'Push mower', icon: 'Wrench' },
        { key: 'rider', label: 'Riding or zero-turn', icon: 'Wrench' },
        { key: 'handheld', label: 'Trimmer, saw or blower', icon: 'Wrench' },
        { key: 'generator', label: 'Generator', icon: 'Zap' },
        { key: 'washer', label: 'Pressure washer', icon: 'Droplets' },
        { key: 'diagnose', label: 'Not sure what it needs', icon: 'Search' },
        { key: 'unsure', label: 'Something else', icon: 'HelpCircle' },
      ],
      fields: [
        { key: 'equipment', label: 'What machine is it?', type: 'chips', options: ['Push mower', 'Riding mower', 'Zero-turn', 'String trimmer', 'Chainsaw', 'Leaf blower', 'Generator', 'Pressure washer', 'Something else'] },
        { key: 'manufacturer', label: 'Brand', type: 'text', placeholder: 'Brand on the machine', half: true },
        { key: 'model', label: 'Model', type: 'text', placeholder: 'Model, if you know it', half: true },
        { key: 'symptom', label: 'What is it doing?', type: 'chips', options: ['Won’t start or hard start', 'Runs rough or dies', 'Won’t pull or cuts weak', 'Leaks fuel or oil', 'Makes a new noise', 'Won’t crank'] },
        { key: 'notes', label: 'What it is doing', type: 'textarea', placeholder: 'What it does, the fuel, and whether it sat over the winter' },
      ],
      photoLabel: 'Add a photo of the machine or the problem (optional)',
      submit: 'Send the request',
      summaryNoun: 'equipment',
    },
    engineCheck: {
      picture: 'small-engine',
      kicker: 'Engine check',
      title: ['Where does it', 'usually start?'],
      intro: 'Pick what the machine is doing. The picture lights the systems those symptoms usually point to. It is a starting point, not a diagnosis.',
      systems: [
        { id: 'air', label: 'Air and fuel', text: 'A dirty filter or stale fuel often shows up as a hard start, a rough run, or an engine that dies.', option: 'diagnose' },
        { id: 'fuel', label: 'Carburetor', text: 'The carburetor mixes fuel and air. Surging, dying under load, or a machine that only runs on choke often starts here.', option: 'diagnose' },
        { id: 'cooling', label: 'Cooling fins', text: 'Small engines shed heat through the fins and shroud. Packed grass or a blocked shroud can make it run hot and quit.', option: 'diagnose' },
        { id: 'starting', label: 'Starting and ignition', text: 'The cord, starter, spark plug and coil. No spark, a hard pull, or a machine that will not crank usually begins here.', option: 'diagnose' },
        { id: 'lubrication', label: 'Oil', text: 'Low oil, dirty oil, or a leak. A knock or an engine that shuts itself off should be checked before it is run again.', option: 'diagnose' },
        { id: 'exhaust', label: 'Exhaust and muffler', text: 'A packed muffler or a loose exhaust can make it lose power, smoke, or run louder than it should.', option: 'diagnose' },
      ],
      symptoms: [
        { id: 'start', label: 'Won’t start or hard start', systems: ['starting', 'fuel', 'air'] },
        { id: 'rough', label: 'Runs rough or dies', systems: ['fuel', 'air', 'exhaust'] },
        { id: 'cut', label: 'Won’t pull or cuts weak', systems: ['fuel', 'air', 'exhaust'] },
        { id: 'leak', label: 'Leaks fuel or oil', systems: ['fuel', 'lubrication'] },
        { id: 'noise', label: 'Makes a new noise', systems: ['lubrication', 'exhaust', 'starting'] },
        { id: 'crank', label: 'Won’t crank', systems: ['starting', 'lubrication'] },
      ],
      note: 'Common starting points only. The brand, the model and a look at the machine confirm the cause before any repair. Engine photo: Alan Levine, cropped, CC BY 2.0.',
    },
  },
}

/* ---------- Cleaners: wipe a dirty room, then put your own cleaning together ---------- */

const CLEANING_KINDS = [
  { id: 'regular', label: 'Regular cleaning' },
  { id: 'deep', label: 'Deep cleaning' },
  { id: 'move', label: 'Moving in or out' },
  { id: 'once', label: 'Just once' },
  { id: 'turnover', label: 'Rental turnover' },
  { id: 'construction', label: 'After construction' },
  { id: 'office', label: 'Office or business' },
]
const HOME_KINDS = ['regular', 'deep', 'move', 'once', 'turnover', 'several']
const CLEANING_ICONS: Record<string, string> = { regular: 'Repeat', deep: 'Sparkles', move: 'KeyRound', once: 'Home', turnover: 'BedDouble', construction: 'HardHat', office: 'Building2' }
/** Turquoise, yellow and coral homes, for look.layout "splash". Not in the lists below: those decide which photos other pages show. */
export const SPLASH_PHOTOS: HeroPhoto[] = [
  { id: 281, label: 'Maid from the neck down, yellow gloves, bucket of foam and a spray bottle, turquoise wall', fx: 0.5, fy: 0.42 },
  { id: 282, label: 'Turquoise kitchen in the sun' },
  { id: 283, label: 'Turquoise shower, yellow towels' },
  { id: 284, label: 'White bed with coral pillows' },
  { id: 285, label: 'Dog on its back on a colorful rug' },
  { id: 286, label: 'Yellow mop on white tile by the pool' },
  { id: 287, label: 'Feather duster and a coral sofa' },
  { id: 288, label: 'Woman from behind, arms up on a coral sofa' },
]

const CLEANING_GALLERY: GalleryItem[] = [
  { image: 201, title: 'Counters, down to the last crumb', tag: 'Kitchen' },
  { image: 204, title: 'Fresh lines in the carpet', tag: 'Floors' },
  { image: 4239031, title: 'Mirrors without streaks', tag: 'Bathroom' },
  { image: 208, title: 'Halfway through an oven door', tag: 'Kitchen' },
  { image: 203, title: 'Windows, one pull at a time', tag: 'Windows' },
  { image: 207, title: 'Beds made, towels folded', tag: 'Bedrooms' },
  { image: 4239091, title: 'Shower glass', tag: 'Bathroom' },
  { image: 211, title: 'Rugs that live with a dog', tag: 'Living room' },
  { image: 209, title: 'Drywall dust, first pass', tag: 'After construction' },
  { image: 210, title: 'Desks before anyone gets in', tag: 'Office' },
  { image: 205, title: 'Empty and ready for keys', tag: 'Moving' },
  { image: 9462644, title: 'Around the faucet too', tag: 'Bathroom' },
  { image: 28576631, title: 'Tile and grout by hand', tag: 'Bathroom' },
]
const CLEANING_HEROES: HeroPhoto[] = [
  { id: 201, label: 'Yellow glove wiping a sunny kitchen counter, calm white space on the left', fx: 0.76, fy: 0.55 },
  { id: 202, label: 'Front hallway with a cleaning caddy and a vacuum, door open to the morning', fx: 0.8, fy: 0.6 },
  { id: 203, label: 'Woman from behind cleaning a big bright window', fx: 0.74, fy: 0.5 },
  { id: 211, label: 'Golden retriever on a clean rug in a sunny living room', fx: 0.7, fy: 0.55 },
  { id: 207, label: 'Hands smoothing a white bed, folded towels', fx: 0.82, fy: 0.55 },
  { id: 204, label: 'Vacuum leaving fresh lines in a bedroom carpet', fx: 0.35, fy: 0.6 },
  { id: 205, label: 'Empty apartment with a shining wood floor and moving boxes', fx: 0.62, fy: 0.55 },
  { id: 209, label: 'Clean stripe through white drywall dust on a wood floor', fx: 0.7, fy: 0.6 },
  { id: 210, label: 'Hand wiping a light desk in a bright office', fx: 0.76, fy: 0.6 },
  { id: 36729576, label: 'Woman mopping a white room with tall windows', fx: 0.35, fy: 0.28 },
]
const CLEANING_TOPICS: Topic[] = [
  topic('regular', 'Repeat', [201, 204], 'regular', 'Plan my visits', { studio: { view: 'kitchen', pick: 'regular' } }),
  topic('deep', 'Sparkles', [208, 28576631], 'deep', 'Plan a deep clean', { studio: { view: 'kitchen', pick: 'deep' } }),
  topic('move', 'KeyRound', [205, 4246119], 'move', 'Plan the move', { studio: { view: 'kitchen', pick: 'move' } }),
  topic('once', 'Home', [202, 201], 'once', 'Plan one visit', { studio: { view: 'living', pick: 'once' } }),
  topic('turnover', 'BedDouble', [207], 'turnover', 'Plan a turnover', { studio: { view: 'bathroom', pick: 'turnover' } }),
  topic('construction', 'HardHat', [209], 'construction', 'Tell us about the job', { studio: { view: 'living', pick: 'construction' } }),
  topic('office', 'Building2', [210, 206], 'office', 'Clean this office', { studio: { view: 'office', pick: 'office' } }),
  topic('kitchen', 'CookingPot', [208, 201], 'several', 'Wipe the kitchen', { studio: { view: 'kitchen', pick: 'oven' } }),
  topic('bathroom', 'Bath', [4239091, 4239031, 9462644], 'several', 'Scrub the bathroom', { studio: { view: 'bathroom', pick: 'grout' } }),
  topic('windows', 'AppWindow', [203, 4239146], 'several', 'Add the windows', { studio: { view: 'living', pick: 'windows' } }),
  topic('carpet', 'Sofa', [204, 4107278], 'several', 'Add the carpets', { studio: { view: 'living', pick: 'carpet' } }),
  topic('pets', 'PawPrint', [211], 'several', 'Add pet hair', { studio: { view: 'living', pick: 'pets' } }),
  topic('floors', 'Sparkle', [4108715, 36729576], 'several', 'Ask about floors'),
  topic('laundry', 'Shirt', [207], 'several', 'Add laundry', { studio: { pick: 'laundry' } }),
  topic('organizing', 'Boxes', [4246119, 202], 'several', 'Ask about organizing'),
  topic('other', 'HelpCircle', [202, 28576631], 'unsure', 'Ask about it'),
]

const cleaningProfile = neutral(whitesAutoShopProfile, {
  logoIcon: 'Sparkles',
  symptomExplorer: undefined,
  hero: { ...whitesAutoShopProfile.hero, directionsCta: undefined, primaryHref: '#room-studio', primaryCta: 'Build my cleaning', headline: () => 'Come home to clean.', subheadline: () => 'Wipe the kitchen on this page, tell us about your rooms, and get a price for your place.' },
  areaService: 'House cleaning',
  quote: {
    title: 'Get a cleaning price',
    subtitle: 'Tell us about your place. We’ll get back to you with a price.',
    optionsTitle: 'What kind of cleaning?',
    options: [
      ...CLEANING_KINDS.map(({ id, label }) => ({ key: id, label, icon: CLEANING_ICONS[id] })),
      { key: 'unsure', label: 'Something else', icon: 'HelpCircle' },
      { key: 'several', label: 'My cleaning', icon: 'ClipboardList', hidden: true },
    ],
    fields: [
      { key: 'concerns', label: 'Your cleaning', type: 'concerns' },
      { key: 'beds', label: 'Bedrooms', type: 'select', options: ['Studio', '1 bedroom', '2 bedrooms', '3 bedrooms', '4 bedrooms', '5 or more'], showFor: HOME_KINDS, half: true, fromTool: true },
      { key: 'baths', label: 'Bathrooms', type: 'select', options: ['1 bathroom', '2 bathrooms', '3 bathrooms', '4 or more'], showFor: HOME_KINDS, half: true, fromTool: true },
      { key: 'often', label: 'How often?', type: 'select', options: ['Every week', 'Every 2 weeks', 'Once a month', 'Not sure yet'], showFor: ['regular', 'office'], fromTool: true },
      { key: 'space', label: 'What kind of place?', type: 'select', options: ['Office', 'Store', 'Medical office', 'Church or school', 'Gym or salon', 'Something else'], showFor: ['office'] },
      { key: 'zip', label: 'Street or ZIP code', type: 'text', placeholder: 'Street or ZIP code', half: true },
      { key: 'when', label: 'When?', type: 'select', options: ['As soon as you can', 'This week', 'Next week', 'This month', 'Just checking the price'], half: true },
      { key: 'notes', label: 'Anything else', type: 'textarea', placeholder: 'Pets, a room that needs more work, how to get in' },
    ],
    photo: true,
    photoLabel: 'Add a photo of the room (optional)',
    submit: 'Get my price',
    summaryNoun: 'cleaning',
    ticket: { heading: 'Here’s what lands on your phone', title: 'New cleaning request' },
  },
  roomStudio: {
    kicker: 'Try it',
    title: ['Go ahead,', 'wipe it down'],
    intro: 'Drag across the room. Then tell us about yours and we’ll send you a price.',
    dragTitle: 'Drag to clean it',
    wipingTitle: 'Keep going',
    doneTitle: 'Tap what yours needs',
    planTitle: 'Now yours',
    listTitle: 'Your cleaning',
    emptyText: 'Pick what you need and it lands here.',
    typeHint: 'Anything else? Pets, stairs, a gate code',
    cta: 'Get my price',
    option: 'several',
    severalOption: 'several',
    rooms: ['kitchen', 'bathroom', 'living', 'office'],
    kindTitle: 'What kind?',
    kinds: CLEANING_KINDS,
    homeKinds: HOME_KINDS,
    repeatKind: 'regular',
    often: ['Every week', 'Every 2 weeks', 'Once a month'],
    sizes: ['One or two rooms', 'Small office', 'A whole floor', 'A whole building'],
    levelTitle: 'How does yours look right now?',
    levels: [
      { id: 'light', label: 'Not too bad', amount: 0.5 },
      { id: 'busy', label: 'It’s been a while', amount: 0.8 },
      { id: 'deep', label: 'Please don’t ask', amount: 1 },
    ],
    extras: [
      { id: 'oven', label: 'Inside the oven', room: 'kitchen', part: 'oven' },
      { id: 'fridge', label: 'Inside the fridge', room: 'kitchen', part: 'fridge' },
      { id: 'cabinets', label: 'Inside cabinets', room: 'kitchen', part: 'cabinets' },
      { id: 'grout', label: 'Tile and grout', room: 'bathroom', part: 'grout' },
      { id: 'glass', label: 'Cloudy shower glass', room: 'bathroom', part: 'glass' },
      { id: 'baseboards', label: 'Baseboards', room: 'living', part: 'baseboards' },
      { id: 'pets', label: 'Pet hair', room: 'living', part: 'sofa' },
      { id: 'windows', label: 'Windows', room: 'living', part: 'window', needs: 'windows' },
      { id: 'carpet', label: 'Carpets and rugs', room: 'living', part: 'carpet', needs: 'carpet' },
      { id: 'laundry', label: 'Laundry', needs: 'laundry' },
      { id: 'desks', label: 'Desks', room: 'office', part: 'desks', office: true },
      { id: 'glass-walls', label: 'Glass and doors', room: 'office', part: 'glass', office: true },
      { id: 'trash', label: 'Trash', room: 'office', part: 'trash', office: true },
      { id: 'break-room', label: 'Break room', room: 'office', part: 'break', office: true },
      { id: 'office-carpet', label: 'Vacuuming', room: 'office', part: 'carpet', office: true },
      { id: 'restrooms', label: 'Restrooms', room: 'bathroom', part: 'mirror', office: true },
    ],
  },
  quickMatch: { layout: 'cards', kicker: 'Sound familiar?', title: ['What’s going on', 'at your place?'], intro: 'Pick the one that sounds like you.', items: [] },
  modules: ['room-studio', 'gallery', 'paint'],
  leadModules: ['room-studio'],
  gallery: { nav: 'Rooms', kicker: 'The work', title: 'Room by room', intro: '', filters: [], items: CLEANING_GALLERY },
  paint: {
    kicker: 'How it works', title: ['You tell us,', 'we clean it'], intro: 'No long phone call and no guessing what’s included.', image: 202, option: 'several', cta: 'Build my cleaning',
    steps: HOW([
      ['Tell us about your place', 'Rooms, how often, and the spots that bother you most.'],
      ['We send a price', 'You get a call or a text with the price and open days.'],
      ['Come home to it', 'We clean, and you get your evening back.'],
    ]),
  },
  copy: {
    ...whitesAutoShopProfile.copy,
    servicesKicker: 'What we do', servicesTitle: ['Pick a cleaning,', 'or just one room'], whyKicker: 'About us', serviceCta: 'Plan it',
    finalTitle: 'Which room first?', aboutFallback: (name, location) => `${name} cleans homes in ${location}.`,
  },
  images: { about: 203, process: 207 },
  ai: { ...whitesAutoShopProfile.ai, subject: 'a house cleaning business', categories: ['House cleaning service'], offer: 'Tell us about your rooms and get a price for your place' },
})

const cleaning: TradePreset = {
  label: 'House cleaning (homes, moves, rentals, small offices)',
  tool: 'A dirty kitchen, bathroom, living room or office the visitor wipes clean with a finger. Then they pick rooms, how often and extras, and get a price.',
  category: 'House cleaning service',
  search: 'house cleaning',
  areaService: 'House cleaning',
  cleaning: true,
  trimForm: true,
  heroes: CLEANING_HEROES,
  topics: CLEANING_TOPICS,
  problems: [
    { topic: 'regular', says: 'My weekend goes to cleaning.' },
    { topic: 'move', says: 'I need my deposit back.' },
    { topic: 'deep', says: 'I haven’t looked behind the stove.' },
    { topic: 'once', says: 'My in-laws land on Friday.' },
  ],
  defaultHeroCta: 'Build my cleaning',
  facts: ['Pick the rooms yourself', 'Weekly, monthly or just once', 'Price before we start', 'Call or send a request'],
  profile: cleaningProfile,
}

const OFFICE_GALLERY: GalleryItem[] = [
  { image: 213, title: 'Lobby tile, one pass at a time', tag: 'Floors' },
  { image: 210, title: 'Desks before anyone gets in', tag: 'Office' },
  { image: 212, title: 'Under the desks too', tag: 'Carpet' },
  { image: 214, title: 'Restroom sinks and faucets', tag: 'Restroom' },
  { image: 206, title: 'After everyone went home', tag: 'Office' },
  { image: 203, title: 'Windows, one pull at a time', tag: 'Windows' },
  { image: 209, title: 'Drywall dust, first pass', tag: 'After construction' },
  { image: 9462644, title: 'Around the faucet too', tag: 'Restroom' },
]
/** The same services with pictures from an office, never a bedroom. */
const OFFICE_PHOTOS: Record<string, number[]> = { regular: [212, 210], deep: [214, 213], move: [205], once: [210, 212], construction: [209], office: [210, 206], kitchen: [210], bathroom: [214, 9462644], windows: [203, 4239146], carpet: [212], floors: [213, 4108715], other: [206] }
const HOME_ONLY = ['turnover', 'pets', 'laundry', 'organizing']

const officeCleaning: TradePreset = {
  ...cleaning,
  label: 'Office and commercial cleaning (janitorial)',
  tool: 'A dirty office, restroom and break room the visitor wipes clean with a finger. Then they say how big their place is, how often and what it needs.',
  category: 'Commercial cleaning service',
  search: 'office cleaning',
  areaService: 'Office cleaning',
  heroes: [
    { id: 213, label: 'Floor machine polishing a bright office lobby', fx: 0.5, fy: 0.6 },
    { id: 212, label: 'Vacuum on gray office carpet, desks behind it', fx: 0.38, fy: 0.62 },
    ...CLEANING_HEROES.filter((item) => [210, 209, 203, 205].includes(item.id)),
  ],
  topics: CLEANING_TOPICS.filter((item) => !HOME_ONLY.includes(item.key)).map((item) => ({ ...item, images: OFFICE_PHOTOS[item.key] || item.images })),
  problems: [
    { topic: 'office', says: 'The trash is full again.' },
    { topic: 'bathroom', says: 'Nobody wants to use the restroom.' },
    { topic: 'carpet', says: 'There’s coffee in the carpet.' },
    { topic: 'construction', says: 'We open Monday and it’s all dust.' },
  ],
  defaultHeroCta: 'Clean this office',
  facts: ['Offices, stores and clinics', 'Evenings or early mornings', 'You pick what gets done', 'Call or send a request'],
  profile: {
    ...cleaningProfile,
    areaService: 'Office cleaning',
    hero: { ...cleaningProfile.hero, primaryCta: 'Clean this office' },
    quote: { ...cleaningProfile.quote, fields: cleaningProfile.quote.fields.map((item) => (item.key === 'notes' ? { ...item, placeholder: 'Best hours, alarm or keys, a room that needs more work' } : item)), options: [...cleaningProfile.quote.options.filter((item) => item.key === 'office'), ...cleaningProfile.quote.options.filter((item) => item.key !== 'office')] },
    roomStudio: { ...cleaningProfile.roomStudio!, typeHint: 'Anything else? Alarm code, keys, best hours', rooms: ['office', 'bathroom', 'kitchen'], roomNames: { bathroom: 'Restroom', kitchen: 'Break room' }, kinds: [CLEANING_KINDS[6], ...CLEANING_KINDS.slice(0, 6)] },
    gallery: { ...cleaningProfile.gallery!, items: OFFICE_GALLERY },
    paint: { ...cleaningProfile.paint!, image: 206, steps: HOW([
      ['Tell us about the place', 'How big it is, how often, and what bothers people most.'],
      ['We come look', 'You get a price and days that fit your hours.'],
      ['Open to a clean office', 'Your people walk in and it’s done.'],
    ]) },
    copy: { ...cleaningProfile.copy, servicesTitle: ['Clean before', 'the doors open'], aboutFallback: (name, location) => `${name} cleans offices in ${location}.` },
    images: { about: 210, process: 206 },
    ai: { ...cleaningProfile.ai, subject: 'an office cleaning business', categories: ['Commercial cleaning service'], offer: 'Tell us about your office and get a price' },
  },
}

export const TRADES = {
  mechanic, transmission, exhaust, diesel, collision, dent, detailing, salvage,
  tires, glass, 'truck-road': truckRoad, roadside, 'tire-rescue': tireRescue, performance, restoration, upholstery, wheels, dealer, powersports, farm, 'machine-shop': machineShop, 'small-engine': smallEngine, 'auto-electric': autoElectric,
  cleaning, 'office-cleaning': officeCleaning,
  gutters: cleaningKind(cleaning, GUTTERS), 'window-cleaning': cleaningKind(cleaning, WINDOWS), 'pressure-washing': cleaningKind(cleaning, PRESSURE),
  'carpet-cleaning': cleaningKind(cleaning, CARPET), 'air-duct': cleaningKind(cleaning, DUCTS), 'hood-cleaning': cleaningKind(cleaning, HOODS),
} satisfies Record<string, TradePreset>

export type TradeKey = keyof typeof TRADES
/** Light backgrounds and friendlier letters. */
export const isBright = (preset: TradePreset) => Boolean(preset.cleaning && !preset.dark)
export const TRADE_KEYS = Object.keys(TRADES) as [TradeKey, ...TradeKey[]]
// Opt in per site. Existing diesel previews retain their own topics, quote and imagery.
const truckPreset: TradePreset = {
  ...diesel,
  topics: [
    topic('engine', 'Gauge', [7564861], 'repair', 'Show us the symptoms', { symptoms: { view: 'xray', region: 'engine' } }),
    topic('fuel', 'Fuel', [7564861], 'repair', 'Ask about fuel pumps', { symptoms: { view: 'xray', region: 'fuel', symptom: 'pump' } }),
    topic('lift', 'MoveVertical', [8985613], 'build', 'Try a 4-inch lift'),
    topic('electrical', 'Zap', [32282233], 'repair', 'Show us the issue', { symptoms: { view: 'xray', region: 'electrical' } }),
    topic('turbo', 'Wind', [7564861], 'repair', 'Describe the symptoms', { symptoms: { view: 'xray', region: 'turbo' } }),
    topic('fleet', 'Truck', [28264496], 'work', 'Discuss your equipment'),
    topic('towing', 'Truck', [28264496], 'repair', 'Power under load', { symptoms: { view: 'xray', region: 'turbo', symptom: 'load', when: 'Towing' } }),
    topic('no-start', 'BatteryWarning', [32282233], 'repair', 'Hard starts', { symptoms: { view: 'xray', region: 'engine', symptom: 'start', when: 'Starting' } }),
    topic('light', 'Lightbulb', [4116193], 'repair', 'Find your light', { symptoms: { view: 'dash' } }),
  ],
  profile: {
    ...diesel.profile,
    modules: ['symptom-explorer', 'gallery'],
    symptomExplorer: {
      ...diesel.profile.symptomExplorer!,
      title: ["What's your truck", 'doing?'],
      kicker: 'Diesel truck diagnostics',
      intro: 'Tap the truck or match a warning light. Pick as many symptoms as you need.',
      cta: 'Send my truck details', option: 'repair', severalOption: 'repair',
    },
    quote: {
      ...diesel.profile.quote,
      title: 'Truck details', subtitle: 'What do you drive, and what do you need?',
      optionsTitle: 'How can we help?',
      options: [
        { key: 'repair', label: 'Diesel repair', icon: 'Wrench' },
        { key: 'build', label: 'Build quote', icon: 'Truck' },
        { key: 'work', label: 'Work equipment', icon: 'Settings' },
        { key: 'fuel', label: 'Fuel upgrades', icon: 'Fuel' },
      ],
      fields: [
        { key: 'concerns', label: 'Symptoms & warning lights', type: 'concerns', showFor: ['repair'] },
        { key: 'concept', label: 'Your build', type: 'textarea', showFor: ['build'], placeholder: 'Lift, wheels, tires and finish' },
        ...diesel.profile.quote.fields.filter(field => ['year', 'make', 'model'].includes(field.key)),
        { key: 'mileage', label: 'Mileage', type: 'text', half: true },
        { key: 'engine', label: 'Diesel engine', type: 'text', placeholder: 'Diesel engine (e.g. 6.7L)' },
        { key: 'mods', label: 'Existing modifications', type: 'text' },
        { key: 'when', label: 'When does it happen?', type: 'multi', options: ['Towing', 'Accelerating', 'Starting', 'Idling', 'Driving normally'], showFor: ['repair'] },
        { key: 'notes', label: 'Additional details', type: 'textarea', placeholder: 'Anything else we should know?' },
      ],
      submit: 'Send my truck details', summaryNoun: 'truck',
      ticket: { heading: 'Here’s what the shop gets', title: 'Truck inquiry' },
    },
    gallery: {
      ...diesel.profile.gallery!, kicker: 'Illustrative examples', title: 'The details behind the build',
      intro: 'Concept images and stock photography. These illustrate parts and ideas, not customer projects.',
      filters: ['All', 'Chassis', 'Diesel'],
    },
  },
}

const shopPreset: TradePreset = {
  ...mechanic,
  label: 'Auto repair and parts',
  tool: 'Repair symptoms, dashboard lights and a tap-a-part vehicle on the same page.',
  category: 'Auto repair shop',
  search: 'mechanic',
  areaService: 'Auto repair and parts',
  topics: [
    ...MECHANIC_TOPICS,
    topic('parts', 'Cog', [17575475, 190574], 'parts', 'Find a part', { explore: { vehicle: 'car', view: 'hood', part: 'engine' } }),
    topic('engine-sale', 'Cog', [29149427, 17575475], 'engine-sale', 'Ask about an engine', { explore: { vehicle: 'car', view: 'hood', part: 'engine' } }),
  ],
  profile: {
    ...mechanicProfile,
    modules: ['shop-studio', 'gallery', 'paint'],
    leadModules: ['shop-studio'],
    areaService: 'Auto repair and parts',
    hero: {
      ...mechanicProfile.hero,
      primaryHref: '#shop-studio',
      primaryCta: 'Show us the problem',
      secondaryCta: 'Find a part',
      secondaryHref: '#parts-finder',
      tertiaryCta: 'Call now',
    },
    partsExplorer: {
      kicker: 'Parts explorer',
      title: ['Which part', 'do you need?'],
      intro: 'If you don’t know the name, just tap it on the car.',
      cta: 'Request a quote',
      note: 'The car is a picture for choosing parts. We confirm what we can get when we reply.',
      option: 'parts',
      severalOption: 'several',
      defaultVehicle: 'car',
    },
    symptomExplorer: {
      ...mechanicProfile.symptomExplorer!,
      title: ['What’s wrong', 'with your car?'],
      intro: 'You don’t need to know anything about mechanics. Tap the part of the car where you notice the problem.',
      cta: 'Request a quote',
    },
    quote: {
      ...mechanicProfile.quote,
      title: 'Quote request',
      subtitle: 'Tell us the car, the problem and any part you need.',
      optionsTitle: 'How can we help?',
      options: [
        { key: 'engine', label: 'Engine', icon: 'Gauge' },
        { key: 'electrical', label: 'Won’t start or electrical', icon: 'BatteryWarning' },
        { key: 'brakes', label: 'Brakes', icon: 'Disc' },
        { key: 'steering', label: 'Steering & suspension', icon: 'MoveVertical' },
        { key: 'light', label: 'Warning light', icon: 'Lightbulb' },
        { key: 'cooling', label: 'Heating & cooling', icon: 'Thermometer' },
        { key: 'parts', label: 'A replacement part', icon: 'Cog' },
        { key: 'engine-sale', label: 'Engine inquiry', icon: 'Cog' },
        { key: 'unsure', label: 'I’m not sure', icon: 'HelpCircle' },
        { key: 'several', label: 'More than one concern', icon: 'ClipboardList', hidden: true },
      ],
      fields: [
        { key: 'concerns', label: 'Your vehicle concerns', type: 'concerns' },
        { key: 'parts', label: 'Parts you need', type: 'parts' },
        { key: 'year', label: 'Year', type: 'year', half: true },
        { key: 'make', label: 'Make', type: 'make', half: true },
        { key: 'model', label: 'Model', type: 'text', placeholder: 'Model', half: true },
        { key: 'engine', label: 'Engine size (optional)', type: 'text', placeholder: 'Engine size (optional)', half: true },
        { key: 'mileage', label: 'Mileage (optional)', type: 'text', placeholder: 'Mileage (optional)' },
        { key: 'install', label: 'I need the part installed.', type: 'chips', options: ['I need the part installed.'] },
        { key: 'language', label: 'Preferred language', type: 'chips', options: ['Spanish', 'English'] },
        { key: 'notes', label: 'Additional information', type: 'textarea', placeholder: 'What happens, previous repairs, or anything else we should know' },
      ],
      submit: 'Request a quote',
      summaryNoun: 'vehicle',
      ticket: { heading: 'Here’s what the shop gets', title: 'New repair request' },
    },
    gallery: { ...mechanicProfile.gallery!, title: 'Engines, brakes and cars' },
    paint: {
      ...mechanicProfile.paint!,
      steps: HOW([
        ['Show us where', 'Tap the spot on the car, or find the light on the dashboard.'],
        ['Tell us what you drive', 'Year, make and model. A photo or a short video helps too.'],
        ['We call you back', 'You hear from us about the problem and when to bring it in.'],
      ]),
    },
    copy: {
      ...mechanicProfile.copy,
      servicesKicker: 'What we do',
      servicesTitle: ['Repair and', 'parts help'],
      whyKicker: 'Still stuck?',
    },
  },
}

export const tradePreset = (key: TradeKey, truckStudio = false, shopStudio = false): TradePreset =>
  shopStudio ? shopPreset : truckStudio ? truckPreset : TRADES[key]
export const tradeTemplateId = (key: TradeKey) => `shop-${key}-v1`

/** The older trades run a simpler tool; these families have the full-size one. */
export const FLAGSHIP_TRADES: TradeKey[] = ['mechanic', 'transmission', 'exhaust', 'diesel', 'truck-road', 'roadside', 'tire-rescue', 'collision', 'dent', 'detailing', 'salvage', 'tires', 'cleaning', 'office-cleaning', 'gutters', 'window-cleaning', 'pressure-washing', 'carpet-cleaning', 'air-duct', 'hood-cleaning']
