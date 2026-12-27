import type { FormField, GalleryItem, RoomKey, SpecialtyProfile } from '../specialty/types'
import type { HeroPhoto, Topic, TradePreset } from './trades'

// Every kind of cleaner that isn't a house or office cleaner. Each has its own tool in the visitor's hand,
// its own pictures, questions and words. To add one: pictures in public/room-studio, a scene in
// specialty/room-map.ts, a tool in specialty/v1/tool-fx.ts, and an entry here.

type Studio = NonNullable<SpecialtyProfile['roomStudio']>
type Extra = Studio['extras'][number]

interface Kind {
  label: string
  tool: string
  category: string
  search: string
  areaService: string
  dark?: boolean
  around?: string
  logoIcon: string
  heroes: HeroPhoto[]
  gallery: GalleryItem[]
  galleryTitle: string
  topics: Topic[]
  problems: TradePreset['problems']
  facts: string[]
  cta: string
  headline: string
  text: string
  /** Form options, which are also the first question next to the picture. */
  jobs: Array<{ id: string; label: string; icon: string; room?: RoomKey }>
  studio: Pick<Studio, 'tool' | 'title' | 'intro' | 'dragTitle' | 'wipingTitle' | 'doneTitle' | 'planTitle' | 'kindTitle' | 'listTitle' | 'typeHint' | 'levelTitle' | 'levels' | 'rooms'> & Partial<Studio>
  extras: Extra[]
  /** Answers the form asks for when the picture didn't get them. The keys match the groups in `studio`. */
  fields: FormField[]
  notes: string
  photoLabel: string
  quote: { title: string; subtitle: string; ask: string }
  noun: string
  match: { title: [string, string]; intro: string }
  how: { title: [string, string]; intro: string; image: number; steps: Array<[string, string]> }
  servicesTitle: [string, string]
  closing: string
  about: (name: string, location: string) => string
  images: { about: number; process: number }
  subject: string
  offer: string
  voice: string
  claims?: TradePreset['claims']
}

const photo = (id: number, label: string, fx = 0.72, fy = 0.5): HeroPhoto => ({ id, label, fx, fy })
const shot = (image: number, title: string, tag: string): GalleryItem => ({ image, title, tag })
const topic = (key: string, icon: string, images: number[], option: string, cta: string, view?: RoomKey, pick?: string): Topic =>
  ({ key, icon, images, match: /(?!)/, blurb: '', option, cta, ...(view ? { studio: { view, pick } } : {}) })
const select = (key: string, label: string, options: string[], showFor?: string[], half = false): FormField => ({ key, label, type: 'select', options, showFor, half, fromTool: true })
const STORIES = ['One story', 'Two stories', 'Three or more']

export function cleaningKind(base: TradePreset, kind: Kind): TradePreset {
  const from = base.profile
  const jobs = kind.jobs.map(({ id, label, room }) => ({ id, label, room }))
  return {
    ...base,
    label: kind.label, tool: kind.tool, category: kind.category, search: kind.search, areaService: kind.areaService,
    dark: kind.dark, around: kind.around, voice: kind.voice, claims: kind.claims,
    heroes: kind.heroes, topics: kind.topics, problems: kind.problems, facts: kind.facts, defaultHeroCta: kind.cta,
    profile: {
      ...from,
      logoIcon: kind.logoIcon,
      areaService: kind.areaService,
      hero: { ...from.hero, image: kind.heroes[0].id, primaryCta: kind.cta, headline: () => kind.headline, subheadline: () => kind.text },
      quote: {
        ...from.quote,
        title: kind.quote.title, subtitle: kind.quote.subtitle, optionsTitle: kind.quote.ask,
        options: [
          ...kind.jobs.map(({ id, label, icon }) => ({ key: id, label, icon })),
          { key: 'unsure', label: 'Something else', icon: 'HelpCircle' },
          { key: 'several', label: 'What I need', icon: 'ClipboardList', hidden: true },
        ],
        fields: [
          { key: 'concerns', label: 'What you need', type: 'concerns' },
          ...kind.fields,
          { key: 'zip', label: 'Street or ZIP code', type: 'text', placeholder: 'Street or ZIP code', half: true },
          { key: 'when', label: 'When?', type: 'select', options: ['As soon as you can', 'This week', 'Next week', 'This month', 'Just checking the price'], half: true },
          { key: 'notes', label: 'Anything else', type: 'textarea', placeholder: kind.notes },
        ],
        photoLabel: kind.photoLabel,
        submit: 'Get my price',
        summaryNoun: kind.noun,
        ticket: { heading: 'Here’s what lands on your phone', title: `New ${kind.noun} request` },
      },
      roomStudio: {
        ...from.roomStudio!,
        kicker: 'Try it', emptyText: 'Pick what you need and it lands here.', cta: 'Get my price',
        roomNames: undefined, homeKinds: [], repeatKind: '', often: [], sizes: [],
        ...kind.studio, kinds: jobs, extras: kind.extras,
      },
      quickMatch: { ...from.quickMatch, title: kind.match.title, intro: kind.match.intro },
      gallery: { nav: 'Photos', kicker: 'The work', title: kind.galleryTitle, intro: '', filters: [], items: kind.gallery },
      paint: { ...from.paint!, title: kind.how.title, intro: kind.how.intro, image: kind.how.image, cta: kind.cta, steps: kind.how.steps.map(([title, text]) => ({ title, text })) },
      copy: { ...from.copy, servicesTitle: kind.servicesTitle, finalTitle: kind.closing, serviceCta: 'Ask about it', aboutFallback: kind.about },
      images: kind.images,
      ai: { ...from.ai, subject: kind.subject, categories: [kind.category], offer: kind.offer },
    },
  }
}

/* ---------- Gutters: scoop the leaves out while it rains ---------- */

