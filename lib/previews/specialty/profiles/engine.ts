import type { SpecialtyProfile } from '../types'

export const engineProfile: SpecialtyProfile = {
  key: 'diesel-engine',
  templateId: 'diesel-engine-v1',
  name: 'Diesel Engine & Industrial Powertrain — V1',
  description: 'Industrial landing for diesel engine repair, engine dealers, parts and powertrain specialists',
  features: ['Animated engine symptom check', 'Engine request ticket', 'Industries served', 'Parts & technical support', 'Coverage map', 'Area SEO pages'],
  industry: 'Diesel engines & powertrain',
  theme: {
    bg: '#09111e',
    surface: '#0f1a2b',
    surface2: '#15233a',
    brand: '#FF8A1F',
    onBrand: '#0b1220',
    radius: '0.125rem',
    heading: 'font-black uppercase tracking-tight',
    accent: '#A9B6C8',
  },
  hero: {
    image: 34640514,
    headline: () => 'Diesel engines. Repaired, rebuilt and supplied.',
    subheadline: (location) => `Diesel engine repair, diagnostics, parts and industrial powertrain support for farm, construction and commercial equipment in ${location}.`,
    primaryCta: 'Submit an engine request',
    secondaryCta: 'Parts & support',
    secondaryHref: '#parts',
  },
  areaService: 'Diesel Engine Repair & Parts',
  services: [
    { key: 'fpt', icon: 'BadgeCheck', images: [10290625, 13528014], match: /fpt|iveco|dealer/i, blurb: 'FPT industrial engines sold, serviced and supported.', option: 'powertrain' },
    { key: 'powertrain', icon: 'Factory', images: [13528014, 34640514], match: /powertrain/i, blurb: 'Industrial powertrain solutions matched to your equipment and duty cycle.', option: 'powertrain' },
    { key: 'parts', icon: 'Package', images: [4116192, 36598766], match: /part|component/i, blurb: 'Diesel engine parts and components, matched by engine model and serial number.', option: 'parts' },
    { key: 'rebuild', icon: 'RefreshCw', images: [33559376, 33559401], match: /rebuild|overhaul|replace/i, blurb: 'Engine rebuilds and replacement engines when repair no longer makes sense.', option: 'replacement' },
    { key: 'diagnostics', icon: 'Gauge', images: [7564861, 33635616], match: /diagnos|troubleshoot/i, blurb: 'Power loss, smoke, hard starts and fault codes traced to the cause.', option: 'repair' },
    { key: 'maintenance', icon: 'ClipboardCheck', images: [7541344, 33559451], match: /maint|servic/i, blurb: 'Scheduled maintenance that keeps engines running through the busy season.', option: 'maintenance' },
    { key: 'agricultural', icon: 'Tractor', images: [38519763, 34185303], match: /agri|farm|tractor|combine/i, blurb: 'Engines for tractors, combines and farm equipment.', option: 'repair' },
    { key: 'commercial', icon: 'Truck', images: [6720532], match: /commercial|fleet|truck/i, blurb: 'Diesel support for commercial equipment and fleets.', option: 'repair' },
    { key: 'heavy', icon: 'Construction', images: [3998410], match: /heavy|construction|equipment/i, blurb: 'Engine work for construction and heavy equipment.', option: 'repair' },
    { key: 'power-unit', icon: 'Zap', images: [13528014, 10290625, 36598766], match: /power unit|generator|pump|irrigation/i, blurb: 'Industrial power units for irrigation, pumps and generators.', option: 'powertrain' },
    { key: 'repair', icon: 'Wrench', images: [6720532, 33559376], match: /repair|diesel|engine/i, blurb: 'Diesel engine repair, from troubleshooting to major work.', option: 'repair' },
  ],
  generalService: { key: 'general', icon: 'Wrench', images: [7541344], blurb: 'Diesel engine work done right.', option: 'repair' },
  quote: {
    title: 'Submit an engine request',
    subtitle: 'The right details get you the right answer, and the right part, faster.',
    optionsTitle: 'What do you need?',
    options: [
      { key: 'repair', label: 'Engine repair', icon: 'Wrench' },
      { key: 'maintenance', label: 'Maintenance', icon: 'ClipboardCheck' },
      { key: 'parts', label: 'Parts request', icon: 'Package' },
      { key: 'replacement', label: 'Replacement engine', icon: 'RefreshCw' },
      { key: 'powertrain', label: 'Industrial powertrain', icon: 'Factory' },
      { key: 'support', label: 'Technical support', icon: 'Headphones' },
    ],
    fields: [
      { key: 'equipment', label: 'Equipment type', type: 'select', options: ['Tractor', 'Combine', 'Irrigation / power unit', 'Construction equipment', 'Truck / commercial', 'Generator', 'Marine', 'Other'] },
      { key: 'symptom', label: 'What is it doing?', type: 'chips', options: ['Hard start or won’t start', 'Losing power', 'Black smoke', 'White or blue smoke', 'Overheating', 'Oil leak or low pressure', 'Knocking or unusual noise', 'Derate or fault code'], showFor: ['repair'] },
      { key: 'manufacturer', label: 'Engine manufacturer', type: 'select', options: ['FPT / Iveco', 'Cummins', 'John Deere', 'Caterpillar', 'Perkins', 'Kubota', 'Detroit Diesel', 'Other / not sure'], half: true },
      { key: 'model', label: 'Engine model', type: 'text', placeholder: 'e.g. N67, F5C', half: true },
      { key: 'serial', label: 'Serial number (if known)', type: 'text', placeholder: 'From the engine tag' },
      { key: 'urgency', label: 'Is the equipment down?', type: 'chips', options: ['Down now', 'Running, needs attention', 'Planning ahead'] },
      { key: 'notes', label: 'Technical issue or request', type: 'textarea', placeholder: 'Symptoms, codes, hours, or the part you need' },
    ],
    photo: true,
    photoLabel: 'Photo of the engine tag or problem (optional)',
    submit: 'Send engine request',
    summaryNoun: 'engine',
  },
  quickMatch: {
    kicker: 'Start here',
    title: ['What’s going on', 'with your engine?'],
    intro: 'Pick the closest match and we’ll set up your request with the right details.',
    items: [
      { id: 'power', problem: 'Losing power or won’t start', detail: 'Hard starts, low power, fault codes', icon: 'Gauge', option: 'repair', answer: 'Send the engine model, hours and any codes. The more we know up front, the faster we can narrow it down.', image: 7564861 },
      { id: 'smoke', problem: 'Smoke, leaks or overheating', detail: 'Black, white or blue smoke', icon: 'Thermometer', option: 'repair', answer: 'Smoke color and when it happens tell a lot. Note both in your request and stop running it hard until it’s checked.', image: 33559401 },
      { id: 'part', problem: 'I need a part', detail: 'Filters, gaskets, components', icon: 'Package', option: 'parts', answer: 'The engine model and serial number from the engine tag let us match the exact part. A photo of the tag works too.', image: 4116192 },
      { id: 'replace', problem: 'Rebuild or replace?', detail: 'Worn out or major failure', icon: 'RefreshCw', option: 'replacement', answer: 'Depending on hours, damage and downtime, a rebuild or a replacement engine can make more sense. We’ll walk you through both.', image: 33559376 },
      { id: 'season', problem: 'Getting ready for the season', detail: 'Maintenance before you need it', icon: 'CalendarCheck', option: 'maintenance', answer: 'Maintenance before planting, harvest or a big job is cheaper than a breakdown in the middle of it.', image: 34185303 },
    ],
  },
  modules: ['engine-check', 'engine-request', 'industries', 'parts', 'gallery', 'coverage'],
  engineCheck: {
    kicker: 'Engine check',
    title: ['Where does it', 'usually start?'],
    intro: 'Pick what the engine is doing. The diagram lights the systems those symptoms usually point to. It is a starting point, not a diagnosis.',
    systems: [
      { id: 'air', label: 'Air & turbo', text: 'Gets air into the engine. A restricted filter, boost leak or tired turbo often shows up as black smoke, lag or lost power under load.', option: 'repair' },
      { id: 'fuel', label: 'Fuel system', text: 'Delivers fuel at the right time and pressure. Hard starts, surging, white smoke and a sudden loss of power often start here.', option: 'repair' },
      { id: 'cooling', label: 'Cooling', text: 'Keeps the engine from overheating. A rising temperature, coolant loss or a hot shutdown warning needs attention before the engine is run hard.', option: 'repair' },
      { id: 'starting', label: 'Starting & charging', text: 'The starter, batteries and charging circuit. Slow cranking, a click with no start, or a battery that will not hold a charge usually begins here.', option: 'repair' },
      { id: 'lubrication', label: 'Lubrication', text: 'Oil pressure and the seals that keep oil in. A leak, a low-pressure warning or a knock that was not there before should be checked before more hours go on.', option: 'repair' },
      { id: 'exhaust', label: 'Exhaust & aftertreatment', text: 'Moves exhaust out and, on newer engines, treats it. Heavy smoke, a derate or a fault code can come from the exhaust side as well as the engine.', option: 'repair' },
    ],
    symptoms: [
      { id: 'start', label: 'Hard start or won’t start', systems: ['starting', 'fuel', 'air'] },
      { id: 'power', label: 'Losing power', systems: ['air', 'fuel', 'exhaust'] },
      { id: 'black', label: 'Black smoke', systems: ['air', 'fuel'] },
      { id: 'white', label: 'White or blue smoke', systems: ['fuel', 'lubrication', 'cooling'] },
      { id: 'hot', label: 'Overheating', systems: ['cooling', 'lubrication'] },
      { id: 'oil', label: 'Oil leak or low pressure', systems: ['lubrication', 'cooling'] },
      { id: 'knock', label: 'Knocking or unusual noise', systems: ['lubrication', 'fuel', 'starting'] },
      { id: 'derate', label: 'Derate or fault code', systems: ['exhaust', 'air', 'fuel'] },
    ],
    note: 'Common starting points only. Model, serial, hours and a proper check confirm the cause before any repair.',
  },
  engineRequest: {
    kicker: 'Engine request',
    title: ['Build the request', 'before you send it'],
    intro: 'Pick the equipment, what you need and whether it is down. Add the model and serial from the engine tag if you can read them.',
    equipment: [
      { label: 'Tractor', icon: 'Tractor', image: 38519763 },
      { label: 'Combine', icon: 'Tractor', image: 34185303 },
      { label: 'Irrigation / power unit', icon: 'Zap', image: 13528014 },
      { label: 'Construction equipment', icon: 'Construction', image: 3998410 },
      { label: 'Truck / commercial', icon: 'Truck', image: 6720532 },
      { label: 'Generator', icon: 'Factory', image: 10290625 },
    ],
    problems: [
      { label: 'Engine repair', icon: 'Wrench', option: 'repair' },
      { label: 'Maintenance', icon: 'ClipboardCheck', option: 'maintenance' },
      { label: 'Need a part', icon: 'Package', option: 'parts' },
      { label: 'Rebuild or replace', icon: 'RefreshCw', option: 'replacement' },
      { label: 'Powertrain help', icon: 'Factory', option: 'powertrain' },
      { label: 'Technical support', icon: 'Headphones', option: 'support' },
    ],
    cta: 'Send this request',
  },
  coverage: {
    kicker: 'Service area',
    title: ['Equipment comes in', 'from around here'],
    intro: 'Farm, construction and commercial equipment from the surrounding towns. Pick yours, or call and tell us where the machine is.',
    elsewhere: 'and tell us where the equipment is.',
  },
  industries: {
    kicker: 'Industries we support',
    title: ['Built for', 'equipment that works'],
    items: [
      { label: 'Agriculture', icon: 'Tractor', image: 38519763, option: 'repair' },
      { label: 'Construction & heavy equipment', icon: 'Construction', image: 3998410, option: 'repair' },
      { label: 'Irrigation & power units', icon: 'Zap', image: 13528014, option: 'powertrain' },
      { label: 'Commercial diesel', icon: 'Truck', image: 6720532, option: 'repair' },
    ],
  },
  parts: {
    kicker: 'Parts & technical support',
    title: ['The right part,', 'the first time'],
    intro: 'Engine model and serial number are all we need to start. Not sure where to find them? Send a photo of the engine tag.',
    image: 4116192,
    points: ['Diesel engine parts and components', 'Matched by engine model and serial number', 'Technical support from engine specialists', 'Replacement and rebuild options'],
    option: 'parts',
    cta: 'Request a part',
  },
  copy: {
    servicesKicker: 'Engine services',
    servicesTitle: ['Diesel and industrial', 'engine specialists'],
    whyTitle: ['Uptime is', 'the whole job'],
    reviewsTitle: ['Trusted by', 'people who work'],
    finalKicker: 'Engine down or planning ahead?',
    finalTitle: 'Talk to an engine specialist.',
    slogan: 'Diesel engines. Repaired, rebuilt and supplied.',
    aboutFallback: (name, location) => `${name} is a diesel engine and industrial powertrain specialist in ${location}, supporting farm, construction and commercial equipment with repairs, parts and technical support.`,
    facts: ['Diesel and industrial engines, not cars', 'Parts matched by model and serial number', 'Repair, rebuild or replacement options', 'Technical support from specialists'],
  },
  images: { about: 7541344, process: 33559376 },
  ai: {
    subject: 'diesel engine repair and industrial powertrain business',
    categories: ['Diesel engine repair service', 'Engine rebuilding service', 'Diesel engine dealer'],
    serviceRules: '- services: 4 to 10 items for industrial and agricultural diesel engines, not cars (e.g. "Diesel Engine Repair", "Engine Diagnostics", "Engine Parts & Components", "Engine Rebuilds & Replacement", "Industrial Powertrain Solutions", "Agricultural Engines"). Use services and brands named in the notes first. Never invent dealer status, brands, warranties or certifications. Each description is one short, plain sentence.',
    headlineRules: '- heroHeadline: under 8 words, industrial and direct, e.g. "Diesel Engine Repair & Parts". heroSubheadline: one sentence under 24 words naming the equipment they support and the city.',
    example: `{
  "googleCategory": "Diesel engine repair service",
  "business": { "name": "Delta Diesel Engines", "city": "Dumas", "state": "AR", "phone": "", "email": "", "website": "", "address": "" },
  "google": { "placeId": "", "rating": 4.8, "reviewCount": 20, "primaryCategory": "Diesel engine repair service", "hours": "" },
  "services": [{ "name": "Diesel Engine Repair", "description": "Diesel engines diagnosed and repaired for farm and commercial equipment." }],
  "areasServed": ["Dumas"],
  "hours": "",
  "reviews": [],
  "heroHeadline": "Diesel Engine Repair & Parts",
  "heroSubheadline": "Engine repair, parts and support for farm and commercial equipment in Dumas.",
  "aboutParagraphs": ["We repair and supply diesel engines for equipment around Dumas.", "Send the engine model and serial number and we will help."],
  "offerText": ""
}`,
    offer: 'Send your engine model and serial for a fast answer',
  },
  detect: {
    identity: /\bengines\b|powertrain|industrial engine|engine (dealer|distributor|rebuild)/i,
    context: /diesel|industrial|fpt|agricultur|powertrain|power unit/i,
    exclude: /equipment|heavy[- ]?duty|truck/i,
  },
}

