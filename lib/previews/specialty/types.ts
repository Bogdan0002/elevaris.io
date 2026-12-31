// A specialty profile is everything that makes one niche's site distinct, as data.
// The shared engine (components/templates/specialty/v1) renders any profile, so adding a niche
// means adding a profile file instead of a new template.

import type { PartsVehicle, PartsView } from './parts-map'
import type { SymptomTarget } from './symptom-map'

export type DamageKind = 'dent' | 'scratch' | 'crack' | 'rust' | 'hail' | 'paint' | 'collision'

/** Where a vehicle studio opens: which side, what is already picked, and which panel. */
export interface StudioTarget {
  /** The last three are the tabs of the tire studio. */
  view?: 'driver' | 'front' | 'passenger' | 'rear' | 'tires' | 'tread' | 'size' | RoomKey
  pick?: string
  part?: string
}

export interface StudioCopy {
  kicker: string
  title: [string, string]
  intro: string
  listTitle: string
  emptyText: string
  cta: string
  note?: string
  /** Placeholder of the "in your own words" field. */
  typeHint?: string
  /** Quote options used with nothing picked and with more than one kind of thing. */
  option: string
  severalOption: string
}

/** Built-in logo for a shop that has none online. */
export interface WordmarkSpec {
  shape: 'shield' | 'hex' | 'circle' | 'plate'
  letters: string
  /** Icon used in the emblem instead of the letters. */
  icon?: string
  top: string
  bottom?: string
  slant?: boolean
}

export type ToolHref = '#parts-finder' | '#symptom-explorer' | '#shop-studio' | '#detail-studio' | '#damage-studio' | '#tire-studio' | '#room-studio' | CheckHref
/** Tools that stay in one piece: the button scrolls to them and, for the see-through vehicles, picks what is wrong. */
export type CheckHref = '#truck-check' | '#atv-check' | '#field-check' | '#engine-check' | '#exhaust-check' | '#drivetrain' | '#stance' | '#build' | '#inventory' | '#damage'

export type RoomKey = 'kitchen' | 'bathroom' | 'living' | 'office'
  | 'gutter' | 'house' | 'downspout' | 'picture' | 'storefront' | 'track' | 'driveway' | 'siding' | 'deck'
  | 'carpet' | 'couch' | 'stairs' | 'duct' | 'vent' | 'dryer' | 'hood' | 'plenum' | 'fan'

/** What the visitor holds in the picture. Without one it is a sponge. */
export type WashTool = 'scoop' | 'squeegee' | 'jet' | 'steam' | 'vacuum' | 'scraper'

export type SpecialtyKey = 'general-repair' | 'auto-glass' | 'auto-body' | 'custom-wheels' | 'autosports' | 'ag-equipment' | 'auto-dealer' | 'machine-shop' | 'jr-diesel' | 'jr-tires' | 'rr-mobile-truck' | 'farside-auto' | 'parkers-garage' | 'cen-kan' | 'jims-collision' | 'east-end-muffler' | 'hawg-farm' | 'gremillion' | 'doctors-collision' | '2l-motorsports' | 'discount-auto-hub' | 'straightshooters' | 'wolfe-automotive' | 'cotton-salvage' | 'whites-auto-shop' | 'performance' | 'restoration' | 'diesel-engine' | 'transmission' | 'tire-auto' | 'tire-trailer' | 'roadside' | 'muffler' | 'shop'

export type ModuleKey =
  | 'parts-explorer'
  | 'symptom-explorer'
  | 'shop-studio'
  | 'detail-studio'
  | 'damage-studio'
  | 'tire-studio'
  | 'room-studio'
  | 'damage-selector'
  | 'drivetrain'
  | 'engine-check'
  | 'diesel-check'
  | 'engine-request'
  | 'exhaust-check'
  | 'exhaust-request'
  | 'dispatch'
  | 'fleet'
  | 'coverage'
  | 'tire-finder'
  | 'tire-size'
  | 'stance'
  | 'customize'
  | 'field-check'
  | 'atv-check'
  | 'mobile-check'
  | 'truck-check'
  | 'body-map'
  | 'inventory'
  | 'build'
  | 'reputation'
  | 'repair-vs-replace'
  | 'panel-selector'
  | 'before-after'
  | 'paint'
  | 'paths'
  | 'gallery'
  | 'parts'
  | 'industries'
  | 'mobile'
  | 'insurance'