export const GUTTERS: Kind = {
  label: 'Gutter cleaning, repair and installation',
  tool: 'It rains on a house with full gutters and the water runs over. The visitor scoops the leaves out, and the water finds the downspout. Then they pick what they need, how tall the house is, and try gutter colors on it.',
  category: 'Gutter cleaning service', search: 'gutter cleaning', areaService: 'Gutter work', around: 'We work', logoIcon: 'CloudRain',
  heroes: [
    photo(221, 'Worker from behind lifting wet leaves out of a white gutter, wide gray sky on the left', 0.78, 0.6),
    photo(222, 'Rain running over a gutter on a dark house, wide sky on the left', 0.68, 0.7),
    photo(252, 'New bronze gutters on a brick house at sunset', 0.68, 0.45),
    photo(251, 'Hands with a drill hanging a new white gutter', 0.72, 0.5),
    photo(254, 'Bucket of wet leaves and an orange scoop on a ladder, fall yard', 0.68, 0.5),
  ],
  gallery: [
    shot(254, 'What came out of one side', 'Cleaning'), shot(251, 'New gutter, screwed into the board behind it', 'New gutters'), shot(253, 'Mesh keeps the leaves on top', 'Guards'),
    shot(252, 'Bronze on brick', 'New gutters'), shot(221, 'By hand, one bucket at a time', 'Cleaning'), shot(222, 'This is how you know they are full', 'Repair'), shot(233, 'Water lands away from the wall', 'Downspouts'), shot(232, 'All the way around the house', 'New gutters'),
  ],
  galleryTitle: 'Up on the ladder',
  topics: [
    topic('cleaning', 'Leaf', [221, 254], 'clean', 'Empty this one', 'gutter', 'clean'),
    topic('install', 'Home', [251, 252], 'new', 'Try a color', 'house', 'new'),
    topic('guards', 'ShieldCheck', [253], 'guards', 'Ask about guards', 'gutter', 'guards'),
    topic('repair', 'Hammer', [222, 251], 'repair', 'Show us the leak', 'house', 'repair'),
    topic('downspouts', 'Droplets', [233], 'downspout', 'Clear this one', 'downspout', 'downspout'),
    topic('fascia', 'Ruler', [252, 232], 'fascia', 'Ask about the boards', 'house', 'fascia'),
    topic('commercial', 'Building2', [232, 252], 'commercial', 'Tell us about the building', 'house', 'commercial'),
    topic('other', 'HelpCircle', [254, 232], 'unsure', 'Ask about it'),
  ],
  problems: [{ topic: 'cleaning', says: 'It pours right over the side.' }, { topic: 'downspouts', says: 'There’s a puddle by the basement.' }, { topic: 'repair', says: 'One corner is hanging down.' }, { topic: 'guards', says: 'I’m done climbing that ladder.' }],
  facts: ['You stay off the ladder', 'One side or the whole house', 'Send a photo from the yard', 'Call or send a request'],
  cta: 'Empty this gutter', headline: 'It rains. It runs over.', text: 'Scoop the leaves out on this page and see where the water goes. Then tell us about your house and we’ll send a price.',
  jobs: [
    { id: 'clean', label: 'Clean them out', icon: 'Leaf', room: 'gutter' }, { id: 'repair', label: 'Fix them', icon: 'Hammer', room: 'house' }, { id: 'new', label: 'New gutters', icon: 'Home', room: 'house' },
    { id: 'guards', label: 'Gutter guards', icon: 'ShieldCheck', room: 'gutter' }, { id: 'downspout', label: 'Downspouts', icon: 'Droplets', room: 'downspout' }, { id: 'fascia', label: 'Boards behind them', icon: 'Ruler', room: 'house' }, { id: 'commercial', label: 'A bigger building', icon: 'Building2', room: 'house' },
  ],
  studio: {
    tool: 'scoop', title: ['It’s raining.', 'Empty it.'], intro: 'Drag the leaves out and watch where the water goes. Then tell us about your house.',
    dragTitle: 'Drag the leaves out', wipingTitle: 'It’s starting to run', doneTitle: 'Now it goes down the pipe', planTitle: 'Now your house', kindTitle: 'What do you need?', listTitle: 'Your house',
    typeHint: 'Anything else? A steep yard, a dog, a gate', levelTitle: 'When were yours last cleaned?',
    levels: [{ id: 'light', label: 'This year', amount: 0.6 }, { id: 'busy', label: 'A while ago', amount: 0.85 }, { id: 'deep', label: 'No idea', amount: 1 }],
    rooms: ['gutter', 'house', 'downspout'], autoLabel: 'Empty it for me', againLabel: 'Bring the leaves back', rainLabel: 'Make it rain', extrasTitle: 'What have you noticed?',
    choices: [
      { group: 'stories', title: 'How tall is the house?', area: 'Your house', items: STORIES },
      { group: 'trees', title: 'Trees around it?', area: 'Your house', items: ['No trees', 'A few', 'Over the roof'] },
    ],
    colors: { title: 'Try a color on the house', area: 'Gutter color', room: 'house', needs: 'install', items: [{ label: 'White', color: '#FFFFFF' }, { label: 'Black', color: '#2B2B2D' }, { label: 'Bronze', color: '#5A4334' }, { label: 'Brown', color: '#7B5236' }, { label: 'Clay', color: '#C4AD8D' }, { label: 'Gray', color: '#8A9096' }] },
  },
  extras: [
    { id: 'overflow', label: 'Runs over in the rain', room: 'gutter', part: 'lip' }, { id: 'plants', label: 'Something grows in it', room: 'gutter', part: 'trough' }, { id: 'sagging', label: 'It sags', room: 'house', part: 'upper' },
    { id: 'leak', label: 'A corner leaks', room: 'house', part: 'left' }, { id: 'streaks', label: 'Black streaks outside', room: 'house', part: 'lower' }, { id: 'plugged', label: 'Downspout is plugged', room: 'downspout', part: 'pipe' }, { id: 'foundation', label: 'Water by the wall', room: 'downspout', part: 'wall' },
  ],
  fields: [select('stories', 'How tall is the house?', STORIES, undefined, true), select('trees', 'Trees around it?', ['No trees', 'A few', 'Over the roof'], undefined, true)],
  notes: 'Where it leaks, a steep yard, a gate or a dog', photoLabel: 'Add a photo from the yard (optional)',
  quote: { title: 'Get a gutter price', subtitle: 'Tell us about the house. We’ll get back to you with a price.', ask: 'What do they need?' }, noun: 'gutter',
  match: { title: ['What happens', 'when it rains?'], intro: 'Pick the one that sounds like your house.' },
  how: { title: ['You stay down,', 'we go up'], intro: 'Most of it can be settled with one photo from the yard.', image: 253, steps: [['Tell us about the house', 'How tall it is, what you noticed, and a photo if you have one.'], ['We send a price', 'You get a call or a text with the price and a day.'], ['Next rain, go look', 'The water comes out at the bottom, where it belongs.']] },
  servicesTitle: ['Everything along', 'the roof line'], closing: 'What happened last time it rained?',
  about: (name, location) => `${name} works on gutters around ${location}.`, images: { about: 254, process: 232 },
  subject: 'a gutter cleaning, repair and installation business', offer: 'Tell us about your house and get a gutter price',
  voice: `THIS ONE WORKS ON GUTTERS. Read "shop" as the gutter business, and forget cars and rooms.
Concrete things here: maple seeds, oak leaves, pine needles, black sludge, the corner that drips, the ladder, the puddle by the basement wall, ice in January, the bucket.
hero.lines, good: "It rains. / *It runs over.*", "You keep / *off the ladder.*", "That's not a gutter. / *That's a planter.*". Bad: "Gutter cleaning done right".
If they mostly install, the headline, first service and photo are about new gutters (and colors), not about leaves. If they mostly clean, the other way round.
Never promise a dry basement, no more clogs or a lifetime. Never say leaf-proof or clog-free.
demo.request: how tall the house is, what happens in the rain, trees. demo.question asks how many stories.`,
  claims: [[/\b(clog[- ]free|leaf[- ]proof|never clog|dry basement|lifetime)\b/i, 'what the gutters will do']],
}

/* ---------- Windows: pull a squeegee down the glass ---------- */