export const ALPHA_ENGINES_SLUG = 'alpha-engines-llc-mcgehee-ar'

const alphaEquipment = ['18-wheelers', 'Hopper bottoms', 'Flatbeds', 'Van trailers', 'Irrigation power units'] as const

/** Alpha Engines works on 18-wheelers, those trailers, and irrigation power units. The shared diesel-engine template stays as it is. */
export const alphaEnginesProfile: SpecialtyProfile = {
  ...engineProfile,
  hero: {
    ...engineProfile.hero,
    subheadline: (location) => `Diesel engine repair, diagnostics and parts for 18-wheelers, hopper bottoms, flatbeds, van trailers and irrigation power units in ${location}.`,
  },
  services: engineProfile.services
    .filter((spec) => spec.key !== 'agricultural' && spec.key !== 'heavy')
    .map((spec) => {
      if (spec.key === 'fpt') return { ...spec, blurb: 'FPT engines sold, serviced and supported as a full-service FPT Powertrain dealer.' }
      if (spec.key === 'powertrain') return { ...spec, blurb: 'Powertrain support matched to the engine model and serial.' }
      if (spec.key === 'maintenance') return { ...spec, blurb: 'Scheduled maintenance that keeps engines running.' }
      if (spec.key === 'commercial') return { ...spec, blurb: 'Diesel engine support for 18-wheelers and the trailers they pull.' }
      if (spec.key === 'power-unit') return { ...spec, images: [12259051, 13528014], blurb: 'Engine work for irrigation power units.' }
      return spec
    }),
  quote: {
    ...engineProfile.quote,
    fields: engineProfile.quote.fields.map((field) => field.key === 'equipment' ? { ...field, options: [...alphaEquipment] } : field),
  },
  quickMatch: {
    ...engineProfile.quickMatch,
    items: engineProfile.quickMatch.items.map((item) => item.id === 'season'
      ? { ...item, problem: 'Maintenance before the next haul', detail: 'Oil, filters and a check before it goes out', answer: 'Maintenance before a long week on the road is cheaper than a breakdown in the middle of it.', image: 40115475 }
      : item),
  },
  engineRequest: engineProfile.engineRequest && {
    ...engineProfile.engineRequest,
    equipment: [
      { label: '18-wheelers', icon: 'Truck', image: 40115475 },
      { label: 'Hopper bottoms', icon: 'Container', image: 14283065 },
      { label: 'Flatbeds', icon: 'Truck', image: 30484147 },
      { label: 'Van trailers', icon: 'Container', image: 1267325 },
      { label: 'Irrigation power units', icon: 'Zap', image: 12259051 },
    ],
  },
  coverage: engineProfile.coverage && {
    ...engineProfile.coverage,
    intro: '18-wheelers, hopper bottoms, flatbeds, van trailers and irrigation power units from the surrounding towns. Pick yours, or call and tell us where it is.',
  },
  industries: {
    kicker: 'What comes in',
    title: ['18-wheelers,', 'trailers and power units'],
    items: [
      { label: '18-wheelers', icon: 'Truck', image: 40115475, option: 'repair' },
      { label: 'Hopper bottoms', icon: 'Container', image: 14283065, option: 'repair' },
      { label: 'Flatbeds', icon: 'Truck', image: 30484147, option: 'repair' },
      { label: 'Van trailers', icon: 'Container', image: 1267325, option: 'repair' },
      { label: 'Irrigation power units', icon: 'Zap', image: 12259051, option: 'powertrain' },
    ],
  },
  copy: {
    ...engineProfile.copy,
    aboutFallback: (name, location) => `${name} is a diesel engine shop in ${location}, working on 18-wheelers, hopper bottoms, flatbeds, van trailers and irrigation power units.`,
    facts: ['18-wheelers, trailers and irrigation power units', 'Parts matched by model and serial number', 'Repair, rebuild or replacement options', 'Technical support from specialists'],
  },
}