export type StanceMode = 'stock' | 'leveled' | 'lifted' | 'lowered'
export type WheelSizeChoice = 'stock' | 'plus' | 'oversized'
export type LookChoice = 'stock' | 'kit' | 'aero'
export type AudioChoice = 'stock' | 'speakers' | 'system'
export type LightChoice = 'stock' | 'accent'
export type FieldSystem = 'engine' | 'hydraulics' | 'drivetrain' | 'electrical' | 'implements'
export type AtvSystem = 'engine' | 'electrical' | 'drivetrain' | 'suspension' | 'wheels'
export type BodyZone = 'front' | 'side' | 'rear' | 'finish'
export type MobileSystem = 'starting' | 'engine' | 'cooling' | 'brakes' | 'electrical'
export type TireSpot = 'tire-front' | 'tire-rear' | 'tire-steer' | 'tire-drive' | 'tire-trailer'
export type TruckSystem = 'tires' | 'brakes' | 'diesel' | 'battery' | 'trailer' | TireSpot

export interface ServiceSpec {
  key: string
  icon: string
  images: number[]
  match: RegExp
  blurb: string
  option: string
  /** Opens the parts explorer on this part instead of the form. */
  explore?: PartsExploreTarget
  /** Opens the symptom explorer in this place instead of the form. */
  symptoms?: SymptomTarget
  /** Opens the wash or damage studio instead of the form. */
  studio?: StudioTarget
  /** Opens the see-through vehicle on this symptom or system instead of the form. "tire-trailer@Trailer" also picks the vehicle. */
  check?: string
}

export interface QuoteOption {
  key: string
  label: string
  icon: string
  /** Only reached from an on-page tool, so the first step stays short. */
  hidden?: boolean
}

export interface FormField {
  key: string
  label: string
  /** `parts` is the list shared with the parts explorer, `concerns` the one shared with the symptom explorer. `geo` is a free-text location with an opt-in "share my location" button (browser permission prompt). */
  type: 'text' | 'select' | 'chips' | 'multi' | 'textarea' | 'year' | 'make' | 'location' | 'panels' | 'geo' | 'parts' | 'concerns'
  placeholder?: string
  options?: string[]
  showFor?: string[]
  half?: boolean
  /** Left out when the visitor already answered it in the tool on the page. */
  fromTool?: boolean
}

export interface QuickMatchItem {
  id: string
  problem: string
  detail: string
  icon: string
  option: string
  answer: string
  image: number
  /** Opens the parts explorer in this position instead of the form. */
  explore?: PartsExploreTarget
  /** Opens the symptom explorer in this place instead of the form. */
  symptoms?: SymptomTarget
  /** Opens the wash or damage studio instead of the form. */
  studio?: StudioTarget
  /** Opens the see-through vehicle on this symptom or system instead of the form. */
  check?: string
  /** Local picture used instead of the stock photo. */
  imageSrc?: string
  /** Button label for this answer; defaults to the hero's primary button. */
  cta?: string
}

export interface PartsExploreTarget {
  vehicle?: PartsVehicle
  view?: PartsView
  part?: string
  apart?: boolean
}

export interface Theme {
  bg: string
  surface: string
  surface2: string
  brand: string
  onBrand: string
  radius: string
  heading: string
  accent: string
  /** Readable highlight for labels and icons when the brand color is too dark on the page background. */
  mark?: string
  /** Optional surface treatment. Brushed adds a faint linear metal grain. */
  finish?: 'brushed'
  /** Industrial is condensed sign lettering, sport is a fast slanted condensed face, heritage a sturdy slab, fresh a friendly grotesque, soft a warm serif. */
  font?: 'industrial' | 'sport' | 'heritage' | 'fresh' | 'soft' | 'bold' | 'round' | 'classic'
  /** Set on light websites: the text color, the footer, and the highlight used on top of photos. */
  light?: { ink: string; deep: string; mark: string }
  /** A vehicle page with its own colors: the full color field and what reads on it. */
  field?: { color: string; text: string; button: string; onButton: string }
  /** The page for cleaners: two color fields with what reads on them, and how the first screen is laid out. */
  day?: { layout: 'split' | 'poster' | 'banner' | 'splash' | 'heritage'; ink: string; block: string; onBlock: string; blockButton: string; onBlockButton: string; pop: string; onPop: string; popButton: string; onPopButton: string }
}