export const WINDOWS: Kind = {
  label: 'Window cleaning (homes and storefronts)',
  tool: 'A dirty picture window, a storefront and a window track. The visitor pulls a real squeegee over the glass and the view comes back. Then they say how many windows, inside or out, and what else.',
  category: 'Window cleaning service', search: 'window cleaning', areaService: 'Window cleaning', logoIcon: 'AppWindow',
  heroes: [
    photo(223, 'Gloved hand pulling a squeegee, garden behind the clean half', 0.66, 0.5), photo(255, 'Man with a long pole washing second floor windows, blue sky on the left', 0.76, 0.5), photo(256, 'Bay window so clear it looks open, white wall on the left', 0.76, 0.45),
    photo(258, 'Bucket and two squeegees on the front steps', 0.76, 0.6), photo(203, 'Woman from behind cleaning a big bright window', 0.74, 0.5),
  ],
  gallery: [
    shot(255, 'Second floor, feet on the grass', 'Homes'), shot(257, 'Half a screen to go', 'Screens'), shot(256, 'No glass in there. Promise.', 'Homes'), shot(223, 'One pull, top to bottom', 'Homes'),
    shot(258, 'The whole toolbox', 'Tools'), shot(235, 'Before the first coffee', 'Storefronts'), shot(203, 'Inside panes too', 'Homes'), shot(4239146, 'Up close', 'Homes'),
  ],
  galleryTitle: 'Glass, before anyone touches it',
  topics: [
    topic('inside-out', 'AppWindow', [223, 256], 'home', 'Clean this window', 'picture', 'home'), topic('outside', 'Sun', [255], 'home', 'Outside only', 'picture', 'home'), topic('storefront', 'Store', [235], 'business', 'Clean the storefront', 'storefront', 'business'),
    topic('screens', 'PanelsTopLeft', [257], 'tracks', 'Look at the tracks', 'track', 'tracks'), topic('hard-water', 'Droplets', [4239146, 223], 'hardwater', 'Ask about the spots', 'picture', 'hardwater'), topic('high', 'MoveVertical', [255], 'home', 'Tell us how high', 'picture', 'high'),
    topic('construction', 'HardHat', [203], 'construction', 'After the painters', 'picture', 'construction'), topic('solar', 'Sun', [255], 'solar', 'Ask about solar panels'), topic('other', 'HelpCircle', [258], 'unsure', 'Ask about it'),
  ],
  problems: [{ topic: 'inside-out', says: 'I only see it when the sun hits.' }, { topic: 'high', says: 'I can’t reach the upstairs ones.' }, { topic: 'storefront', says: 'There are noses on my front door.' }, { topic: 'screens', says: 'The tracks have their own soil.' }],
  facts: ['Inside, outside or both', 'Homes and storefronts', 'Tracks and screens too', 'Call or send a request'],
  cta: 'Clean this window', headline: 'Oh. There’s a yard.', text: 'Pull the squeegee over the glass on this page. Then tell us how many windows you have and we’ll send a price.',
  jobs: [
    { id: 'home', label: 'My house', icon: 'Home', room: 'picture' }, { id: 'business', label: 'Store or office', icon: 'Store', room: 'storefront' }, { id: 'tracks', label: 'Screens and tracks', icon: 'PanelsTopLeft', room: 'track' },
    { id: 'hardwater', label: 'White water spots', icon: 'Droplets', room: 'picture' }, { id: 'construction', label: 'After construction', icon: 'HardHat', room: 'picture' }, { id: 'solar', label: 'Solar panels', icon: 'Sun' },
  ],
  studio: {
    tool: 'squeegee', title: ['Go ahead,', 'take one pull'], intro: 'Drag the squeegee over the glass. Then count yours.',
    dragTitle: 'Drag the squeegee', wipingTitle: 'There’s the view', doneTitle: 'Tap what yours needs', planTitle: 'Now yours', kindTitle: 'Where is the glass?', listTitle: 'Your windows',
    typeHint: 'Anything else? A tall one over the stairs', levelTitle: 'How do yours look?',
    levels: [{ id: 'light', label: 'A few prints', amount: 0.5 }, { id: 'busy', label: 'Rain and pollen', amount: 0.8 }, { id: 'deep', label: 'What yard?', amount: 1 }],
    rooms: ['picture', 'storefront', 'track'], autoLabel: 'Clean it for me', againLabel: 'Get it dirty again', extrasTitle: 'Add to it',
    choices: [
      { group: 'windows', title: 'How many windows, about?', area: 'Your windows', items: ['Up to 10', '10 to 20', '20 to 30', 'More than 30'] },
      { group: 'side', title: 'Which side?', area: 'Your windows', items: ['Inside and out', 'Outside only'] },
      { group: 'stories', title: 'How high?', area: 'Your windows', items: STORIES, kinds: ['home', 'hardwater', 'construction'] },
      { group: 'often', title: 'How often?', area: 'How often', items: ['Every week', 'Every 2 weeks', 'Once a month', 'Just once'], kinds: ['business'] },
    ],
  },
  extras: [
    { id: 'screens', label: 'Screens', room: 'track', part: 'screen' }, { id: 'tracks', label: 'Tracks', room: 'track', part: 'track' }, { id: 'sills', label: 'Sills and frames', room: 'picture', part: 'sill' }, { id: 'high', label: 'Hard to reach ones', room: 'picture', part: 'glass' },
    { id: 'door', label: 'Glass doors', room: 'storefront', part: 'door' }, { id: 'side-window', label: 'Side windows', room: 'storefront', part: 'right' }, { id: 'skylights', label: 'Skylights' }, { id: 'mirrors', label: 'Mirrors' },
  ],
  fields: [select('windows', 'How many windows?', ['Up to 10', '10 to 20', '20 to 30', 'More than 30'], undefined, true), select('side', 'Which side?', ['Inside and out', 'Outside only'], undefined, true), select('stories', 'How high?', STORIES, ['home', 'hardwater', 'construction']), select('often', 'How often?', ['Every week', 'Every 2 weeks', 'Once a month', 'Just once'], ['business'])],
  notes: 'A tall one, storm windows, best hours for the store', photoLabel: 'Add a photo of the windows (optional)',
  quote: { title: 'Get a window price', subtitle: 'Count them roughly. We’ll get back to you with a price.', ask: 'Where is the glass?' }, noun: 'window',
  match: { title: ['What do you see', 'when the sun hits?'], intro: 'Pick the one that sounds like yours.' },
  how: { title: ['You count,', 'we pull'], intro: 'A rough number is enough to get a price.', image: 258, steps: [['Count the windows', 'Roughly is fine. Tell us about the high ones.'], ['We send a price', 'You get a call or a text with the price and a day.'], ['Look outside', 'Mornings are the best time for it.']] },
  servicesTitle: ['Every pane,', 'and what’s around it'], closing: 'How many windows do you have?',
  about: (name, location) => `${name} cleans windows around ${location}.`, images: { about: 256, process: 257 },
  subject: 'a window cleaning business', offer: 'Count your windows and get a price',
  voice: `THIS ONE CLEANS WINDOWS. Read "shop" as the window cleaning business.
Concrete things here: nose prints on the door, pollen, the low morning sun, screens, tracks with dead flies, paint specks, sprinkler spots, the window over the stairs nobody reaches, birds.
hero.lines, good: "Oh. / *There's a yard.*", "The bird / *didn't see it either.*", "Sun's out. / *So are the streaks.*". Bad: "Crystal clear windows".
Never say crystal clear or streak-free: every window cleaner does.
demo.request: number of windows, stories, inside or outside. demo.question asks how many windows and how high.`,
  claims: [[/\b(crystal[- ]clear|streak[- ]free)\b/i, 'what every window cleaner says']],
}

/* ---------- Pressure washing: draw in the dirt ---------- */

export const PRESSURE: Kind = {
  label: 'Pressure washing and soft washing (driveways, siding, roofs, decks)',
  tool: 'A black driveway, green siding and a gray deck. The visitor holds a pressure washer, draws in the dirt and washes it off. Then they pick what needs it.',
  category: 'Pressure washing service', search: 'pressure washing', areaService: 'Pressure washing', around: 'We wash', logoIcon: 'Droplets',
  heroes: [
    photo(224, 'Rubber boots and a fan of water, sharp line between black and clean concrete', 0.7, 0.55), photo(261, 'Man from behind washing green algae off white siding, sky on the left', 0.68, 0.5), photo(259, 'Round surface cleaner leaving a white path on dark concrete', 0.45, 0.5),
    photo(262, 'Wet red brick walk to a white front door', 0.55, 0.55), photo(260, 'Deck boards, half gray and mossy, half golden', 0.5, 0.6),
  ],
  gallery: [
    shot(259, 'One pass on a patio', 'Concrete'), shot(260, 'Same boards, same day', 'Decks'), shot(261, 'Algae on the north side', 'Siding'), shot(224, 'The line everybody films', 'Concrete'),
    shot(262, 'Brick, still wet', 'Walkways'), shot(239, 'Deck and fence', 'Decks'), shot(238, 'White again', 'Siding'), shot(237, 'Down to the street', 'Concrete'),
  ],
  galleryTitle: 'You can see where we stopped',
  topics: [
    topic('driveway', 'Droplets', [224, 259], 'driveway', 'Wash this driveway', 'driveway', 'driveway'), topic('house', 'Home', [261, 238], 'house', 'Wash the siding', 'siding', 'house'), topic('roof', 'Triangle', [238], 'roof', 'Ask about the roof', 'siding', 'roof'),
    topic('deck', 'Fence', [260, 239], 'deck', 'Wash this deck', 'deck', 'deck'), topic('patio', 'Sun', [259, 262], 'driveway', 'Wash the patio', 'driveway', 'driveway'), topic('walkway', 'Footprints', [262], 'driveway', 'Wash the walk', 'driveway', 'walk'),
    topic('fence', 'Fence', [239], 'deck', 'Wash the fence', 'deck', 'fence'), topic('commercial', 'Store', [237, 259], 'commercial', 'Tell us about the place', 'driveway', 'commercial'), topic('gutters', 'CloudRain', [238], 'house', 'Ask about gutters', 'siding'), topic('other', 'HelpCircle', [237], 'unsure', 'Ask about it'),
  ],
  problems: [{ topic: 'driveway', says: 'I thought it was dark concrete.' }, { topic: 'house', says: 'The north side is turning green.' }, { topic: 'deck', says: 'The deck is an ice rink.' }, { topic: 'driveway', says: 'The truck leaked right there.' }],
  facts: ['Concrete, siding and wood', 'One spot or the whole place', 'Send a photo of the worst part', 'Call or send a request'],
  cta: 'Grab the wand', headline: 'It wasn’t gray when you bought it.', text: 'Pick up the wand on this page and wash the driveway. Then show us yours and we’ll send a price.',
  jobs: [
    { id: 'driveway', label: 'Driveway or patio', icon: 'Droplets', room: 'driveway' }, { id: 'house', label: 'The house', icon: 'Home', room: 'siding' }, { id: 'roof', label: 'The roof', icon: 'Triangle', room: 'siding' },
    { id: 'deck', label: 'Deck or fence', icon: 'Fence', room: 'deck' }, { id: 'commercial', label: 'Store or parking lot', icon: 'Store', room: 'driveway' },
  ],
  studio: {
    tool: 'jet', title: ['Go ahead,', 'draw something'], intro: 'Drag the wand through the dirt. Then wash the rest, because now you have to.',
    dragTitle: 'Drag the wand', wipingTitle: 'You can’t stop now', doneTitle: 'Tap what yours needs', planTitle: 'Now yours', kindTitle: 'What needs washing?', listTitle: 'Your place',
    typeHint: 'Anything else? A gate, a well, a steep drive', levelTitle: 'How bad is it?',
    levels: [{ id: 'light', label: 'A little dull', amount: 0.55 }, { id: 'busy', label: 'It’s got colors', amount: 0.85 }, { id: 'deep', label: 'It’s alive', amount: 1 }],
    rooms: ['driveway', 'siding', 'deck'], autoLabel: 'Wash it for me', againLabel: 'Get it dirty again', extrasTitle: 'What’s on it?',
    choices: [
      { group: 'size', title: 'How big?', area: 'Your place', items: ['One car', 'Two cars', 'Longer', 'A whole lot'], kinds: ['driveway', 'commercial'] },
      { group: 'stories', title: 'How tall is the house?', area: 'Your place', items: STORIES, kinds: ['house', 'roof'] },
      { group: 'faucet', title: 'Is there a faucet outside?', area: 'Water', items: ['Yes', 'No', 'Not sure'] },
    ],
  },
  extras: [
    { id: 'oil', label: 'Oil spots', room: 'driveway', part: 'concrete' }, { id: 'walk', label: 'The walkway too', room: 'driveway', part: 'walk' }, { id: 'garage', label: 'Garage door', room: 'driveway', part: 'garage' }, { id: 'algae', label: 'Green siding', room: 'siding', part: 'siding' },
    { id: 'roof-streaks', label: 'Black streaks on the roof', room: 'siding', part: 'roof', needs: 'roof' }, { id: 'around-windows', label: 'Around the windows', room: 'siding', part: 'window' }, { id: 'moss', label: 'Slippery boards', room: 'deck', part: 'boards' }, { id: 'fence', label: 'The fence', room: 'deck', part: 'fence' }, { id: 'railing', label: 'Steps and railing', room: 'deck', part: 'steps' },
  ],
  fields: [select('size', 'How big?', ['One car', 'Two cars', 'Longer', 'A whole lot'], ['driveway', 'commercial'], true), select('stories', 'How tall is the house?', STORIES, ['house', 'roof'], true), select('faucet', 'Faucet outside?', ['Yes', 'No', 'Not sure'], undefined, true)],
  notes: 'Oil, paint, rust, plants close to the wall, a locked gate', photoLabel: 'Add a photo of the worst part (optional)',
  quote: { title: 'Get a washing price', subtitle: 'Show us the worst part. We’ll get back to you with a price.', ask: 'What needs washing?' }, noun: 'washing',
  match: { title: ['What color', 'was it once?'], intro: 'Pick the one that sounds like your place.' },
  how: { title: ['You point,', 'we wash'], intro: 'One photo of the worst part tells us most of it.', image: 262, steps: [['Show us the spot', 'What it is, how big, and what is on it.'], ['We send a price', 'You get a call or a text with the price and a day.'], ['Come outside', 'Your neighbors will have questions.']] },
  servicesTitle: ['Concrete, siding,', 'wood and roof'], closing: 'What needs it most?',
  about: (name, location) => `${name} washes driveways, houses and decks around ${location}.`, images: { about: 262, process: 239 },
  subject: 'a pressure washing business', offer: 'Show us what needs washing and get a price',
  voice: `THIS ONE DOES PRESSURE WASHING. Read "shop" as the washing business.
Concrete things here: tire marks, oil under the truck, the north side that goes green, black streaks on shingles, slippery steps, red clay, pollen, mildew on the fence, the line where the clean part starts. Roofs and siding get low pressure and soap, concrete gets the hard water.
hero.lines, good: "It wasn't gray / *when you bought it.*", "Write your name / *in it first.*", "Your driveway / *is under there.*". Bad: "Restore your curb appeal".
Never say curb appeal, like new, restore or transform.
demo.request: what it is, how big, what is on it. demo.question asks what needs washing and how big it is.`,
  claims: [[/\b(curb appeal|like new|good as new)\b/i, 'what every pressure washer says']],
}