export interface BeforeAfterPair {
  before: number
  after: number
  label: string
}

export type DrivetrainPart = 'coupling' | 'transmission' | 'transfer-case' | 'driveshaft' | 'differential' | 'axles'

export type EngineSystem = 'air' | 'fuel' | 'cooling' | 'starting' | 'lubrication' | 'exhaust' | 'battery' | 'cables' | 'starter' | 'alternator'

export type DieselSystem = 'engine' | 'turbo' | 'fuel' | 'cooling' | 'transmission' | 'drivetrain' | 'electrical'

export type ExhaustPart = 'manifold' | 'pipe' | 'converter' | 'muffler' | 'hanger' | 'tip'

export interface DrivetrainComponent {
  id: DrivetrainPart
  label: string
  text: string
  option: string
  /** The coupling is a torque converter on automatics and a clutch on manuals. */
  manual?: { label: string; text: string; option: string }
}

export interface GalleryItem {
  image: number
  title: string
  tag: string
}

export interface SpecialtyProfile {
  key: SpecialtyKey
  templateId: string
  name: string
  description: string
  features: string[]
  industry: string
  /** Placeholder logo icon when the shop has no logo; defaults to the first service's icon. */
  logoIcon?: string
  /** Light plate behind a dark logo so black artwork stays visible on a dark header and footer. */
  logoPlate?: 'light'
  /** Browser tab icon for this business. Without it the preview keeps the site's own icon. */
  favicon?: string
  /** Emblem and lettering used when the shop has no logo file. */
  wordmark?: WordmarkSpec
  /** Square shop emblem. Keeps the official mark large enough to read without a repeated wordmark. */
  logoFit?: 'emblem'
  theme: Theme
  hero: {
    image: number
    /** Local hero photograph when the stock crop needs the vehicle in frame. */
    imageSrc?: string
    /** Upright crop of the same photo for phones. */
    imageMobile?: string
    /** CSS object-position of the wide photo. */
    focus?: string
    headline: (city: string) => string
    /** Exact line breaks for the default headline. The last line is highlighted, unless words are marked *like this*. */
    lines?: string[]
    /** Playful cleaner pages: the wall in the photo is the color of the page, so it needs no frame. */
    melts?: boolean
    /** Replaces the "City, ST" label above the headline. */
    eyebrow?: string
    /** Sends the primary buttons to an on-page tool instead of the form. */
    primaryHref?: ToolHref
    subheadline: (location: string) => string
    primaryCta: string
    secondaryCta: string
    secondaryHref: string
    /** Shows a click-to-text button when the shop takes estimate texts. */
    textCta?: string
    /** Lets a darker workshop photo stay readable under the shared hero overlays. */
    photo?: 'standard' | 'open'
    /** Quote option the primary button opens; without it the form starts at "what do you need". */
    primaryOption?: string
    /** Makes the secondary button a second request type instead of a call button. */
    secondaryOption?: string
    /** A third, quieter request path under the hero buttons (e.g. everyday service next to builds). */
    tertiaryOption?: string
    tertiaryCta?: string
    /** Label for a link to the shop's own online store (config.shop.url), shown only when one is set. */
    shopCta?: string
    /** Label for a directions link under the hero buttons. */
    directionsCta?: string
  }
  areaService: string
  /** Use the street address for the embedded map instead of the Google Place ID. `area` shows the city, not a walk-in pin. */
  mapEmbed?: 'address' | 'place' | 'area'
  /** Mobile businesses can hide a listed street address and send visitors to the service-area section instead of directions. */
  visit?: {
    kicker: string
    title?: [string, string]
    nav?: string
    hideAddress?: boolean
    hideDirections?: boolean
    hideMap?: boolean
    note?: string
  }
  services: ServiceSpec[]
  generalService: Omit<ServiceSpec, 'match'>
  quote: {
    title: string
    subtitle: string
    optionsTitle: string
    options: QuoteOption[]
    fields: FormField[]
    photo: boolean
    /** Lets the photo button take short videos too. */
    video?: boolean
    photoLabel: string
    /** Upload button copy keyed by quote option, used when the form adapts to the project type. */
    photoLabels?: Record<string, string>
    submit: string
    summaryNoun: string
    /** Shows the finished request as the organized card the business receives. */
    ticket?: { title: string; heading: string }
  }
  quickMatch: {
    /** `cards` shows large photo cards that go straight to the matching place. */
    layout?: 'cards'
    kicker: string
    title: [string, string]
    intro: string
    items: QuickMatchItem[]
  }
  modules: ModuleKey[]
  /** Modules rendered above the service list. Defaults to the engine's lead set. */
  leadModules?: ModuleKey[]
  copy: {
    servicesKicker: string
    servicesTitle: [string, string]
    whyKicker?: string
    whyTitle: [string, string]
    reviewsTitle: [string, string]
    finalKicker: string
    finalTitle: string
    slogan: string
    aboutFallback: (name: string, location: string) => string
    facts: string[]
    serviceCta?: string
    /** When a Google rating is missing, keep the decorative stars. Defaults to true. */
    showUnratedStars?: boolean
  }
  images: { about: number; process: number }
  beforeAfter?: BeforeAfterPair[]
  /** Tap-a-part vehicle that builds a parts request and hands it to the form. */
  partsExplorer?: {
    kicker: string
    title: [string, string]
    intro: string
    cta: string
    note: string
    /** Quote options opened with one part and with more than one. */
    option: string
    severalOption: string
    /** Passenger car first when the shop mostly sees cars. */
    defaultVehicle?: PartsVehicle
  }
  /** See-through vehicle and working dashboard that collect what the driver noticed. Regions, symptoms and lights live in symptom-map.ts. */
  symptomExplorer?: {
    kicker: string
    title: [string, string]
    intro: string
    cta: string
    note: string
    /** Quote options opened with nothing picked and with more than one kind of concern. */
    option: string
    severalOption: string
  }
  /** A muddy vehicle the visitor washes by hand, then picks what theirs needs. */
  detailStudio?: StudioCopy & {
    dragTitle: string
    washingTitle: string
    doneTitle: string
    choiceTitle: string
    levels: Array<{ id: string; label: string; amount: number }>
    choices: Array<{ id: string; group: string; label: string; option: string }>
  }
  /** A vehicle the visitor marks with the damage they have. */
  damageStudio?: StudioCopy & {
    tapTitle: string
    startTitle: string
    startText: string
    kinds: Array<{ id: DamageKind; label: string; option: string; tip: string }>
  }
  /** Four tires to tap, a tread that wears down and the size on the sidewall. */
  tireStudio?: StudioCopy & {
    tapTitle: string
    askTitle: string
    /** `show` turns the picture to that tab, `depth` sets the tread (32nds of an inch). The id `screw` puts a screw in the tread. */
    problems: Array<{ id: string; label: string; option: string; text: string; show?: 'tread' | 'size'; depth?: number }>
    kindTitle: string
    kinds: Array<{ label: string; option: string }>
  }
  /** Dirty rooms the visitor wipes clean, then the cleaning they want: rooms, how often and extras. */
  roomStudio?: StudioCopy & {
    rooms: RoomKey[]
    /** Other names for the tabs, e.g. "Restroom" for offices. */
    roomNames?: Partial<Record<RoomKey, string>>
    dragTitle: string
    wipingTitle: string
    doneTitle: string
    planTitle: string
    kindTitle: string
    /** Each one is also an option of the form. `room` turns the picture to that tab. */
    kinds: Array<{ id: string; label: string; room?: RoomKey }>
    /** A tool of the trade in the visitor's hand. With one, `counters` and `choices` replace the questions about bedrooms and offices. */
    tool?: WashTool
    /** Heading over the extras, and the words on the button that does it for them. */
    extrasTitle?: string
    autoLabel?: string
    againLabel?: string
    /** Short word on the switch for rain. */
    rainLabel?: string
    /** Name of the tank that fills up with what comes out. */
    tankLabel?: string
    /** `kinds` limits a question to those jobs. The group is also the key of the form field it answers. */
    counters?: Array<{ group: string; one: string; many: string; max: number; icon: string; kinds?: string[] }>
    choices?: Array<{ group: string; title: string; area: string; items: string[]; kinds?: string[] }>
    /** Tabs that only show when the business listed that topic. */
    roomNeeds?: Partial<Record<RoomKey, string>>
    /** Colors to try on the clean picture. */
    colors?: { title: string; area: string; room: RoomKey; needs: string; items: Array<{ label: string; color: string }> }
    /** Kinds that ask for bedrooms and bathrooms, and the one that asks how often. */
    homeKinds: string[]
    repeatKind: string
    often: string[]
    sizes: string[]
    levelTitle: string
    levels: Array<{ id: string; label: string; amount: number }>
    /** `needs` hides an extra the business didn't list. `room` and `part` say where it is on the picture. */
    extras: Array<{ id: string; label: string; room?: RoomKey; part?: string; needs?: string; office?: boolean }>
  }
  gallery?: { nav?: string; kicker: string; title: string; intro: string; items: GalleryItem[]; filters?: string[] }
  /** Preview inventory. Live sites hide these example units until real stock is added. */
  inventory?: {
    kicker: string
    title: [string, string]
    intro: string
    filters: string[]
    note: string
    empty: string
    cta: string
    items: Array<{
      id: string
      title: string
      category: string
      year: string
      mileage: string
      price: string
      image: number
      photos: number[]
      specs: Array<{ label: string; value: string }>
      summary: string
      option: string
    }>
  }
  damage?: {
    kicker: string
    title: [string, string]
    intro: string
    parts: Array<{ id: string; label: string; option: string }>
    types: Array<{ id: string; label: string; detail: string; verdict: 'repair' | 'replace' | 'assess'; image: number }>
    partLabel: string
  }
  repairVsReplace?: {
    title: [string, string]
    intro: string
    sides: Array<{ title: string; kicker: string; image: number; points: string[]; option: string; cta: string }>
    note: string
  }
  panels?: {
    kicker: string
    title: [string, string]
    intro: string
    damageTypes: Array<{ label: string; option: string }>
    cta?: string
  }
  /** Symptom picker that lights up systems on an animated diesel engine. `systems` on each symptom are ranked most to least likely. */
  engineCheck?: {
    kicker: string
    title: [string, string]
    intro: string
    systems: Array<{ id: EngineSystem; label: string; text: string; option: string }>
    symptoms: Array<{ id: string; label: string; systems: EngineSystem[] }>
    note: string
    /** Which picture the check lights up. Left out, it stays the large engine. */
    picture?: 'engine' | 'small-engine' | 'charging'
    /** Menu label. Left out, the menu says Engine check. */
    nav?: string
    /** Line over the symptom buttons. Left out, it asks what the engine is doing. */
    ask?: string
    /** Button after a symptom is picked. */
    cta?: string
    /** Button before anything is picked. */
    emptyCta?: string
  }
  /** Diesel truck symptom picker. Highlights systems to inspect, not a diagnosis. Symptom labels must match the form chips. */
  dieselCheck?: {
    kicker: string
    title: [string, string]
    intro: string
    systems: Array<{ id: DieselSystem; label: string; text: string; option: string }>
    symptoms: Array<{ id: string; label: string; systems: DieselSystem[]; option: string }>
    note: string
    cta: string
  }
  /** Engine request ticket: equipment, problem, urgency, then model and serial. Values prefill the form fields with the same keys. */
  engineRequest?: {
    kicker: string
    title: [string, string]
    intro: string
    equipment: Array<{ label: string; icon: string; image: number }>
    problems: Array<{ label: string; icon: string; option: string }>
    cta: string
  }
  /** Symptom picker that lights up parts of an animated exhaust system. `parts` on each symptom are ranked most to least likely. */
  exhaustCheck?: {
    kicker: string
    title: [string, string]
    intro: string
    parts: Array<{ id: ExhaustPart; label: string; text: string; option: string }>
    symptoms: Array<{ id: string; label: string; parts: ExhaustPart[] }>
    note: string
  }
  /** Exhaust request ticket. Vehicle labels must match the vehicle chips on the form. */
  exhaustRequest?: {
    kicker: string
    title: [string, string]
    intro: string
    vehicles: Array<{ label: string; icon: string; image: number }>
    problems: Array<{ label: string; icon: string; option: string }>
    cta: string
  }
  drivetrain?: {
    kicker: string
    title: [string, string]
    intro: string
    components: DrivetrainComponent[]
    /** `parts` are ranked most to least likely. `manual` flips the diagram to a manual gearbox. */
    symptoms: Array<{ id: string; label: string; parts: DrivetrainPart[]; manual?: boolean }>
    note: string
  }
  paint?: { option?: string; cta?: string; kicker: string; title: [string, string]; intro: string; image: number; steps: Array<{ title: string; text: string }> }
  pathsCopy?: { kicker: string; title: [string, string]; nav?: string }
  paths?: Array<{
    key: string
    kicker: string
    title: string
    image: number
    points: string[]
    option: string
    cta: string
    /** Second button: another quote option, or the shop's online store when `shop` is set. */
    alt?: { label: string; option?: string; shop?: boolean }
  }>
  /** `examples` adds tabs (e.g. car, pickup, trailer); without it `example` is the only size shown. */
  tireSize?: { kicker: string; title: [string, string]; intro: string; example: string; option: string; examples?: Array<{ label: string; size: string }> }
  /** Builds a tire request from vehicle, condition and quantity; the values prefill the quote form fields with the same keys. */
  tireFinder?: {
    kicker: string
    title: [string, string]
    intro: string
    vehicles: Array<{ label: string; icon: string; image: number; tip: string; size: string; option: string }>
    conditions: Array<{ label: string; text: string }>
    counts: string[]
    cta: string
  }
  /**
   * Emergency businesses (roadside, towing, mobile repair): calling becomes the primary action everywhere,
   * a 24/7 badge shows when the hours say open 24 hours, and a call / send-location bar stays pinned on phones.
   */
  emergency?: {
    callCta: string
    requestCta: string
    /** Quote option for "help me now" requests. */
    requestOption: string
    /** Quote option for the non-urgent / fleet path shown as a third, quieter action. */
    secondaryOption: string
    secondaryCta: string
  }
  /** Breakdown request builder: vehicle, location, problem and urgency, prefilled into the form fields with the same keys. */
  dispatch?: {
    kicker: string
    title: [string, string]
    intro: string
    vehicles: Array<{ label: string; icon: string; image: number }>
    problems: Array<{ label: string; icon: string }>
    urgency: string[]
    safety: string[]
    option: string
    /** Ticket chrome. Defaults keep the roadside wording used by mobile repair profiles. */
    ticketTitle?: string
    openLabel?: string
    submitLabel?: string
  }
  fleet?: { kicker: string; title: [string, string]; intro: string; image: number; points: Array<{ title: string; text: string; icon: string }>; option: string; cta: string }
  coverage?: { kicker: string; title: [string, string]; intro: string; elsewhere?: string }
  /** Interactive stance / wheel visualizer that prefills vehicle, stance and wheel size into the quote form. */
  stance?: {
    kicker: string
    title: [string, string]
    intro: string
    vehicles: Array<{ label: string; icon: string; image: number }>
    stances: Array<{ id: StanceMode; label: string; text: string; option: string }>
    wheels: Array<{ id: WheelSizeChoice; label: string; text: string }>
    focuses: Array<{ label: string; icon: string }>
    cta: string
  }
  /** Symptom picker that lights systems on a tractor diagram and prefills the equipment request. */
  fieldCheck?: {
    kicker: string
    title: [string, string]
    intro: string
    machines: Array<{ label: string; icon: string; image: number }>
    seasons: Array<{ label: string; text: string }>
    systems: Array<{ id: FieldSystem; label: string; text: string; option: string }>
    symptoms: Array<{ id: string; label: string; systems: FieldSystem[]; option: string }>
    urgency: string[]
    note: string
    cta: string
  }
  /** Symptom picker that lights systems on an ATV or UTV diagram and prefills the service request. */
  atvCheck?: {
    kicker: string
    title: [string, string]
    intro: string
    machines: Array<{ label: string; icon: string; image: number }>
    systems: Array<{ id: AtvSystem; label: string; text: string; option: string }>
    symptoms: Array<{ id: string; label: string; systems: AtvSystem[]; option: string }>
    note: string
    cta: string
  }
  /** Symptom picker that lights systems on a heavy truck or trailer and prefills the roadside request. Symptom labels must match the problem chips. */
  truckCheck?: {
    kicker: string
    title: [string, string]
    intro: string
    vehicles: Array<{ label: string; icon: string; image: number; needs?: string[] }>
    /** `needs` lists service topics. Without one of them on the page, the entry stays out. */
    systems: Array<{ id: TruckSystem; label: string; text: string; option: string; needs?: string[] }>
    /** `text` is for problems no part of the picture stands for, like a lockout. With `tap`, every system lights up the same and the visitor points at the right one. */
    symptoms: Array<{ id: string; label: string; systems: TruckSystem[]; option: string; needs?: string[]; text?: string; tap?: boolean }>
    /** Asks which tire it is exactly and what size, for shops that bring the tire along. */
    tires?: boolean
    /** Name in the menu. */
    nav?: string
    /** Heading over the symptoms. */
    ask?: string
    /** Asks where the vehicle is, right in the tool. The value is the heading. */
    location?: string
    note: string
    cta: string
  }
  /** Symptom picker that lights systems on a car or pickup and prefills the mobile service request. */
  mobileCheck?: {
    kicker: string
    title: [string, string]
    intro: string
    vehicles: Array<{ label: string; icon: string; image: number }>
    systems: Array<{ id: MobileSystem; label: string; text: string; option: string }>
    symptoms: Array<{ id: string; label: string; systems: MobileSystem[]; option: string }>
    note: string
    cta: string
  }
  /** Side-view damage map that lights body zones and prefills the estimate panels. */
  bodyMap?: {
    kicker: string
    title: [string, string]
    intro: string
    zones: Array<{ id: BodyZone; label: string; text: string; panels: string[]; option: string }>
    types: Array<{ id: string; label: string; zones: BodyZone[]; option: string }>
    note: string
    cta: string
  }
  /** Interactive look-and-sound visualizer that prefills vehicle, kit, audio and lighting into the quote form. */
  customize?: {
    kicker: string
    title: [string, string]
    intro: string
    vehicles: Array<{ label: string; icon: string; image: number }>
    looks: Array<{ id: LookChoice; label: string; text: string; option: string }>
    audios: Array<{ id: AudioChoice; label: string; text: string; option: string }>
    lights: Array<{ id: LightChoice; label: string; text: string; option: string }>
    focuses: Array<{ label: string; icon: string }>
    cta: string
  }
  /** Project brief builder: vehicle, goal and focus areas, prefilled into the form fields with the same keys. */
  build?: {
    kicker: string
    title: [string, string]
    intro: string
    vehicles: Array<{ label: string; icon: string; image: number; tip: string }>
    goals: Array<{ label: string; text: string; option: string }>
    focuses: Array<{ label: string; icon: string }>
    cta: string
  }
  /** Rating band; its highlights come from config.content.whyUsReasons, falling back to copy.facts. */
  reputation?: { kicker: string; title: [string, string]; highlightsTitle: string; areasTitle: string }
  parts?: { kicker: string; title: [string, string]; intro: string; image: number; points: string[]; option: string; cta: string }
  industries?: { kicker: string; title: [string, string]; items: Array<{ label: string; icon: string; image: number; option: string }> }
  mobile?: { title: string; text: string; points: string[]; image: number }
  insurance?: { title: string; text: string; points: string[] }
  ai: {
    subject: string
    categories: string[]
    serviceRules: string
    headlineRules: string
    example: string
    offer: string
  }
  detect: {
    identity: RegExp
    context?: RegExp
    /** Identity words that mean a neighbouring template fits better. */
    exclude?: RegExp
    /** May take over businesses already classed as tire shops (only hybrids should). */
    claimsTireShops?: boolean
  }
}