/* ---------- Carpets: steam the stain out and watch the tank ---------- */

export const CARPET: Kind = {
  label: 'Carpet, rug and upholstery cleaning',
  tool: 'A stained carpet, couch and stairs. The visitor pulls a steaming carpet wand over them, and a tank fills up with the brown water that comes out. Then they count rooms, stairs and seats.',
  category: 'Carpet cleaning service', search: 'carpet cleaning', areaService: 'Carpet cleaning', logoIcon: 'Waves',
  heroes: [
    photo(225, 'Carpet wand leaving a bright stripe, steam, sunny room', 0.66, 0.55), photo(265, 'Tipped coffee mug on a beige carpet', 0.68, 0.6), photo(263, 'Hand tool pulling a clean stripe over a couch cushion', 0.74, 0.5),
    photo(264, 'Bare feet on fresh carpet lines in a white bedroom', 0.8, 0.6), photo(211, 'Golden retriever on a clean rug in a sunny living room', 0.7, 0.55),
  ],
  gallery: [
    shot(265, 'It happens on the light one', 'Stains'), shot(263, 'Where everybody sits', 'Couches'), shot(264, 'First steps after it dries', 'Carpet'), shot(225, 'One pass', 'Carpet'),
    shot(266, 'Rugs get their own bath', 'Rugs'), shot(211, 'He’ll be back on it tonight', 'Pets'), shot(242, 'Stairs, edges included', 'Stairs'), shot(241, 'The whole couch', 'Couches'), shot(204, 'Bedrooms', 'Carpet'),
  ],
  galleryTitle: 'Look what was in there',
  topics: [
    topic('carpet', 'Waves', [225, 264], 'carpet', 'Clean this carpet', 'carpet', 'carpet'), topic('stains', 'Droplet', [265], 'carpet', 'Get this stain', 'carpet', 'coffee'), topic('pets', 'PawPrint', [211], 'carpet', 'Show us where', 'carpet', 'pet-spots'),
    topic('upholstery', 'Sofa', [263, 241], 'couch', 'Clean this couch', 'couch', 'couch'), topic('rugs', 'Layers', [266], 'rugs', 'Ask about the rug', 'carpet', 'rugs'), topic('stairs', 'Footprints', [242], 'stairs', 'Clean the stairs', 'stairs', 'stairs'),
    topic('tile', 'Sparkle', [28576631], 'tile', 'Ask about tile'), topic('commercial', 'Building2', [212], 'commercial', 'Tell us about the place', 'carpet', 'commercial'), topic('move', 'KeyRound', [205], 'carpet', 'Plan the move', 'carpet', 'carpet'), topic('mattress', 'BedDouble', [207], 'mattress', 'Ask about mattresses'), topic('other', 'HelpCircle', [204], 'unsure', 'Ask about it'),
  ],
  problems: [{ topic: 'stains', says: 'The table is there to hide it.' }, { topic: 'pets', says: 'The dog picked the same spot again.' }, { topic: 'upholstery', says: 'My couch used to be lighter.' }, { topic: 'stairs', says: 'You can see where we walk.' }],
  facts: ['One room or the whole house', 'Couches, rugs and stairs', 'Tell us what got spilled', 'Call or send a request'],
  cta: 'Clean this carpet', headline: 'What spilled?', text: 'Pull the wand over the stain on this page and watch the tank. Then count your rooms and we’ll send a price.',
  jobs: [
    { id: 'carpet', label: 'Carpet', icon: 'Waves', room: 'carpet' }, { id: 'couch', label: 'Couch or chairs', icon: 'Sofa', room: 'couch' }, { id: 'stairs', label: 'Stairs', icon: 'Footprints', room: 'stairs' }, { id: 'rugs', label: 'Area rugs', icon: 'Layers', room: 'carpet' },
    { id: 'tile', label: 'Tile and grout', icon: 'Sparkle' }, { id: 'mattress', label: 'Mattress', icon: 'BedDouble' }, { id: 'commercial', label: 'Office or rental', icon: 'Building2', room: 'carpet' },
  ],
  studio: {
    tool: 'steam', title: ['Go ahead,', 'pull the wand'], intro: 'Drag over the stains and keep an eye on the tank. Then count your rooms.',
    dragTitle: 'Drag the wand', wipingTitle: 'Look at the tank', doneTitle: 'Tap what yours has', planTitle: 'Now yours', kindTitle: 'What needs it?', listTitle: 'Your floors',
    typeHint: 'Anything else? What spilled, and when', levelTitle: 'How long has it been?',
    levels: [{ id: 'light', label: 'Last year', amount: 0.6 }, { id: 'busy', label: 'A few years', amount: 0.85 }, { id: 'deep', label: 'It came like this', amount: 1 }],
    rooms: ['carpet', 'couch', 'stairs'], roomNeeds: { couch: 'upholstery' }, autoLabel: 'Clean it for me', againLabel: 'Spill it again', extrasTitle: 'What’s in it?', tankLabel: 'Out it comes',
    counters: [
      { group: 'rooms', one: 'room', many: 'rooms', max: 9, icon: 'Home', kinds: ['carpet', 'commercial', 'tile'] }, { group: 'flights', one: 'stairway', many: 'stairways', max: 4, icon: 'Footprints', kinds: ['carpet', 'stairs', 'commercial'] },
      { group: 'seats', one: 'seat', many: 'seats', max: 12, icon: 'Sofa', kinds: ['couch'] }, { group: 'rugs', one: 'rug', many: 'rugs', max: 6, icon: 'Layers', kinds: ['rugs'] },
    ],
    choices: [{ group: 'pets', title: 'Any pets?', area: 'Your place', items: ['No pets', 'Dog', 'Cat', 'A few of each'], kinds: ['carpet', 'couch', 'stairs', 'rugs', 'mattress'] }],
  },
  extras: [
    { id: 'coffee', label: 'Coffee', room: 'carpet', part: 'carpet' }, { id: 'pet-spots', label: 'Pet spots', room: 'carpet', part: 'pets' }, { id: 'under', label: 'Move the furniture', room: 'carpet', part: 'couch' }, { id: 'arms', label: 'Dark arms on the couch', room: 'couch', part: 'arms' },
    { id: 'pillows', label: 'Loose cushions', room: 'couch', part: 'pillows' }, { id: 'traffic', label: 'Dark walking paths', room: 'stairs', part: 'steps' }, { id: 'edges', label: 'Edges', room: 'stairs', part: 'edges' }, { id: 'wine', label: 'Wine or juice' }, { id: 'gum', label: 'Gum or wax' },
  ],
  fields: [
    select('rooms', 'How many rooms?', ['1 room', '2 rooms', '3 rooms', '4 rooms', '5 or more'], ['carpet', 'commercial', 'tile'], true), select('flights', 'Stairs?', ['No stairs', '1 stairway', '2 or more'], ['carpet', 'stairs', 'commercial'], true),
    select('seats', 'How many seats?', ['1 or 2', '3 or 4', '5 to 7', 'More'], ['couch'], true), select('pets', 'Any pets?', ['No pets', 'Dog', 'Cat', 'A few of each'], ['carpet', 'couch', 'stairs', 'rugs', 'mattress'], true),
  ],
  notes: 'What spilled and when, furniture to move, parking', photoLabel: 'Add a photo of the stain (optional)',
  quote: { title: 'Get a carpet price', subtitle: 'Count the rooms and tell us what spilled. We’ll get back to you with a price.', ask: 'What needs it?' }, noun: 'carpet',
  match: { title: ['What’s under', 'the coffee table?'], intro: 'Pick the one that sounds like your place.' },
  how: { title: ['You point at it,', 'we pull it out'], intro: 'It helps to know what spilled and how long ago.', image: 266, steps: [['Tell us what’s in it', 'Rooms, stairs, and what got spilled.'], ['We send a price', 'You get a call or a text with the price and a day.'], ['Take your shoes off', 'Give it time to dry first.']] },
  servicesTitle: ['Carpet, couch,', 'rugs and stairs'], closing: 'What spilled, and where?',
  about: (name, location) => `${name} cleans carpets, rugs and couches around ${location}.`, images: { about: 264, process: 241 },
  subject: 'a carpet and upholstery cleaning business', offer: 'Count your rooms and get a carpet price',
  voice: `THIS ONE CLEANS CARPETS, RUGS AND COUCHES. Read "shop" as the carpet cleaning business.
Concrete things here: coffee, red juice, the path from the couch to the kitchen, the spot the dog picks, dark couch arms, stair edges, brown water in the tank, furniture feet marks, the deposit.
hero.lines, good: "What / *spilled?*", "The table is there / *for a reason.*", "Beige. / *It was beige.*". Bad: "Fresh carpets for your home".
Never promise that every stain comes out, or how fast it dries. Say what you do about it instead.
demo.request: rooms, stairs, and what happened to the carpet. demo.question asks how many rooms and what spilled.`,
  claims: [[/\b(any stain|every stain|all stains|dr(y|ies) (in|within) \w+ hours?|like new)\b/i, 'a result nobody can promise']],
}

/* ---------- Ducts: chase the dust with a spinning brush ---------- */

export const DUCTS: Kind = {
  label: 'Air duct and dryer vent cleaning',
  tool: 'The inside of a dusty air duct, a vent and a dryer hose, with dust drifting through the air. The visitor runs a spinning brush over it, the dust gets sucked in and the air clears. Then they say how big the home is.',
  category: 'Air duct cleaning service', search: 'air duct cleaning', areaService: 'Air duct cleaning', logoIcon: 'Wind',
  heroes: [
    photo(226, 'Gloved hands feeding a round brush into a wall vent, white wall on the left', 0.76, 0.5), photo(270, 'Curtains moving over a clean floor vent, white wall on the left', 0.74, 0.55), photo(267, 'Dusty gray filter held next to a new white one', 0.68, 0.5),
    photo(268, 'Hand pulling lint out of a dryer vent', 0.35, 0.55), photo(269, 'Yellow vacuum hoses on a furnace in a basement', 0.45, 0.5),
  ],
  gallery: [
    shot(267, 'Same size, same house', 'Furnace'), shot(268, 'This was behind the dryer', 'Dryer vents'), shot(269, 'Hooked up and pulling', 'Air ducts'), shot(226, 'Every branch gets the brush', 'Air ducts'), shot(270, 'Just air', 'Vents'),
    shot(243, 'Inside, afterwards', 'Air ducts'), shot(244, 'Covers come off and get washed', 'Vents'), shot(245, 'Clear all the way outside', 'Dryer vents'),
  ],
  galleryTitle: 'The part of the house nobody sees',
  topics: [
    topic('ducts', 'Wind', [226, 269], 'ducts', 'Clean this duct', 'duct', 'ducts'), topic('dryer', 'Shirt', [268, 245], 'dryer', 'Pull the lint out', 'dryer', 'dryer'), topic('vents', 'PanelsTopLeft', [244, 270], 'vents', 'Clean this vent', 'vent', 'vents'),
    topic('furnace', 'Flame', [267, 269], 'furnace', 'Ask about the furnace', 'duct', 'furnace'), topic('construction', 'HardHat', [243], 'ducts', 'After the remodel', 'duct', 'remodel'), topic('commercial', 'Building2', [269], 'commercial', 'Tell us about the building', 'duct', 'commercial'),
    topic('chimney', 'Home', [269], 'chimney', 'Ask about the chimney'), topic('other', 'HelpCircle', [270], 'unsure', 'Ask about it'),
  ],
  problems: [{ topic: 'ducts', says: 'I dusted yesterday.' }, { topic: 'dryer', says: 'The dryer needs two rounds.' }, { topic: 'vents', says: 'There’s fur on the vent.' }, { topic: 'construction', says: 'We remodeled. It’s everywhere.' }],
  facts: ['Homes and businesses', 'Dryer vents too', 'Tell us how many vents', 'Call or send a request'],
  cta: 'Clean this duct', headline: 'You dusted. It’s back.', text: 'Run the brush through the duct on this page and watch the air clear. Then tell us about your home and we’ll send a price.',
  jobs: [
    { id: 'ducts', label: 'Air ducts', icon: 'Wind', room: 'duct' }, { id: 'dryer', label: 'Dryer vent', icon: 'Shirt', room: 'dryer' }, { id: 'vents', label: 'Vents and covers', icon: 'PanelsTopLeft', room: 'vent' }, { id: 'furnace', label: 'Furnace or AC', icon: 'Flame', room: 'duct' },
    { id: 'commercial', label: 'Office or building', icon: 'Building2', room: 'duct' }, { id: 'chimney', label: 'Chimney', icon: 'Home' },
  ],
  studio: {
    tool: 'vacuum', title: ['Look inside,', 'then clean it'], intro: 'This is where the air in your house comes from. Drag the brush through it.',
    dragTitle: 'Drag the brush', wipingTitle: 'The air is clearing', doneTitle: 'Now it’s just air', planTitle: 'Now your home', kindTitle: 'What needs it?', listTitle: 'Your home',
    typeHint: 'Anything else? Attic, crawl space, stacked dryer', levelTitle: 'When was it last done?',
    levels: [{ id: 'light', label: 'A few years ago', amount: 0.65 }, { id: 'busy', label: 'Before we moved in', amount: 0.85 }, { id: 'deep', label: 'It gets cleaned?', amount: 1 }],
    rooms: ['duct', 'vent', 'dryer'], roomNeeds: { dryer: 'dryer' }, autoLabel: 'Clean it for me', againLabel: 'Bring the dust back', extrasTitle: 'What have you noticed?',
    choices: [
      { group: 'size', title: 'How big is the place?', area: 'Your home', items: ['Apartment', 'Up to 2,000 sq ft', 'Up to 3,500 sq ft', 'Bigger'], kinds: ['ducts', 'vents', 'furnace', 'commercial'] },
      { group: 'vents', title: 'How many vents, about?', area: 'Your home', items: ['Up to 10', '10 to 20', 'More than 20', 'Not sure'], kinds: ['ducts', 'vents', 'commercial'] },
      { group: 'dryer', title: 'Where does the dryer blow out?', area: 'Your dryer', items: ['Side wall', 'The roof', 'Not sure'], kinds: ['dryer'] },
    ],
  },
  extras: [
    { id: 'comes-back', label: 'Dust comes right back', room: 'vent', part: 'baseboard' }, { id: 'fur', label: 'Fur on the vents', room: 'vent', part: 'louvers' }, { id: 'marks', label: 'Dark marks on the wall', room: 'vent', part: 'wall' }, { id: 'remodel', label: 'After a remodel', room: 'duct', part: 'main' }, { id: 'pets', label: 'Dogs or cats', room: 'duct', part: 'floor' },
    { id: 'two-rounds', label: 'Dryer needs two rounds', room: 'dryer', part: 'hose', needs: 'dryer' }, { id: 'lint-floor', label: 'Lint behind the dryer', room: 'dryer', part: 'floor', needs: 'dryer' }, { id: 'smell', label: 'It smells when it starts' },
  ],
  fields: [select('size', 'How big is the place?', ['Apartment', 'Up to 2,000 sq ft', 'Up to 3,500 sq ft', 'Bigger'], ['ducts', 'vents', 'furnace', 'commercial'], true), select('vents', 'How many vents?', ['Up to 10', '10 to 20', 'More than 20', 'Not sure'], ['ducts', 'vents', 'commercial'], true), select('dryer', 'Where does the dryer blow out?', ['Side wall', 'The roof', 'Not sure'], ['dryer'])],
  notes: 'Attic or crawl space, number of furnaces, stacked dryer', photoLabel: 'Add a photo of a vent (optional)',
  quote: { title: 'Get a duct price', subtitle: 'Tell us about the home. We’ll get back to you with a price.', ask: 'What needs it?' }, noun: 'duct',
  match: { title: ['Where does all', 'that dust come from?'], intro: 'Pick the one that sounds like your home.' },
  how: { title: ['You count vents,', 'we do the rest'], intro: 'Walk through the house once and count. Roughly is fine.', image: 267, steps: [['Tell us about the home', 'Size, vents, and what you noticed.'], ['We send a price', 'You get a call or a text with the price and a day.'], ['Turn the air on', 'And look at the sunbeam over the couch.']] },
  servicesTitle: ['From the furnace', 'to the last vent'], closing: 'When did somebody last look in there?',
  about: (name, location) => `${name} cleans air ducts and dryer vents around ${location}.`, images: { about: 270, process: 244 },
  subject: 'an air duct and dryer vent cleaning business', offer: 'Tell us about your home and get a duct price',
  voice: `THIS ONE CLEANS AIR DUCTS AND DRYER VENTS. Read "shop" as the duct cleaning business.
Concrete things here: dust on the TV the next morning, fur on the return vent, drywall dust after a remodel, the filter that looks like felt, the dryer that needs two rounds, a sock behind the dryer, the sunbeam over the couch, the attic.
hero.lines, good: "You dusted. / *It's back.*", "Two rounds / *for one towel?*", "It all goes / *through here.*". Bad: "Breathe easier today".
Never say anything about health, allergies, asthma, mold, germs, fires or energy bills, and never that ducts must be cleaned every so many years.
demo.request: size of the home, vents, what they noticed. demo.question asks how big the place is.`,
  claims: [[/\b(allerg\w*|asthma|healthier|healthy|breathe easier|mold|germs|bacteria|virus(es)?|fire hazard|house fires?|energy bills?|save (money|energy))\b/i, 'a health, safety or savings effect']],
}

/* ---------- Restaurant hoods: scrape the grease ---------- */

export const HOODS: Kind = {
  label: 'Restaurant hood and kitchen exhaust cleaning',
  tool: 'A greasy restaurant hood, the space behind the filters and the fan on the roof, with grease dripping. The visitor scrapes it down to steel. Then they say what kind of kitchen, how many hoods and fans, and when it closes.',
  category: 'Restaurant hood cleaning service', search: 'restaurant hood cleaning', areaService: 'Hood cleaning', dark: true, logoIcon: 'Flame',
  heroes: [
    photo(272, 'Cook from behind tossing a pan under a shining hood, warm light, steel on the left', 0.72, 0.5), photo(227, 'Worker from behind spraying the inside of a hood, plastic sheeting', 0.74, 0.45), photo(273, 'Gloved hand scraping brown grease off steel', 0.64, 0.55),
    photo(274, 'Empty kitchen line at night, everything shining', 0.7, 0.55), photo(271, 'Row of clean wet baffle filters', 0.72, 0.5),
  ],
  gallery: [
    shot(273, 'Down to the metal', 'Hood'), shot(271, 'Filters, washed and drying', 'Filters'), shot(227, 'Wrapped up before the water comes out', 'Hood'), shot(274, 'Ready for the morning crew', 'Kitchen'),
    shot(272, 'What it’s all for', 'Kitchen'), shot(248, 'The fan on the roof', 'Fan'), shot(247, 'Behind the filters', 'Ducts'), shot(246, 'The whole line', 'Hood'),
  ],
  galleryTitle: 'After the last order',
  topics: [
    topic('hood', 'Flame', [227, 273], 'hood', 'Scrape this hood', 'hood', 'hood'), topic('filters', 'Layers', [271], 'filters', 'Clean the filters', 'hood', 'filters'), topic('fan', 'Fan', [248], 'fan', 'Go up on the roof', 'fan', 'fan'), topic('ducts', 'Wind', [247], 'ducts', 'Look behind the filters', 'plenum', 'ducts'),
    topic('kitchen', 'CookingPot', [274, 246], 'kitchen', 'Ask about the line', 'hood', 'kitchen'), topic('truck', 'Truck', [272], 'truck', 'Tell us about the truck', 'hood', 'truck'), topic('grease-box', 'Package', [248], 'fan', 'Ask about the grease box', 'fan', 'grease-box'), topic('other', 'HelpCircle', [274], 'unsure', 'Ask about it'),
  ],
  problems: [{ topic: 'hood', says: 'It dripped on the line cook.' }, { topic: 'ducts', says: 'Nobody has looked up there.' }, { topic: 'fan', says: 'There’s grease all over the roof.' }, { topic: 'filters', says: 'The filters stick to my hands.' }],
  facts: ['Hood, filters, duct and fan', 'After you close', 'Restaurants and food trucks', 'Call or send a request'],
  cta: 'Scrape this hood', headline: 'Friday is up there too.', text: 'Take the scraper on this page and get down to the steel. Then tell us about your kitchen and we’ll send a price.',
  jobs: [
    { id: 'hood', label: 'The whole system', icon: 'Flame', room: 'hood' }, { id: 'filters', label: 'Filters', icon: 'Layers', room: 'hood' }, { id: 'ducts', label: 'Behind the filters', icon: 'Wind', room: 'plenum' }, { id: 'fan', label: 'Roof fan', icon: 'Fan', room: 'fan' },
    { id: 'kitchen', label: 'The cooking line', icon: 'CookingPot', room: 'hood' }, { id: 'truck', label: 'Food truck', icon: 'Truck', room: 'hood' },
  ],
  studio: {
    tool: 'scraper', title: ['Go ahead,', 'find the steel'], intro: 'Drag the scraper through the grease. Then tell us about your kitchen.',
    dragTitle: 'Drag the scraper', wipingTitle: 'There’s metal under it', doneTitle: 'Tap what yours needs', planTitle: 'Now your kitchen', kindTitle: 'What needs it?', listTitle: 'Your kitchen',
    typeHint: 'Anything else? Roof access, alarm, who has the key', levelTitle: 'What do you cook?',
    levels: [{ id: 'light', label: 'Mostly baking', amount: 0.6 }, { id: 'busy', label: 'A bit of all', amount: 0.85 }, { id: 'deep', label: 'Everything fried', amount: 1 }],
    rooms: ['hood', 'plenum', 'fan'], roomNeeds: { fan: 'fan' }, autoLabel: 'Clean it for me', againLabel: 'Open for dinner again', extrasTitle: 'What have you noticed?',
    counters: [{ group: 'hoods', one: 'hood', many: 'hoods', max: 8, icon: 'Flame', kinds: ['hood', 'filters', 'ducts', 'truck'] }, { group: 'fans', one: 'fan', many: 'fans', max: 8, icon: 'Fan', kinds: ['hood', 'ducts', 'fan'] }],
    choices: [
      { group: 'place', title: 'What kind of kitchen?', area: 'Your kitchen', items: ['Restaurant', 'School or church', 'Hotel or bar', 'Something else'], kinds: ['hood', 'filters', 'ducts', 'fan', 'kitchen'] },
      { group: 'often', title: 'How often?', area: 'How often', items: ['Every month', 'Every 3 months', 'Twice a year', 'Just once'] },
      { group: 'time', title: 'When can we come in?', area: 'Best time', items: ['After closing', 'Early morning', 'On our day off'] },
    ],
  },
  extras: [
    { id: 'dripping', label: 'It drips', room: 'hood', part: 'filters' }, { id: 'smoke', label: 'Smoke stays in the kitchen', room: 'hood', part: 'canopy' }, { id: 'wall', label: 'Greasy back wall', room: 'hood', part: 'wall' }, { id: 'behind-line', label: 'Behind the equipment', room: 'hood', part: 'range' },
    { id: 'never-seen', label: 'Never looked in there', room: 'plenum', part: 'duct' }, { id: 'grease-box', label: 'Full grease box', room: 'fan', part: 'box' }, { id: 'roof-grease', label: 'Grease on the roof', room: 'fan', part: 'roof' }, { id: 'loud', label: 'The fan is loud', room: 'fan', part: 'fan' }, { id: 'inspection', label: 'An inspection is coming' },
  ],
  fields: [
    select('hoods', 'How many hoods?', ['1 hood', '2 hoods', '3 or more'], ['hood', 'filters', 'ducts', 'truck'], true), select('fans', 'Roof fans?', ['1 fan', '2 fans', '3 or more', 'Not sure'], ['hood', 'ducts', 'fan'], true),
    select('often', 'How often?', ['Every month', 'Every 3 months', 'Twice a year', 'Just once'], undefined, true), select('time', 'When can we come in?', ['After closing', 'Early morning', 'On our day off'], undefined, true),
  ],
  notes: 'Closing time, roof access, date on the last sticker', photoLabel: 'Add a photo of the hood (optional)',
  quote: { title: 'Get a hood price', subtitle: 'Tell us about the kitchen. We’ll get back to you with a price.', ask: 'What needs it?' }, noun: 'hood',
  match: { title: ['What’s going on', 'over the fryer?'], intro: 'Pick the one that sounds like your kitchen.' },
  how: { title: ['You close,', 'we start'], intro: 'You tell us when the last pan is down.', image: 271, steps: [['Tell us about the kitchen', 'How many hoods and fans, what you cook, when you close.'], ['We send a price', 'You get a call or a text with the price and a night.'], ['Open like always', 'Filters back in, line wiped, floor dry.']] },
  servicesTitle: ['From the filters', 'to the roof'], closing: 'When does the kitchen close?',
  about: (name, location) => `${name} cleans kitchen hoods and exhaust systems around ${location}.`, images: { about: 274, process: 246 },
  subject: 'a restaurant hood cleaning business', offer: 'Tell us about your kitchen and get a hood price',
  voice: `THIS ONE CLEANS RESTAURANT HOODS AND EXHAUST SYSTEMS. The customer is a restaurant owner or kitchen manager, not a homeowner. Read "shop" as the hood cleaning business.
Concrete things here: the drip over the fryer, filters that stick to your hands, the fan on the roof, the grease box, plastic around the line, closing at ten, the Friday rush, the sticker with the date, the smell in the morning.
hero.lines, good: "Friday is / *up there too.*", "Close at ten. / *We start at eleven.*", "Look up. / *Then call.*". Bad: "Commercial kitchen exhaust experts".
Never scare with fires or fines. Never say NFPA, code, compliant, certified, inspection-ready or that you give a certificate unless it is in allowed claims.
demo.request: kind of restaurant, number of hoods, closing time. demo.question asks how many hoods and when they close.`,
  claims: [[/\b(NFPA|fire code|up to code|code[- ]compliant|compliance|compliant|fire hazard|inspection[- ]ready)\b/i, 'a fire code or an inspection']],
}
