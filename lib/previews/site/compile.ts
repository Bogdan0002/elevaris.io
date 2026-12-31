import { specialtyProfileFor } from '../specialty'
import { ALPHA_ENGINES_SLUG, alphaEnginesProfile } from '../specialty/profiles/engine'
import { OWN_PHOTOS, pexels } from '../specialty/presentation'
import type { SpecialtyProfile } from '../specialty/types'
import type { PreviewConfig } from '../types'
import type { SiteConfig } from './spec'
import { buildDayTheme, buildShopTheme, buildTheme, LAYOUT_KEYS } from './theme'
import { melts, SPLASH_ABOUT, SPLASH_PHOTOS, SPLASH_TOPICS } from './splash'
import { tradePreset, type HeroPhoto } from './trades'

/** The profile that draws a preview: compiled from its own data, or one of the hand-written ones. */
export function profileFor(config: Pick<PreviewConfig, 'templateId' | 'site' | 'business' | 'slug'>): SpecialtyProfile | undefined {
  if (config.site) return compileSite(config.site, config)
  if (config.templateId === 'diesel-engine-v1' && config.slug === ALPHA_ENGINES_SLUG) return alphaEnginesProfile
  return specialtyProfileFor(config.templateId)
}

/** Same photo, cut upright around its subject for phones. */
export const phoneCrop = (photo: HeroPhoto) => photo.id < OWN_PHOTOS ? `/trade-photos/${photo.id}-phone.webp` :
  `https://images.pexels.com/photos/${photo.id}/pexels-photo-${photo.id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=900&h=1062&crop=focalpoint&fp-x=${photo.fx ?? 0.5}&fp-y=${photo.fy ?? 0.5}`

const sameText = (name: string) => new RegExp(`^${name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')

/** Turns a slug into a steady number, so two shops of one trade don't show the same photos in the same order. */
const seed = (value: string) => Array.from(value).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7)

export function compileSite(site: SiteConfig, config: Pick<PreviewConfig, 'business' | 'slug'>): SpecialtyProfile {
  const preset = tradePreset(site.trade, Boolean(site.truckStudio), Boolean(site.shopStudio))
  const painted = site.paintStudio ? paintProfile(preset.profile) : preset.profile
  const base = site.shopStudio ? shopProfile(painted) : painted
  const { name, city, state } = config.business
  const place = [city, state].filter(Boolean).join(', ')
  const topicOf = (key: string, words: string) => preset.topics.find((item) => item.key === key) || preset.topics.find((item) => item.key === preset.renamed?.(key, words))
  const upload = typeof site.hero.photo === 'string' ? site.hero.photo : undefined
  const photo: HeroPhoto = [...preset.heroes, ...SPLASH_PHOTOS].find((item) => item.id === site.hero.photo) || { id: typeof site.hero.photo === 'number' ? site.hero.photo : preset.heroes[0].id, label: '' }
  const headline = site.hero.lines.join(' ').replace(/\*/g, '')
  const button = site.hero.button || preset.defaultHeroCta
  const phone = config.business.phone

  const all = base.gallery?.items || []
  // The first photo is shown four times bigger, so it is always one of the three strongest.
  const start = seed(config.slug)
  const lead = all[start % Math.min(3, all.length || 1)]
  const rest = all.filter((item) => item !== lead)
  const turn = rest.length ? start % rest.length : 0
  const turned = lead ? [lead, ...rest.slice(turn), ...rest.slice(0, turn)] : []

  const usedImages = new Set<number>()
  const freshImage = (images: number[]) => {
    const id = images.find((item) => !usedImages.has(item)) ?? images[0]
    usedImages.add(id)
    return id
  }
  const playful = site.look.layout === 'splash'
  const homes = playful && site.trade === 'cleaning'
  const about = site.about.photo || (homes ? SPLASH_ABOUT : base.images.about)
  if (preset.trimForm) [photo.id, about, base.paint?.image].forEach((id) => id && usedImages.add(id))

  const galleryItems = () => {
    const chosen = (site.gallery || []).flatMap((id) => all.filter((item) => item.image === id))
    if (chosen.length >= 4 || (chosen.length && chosen.length === site.gallery?.length)) return chosen
    if (!preset.trimForm) return chosen.length ? chosen : turned.slice(0, 5)
    // Photos the page hasn't shown yet come first.
    const free = turned.filter((item) => ![photo.id, about, howImage, reviewImage].includes(item.image) && !chosen.includes(item))
    return [...chosen, ...free.filter((item) => !usedImages.has(item.image)), ...free.filter((item) => usedImages.has(item.image))].slice(0, 5)
  }

  /** A picture the big spots of the page don't show yet. */
  const other = (image: number | undefined, taken: number[]) => (!preset.trimForm || !image || !taken.includes(image) ? image : all.map((item) => item.image).find((id) => !taken.includes(id)) || image)
  const howImage = other(base.paint?.image, [photo.id, about])
  const reviewImage = other(base.images.process, [photo.id, about, howImage || 0])!

  const services = site.topics.flatMap(({ name: service, topic: key, photo: own }) => {
    const found = topicOf(key, service)
    return found ? [{ ...found, match: sameText(service), images: [own || (homes && SPLASH_TOPICS[found.key]) || freshImage(found.images)], ...(site.launch ? { cta: 'Ask about this' } : {}) }] : []
  })
  const offered = new Set(services.map((item) => item.option))
  // Whoever cleans homes also comes once.
  if (preset.cleaning && (offered.has('regular') || offered.has('deep'))) offered.add('once')
  // Whoever drives out to a broken truck also fixes one that is parked.
  if (site.trade === 'truck-road') offered.add('service').add('emergency')
  // "Truck Tires & Trailer Service" sits on one topic but is about both, so the name counts too.
  const does = (item: { needs?: string[] }) => !item.needs || site.topics.some((entry) => item.needs!.includes(topicOf(entry.topic, entry.name)?.key || '') || item.needs!.some((word) => new RegExp(`\\b${word}s?\\b`, 'i').test(entry.name)))
  const isOffered = (option: string) => !preset.trimForm || option === 'unsure' || offered.has(option) || !preset.topics.some((item) => item.option === option)
  /** A tire that loses air can still be a valve stem when the shop doesn't list flat repair. Anything else it doesn't list stays open. */
  const nearest = (id: string, option: string) => [option, ...(id === 'leak' ? ['valve'] : [])].find(isOffered) || 'unsure'

  // The form can't offer what the tool above it leaves out.
  const left = base.truckCheck?.tires ? new Set([...base.truckCheck.vehicles, ...base.truckCheck.symptoms].filter((item) => !does(item)).map((item) => item.label)) : undefined
  const rawQuote = left ? { ...base.quote, fields: base.quote.fields.map((field) => (field.options ? { ...field, options: field.options.filter((item) => !left.has(item)) } : field)) } : base.quote
  const rustWork = site.topics.some((item) => item.topic === 'rust' || item.topic === 'restoration')
  const quote = site.launch ? {
    ...rawQuote,
    title: 'Service inquiry',
    subtitle: 'Year, make, model, what the car is doing, and any upgrade you have in mind.',
    submit: 'Send inquiry',
    summaryNoun: 'inquiry',
    fields: rawQuote.fields.map((field) => field.key === 'notes' ? { ...field, placeholder: 'What happens, and any upgrade you want' } : field),
  } : rustWork ? {
    ...rawQuote,
    title: 'Project estimate',
    subtitle: 'Year, make, model, the panels with rust or damage, and what you want done.',
    submit: 'Request an estimate',
    photoLabel: 'Add photos of the rust or damage',
    fields: rawQuote.fields.map((field) => field.key === 'notes' ? { ...field, label: 'Damage and what you want', placeholder: 'Which panels, how far the rust goes, and what you want the vehicle to look like.' } : field.key === 'concerns' ? { ...field, label: 'Affected body areas' } : field),
  } : rawQuote

  return {
    ...base,
    name: `${name} site`,
    industry: site.launch ? `Plans in ${city}` : rustWork ? `Rust and body repair in ${city}` : `${preset.label.split(/ [(/]/)[0]} in ${city}`,
    theme: site.shopStudio
      ? { ...buildTheme('ink', site.look.brand, site.look.font), bg: '#0B0B0D', surface: '#1C1D21', surface2: '#26272C', accent: '#BFC3CA' }
      : preset.cleaning ? buildDayTheme(site.look.base, site.look.brand, site.look.font, site.look.layout || LAYOUT_KEYS[start % LAYOUT_KEYS.length], site.look.palette)
      : site.look.palette && !site.truckStudio && !site.paintStudio && !site.edition ? buildShopTheme(site.look.base, site.look.brand, site.look.font, site.look.palette)
      : buildTheme(site.truckStudio ? 'carbon' : site.look.base, site.look.brand, site.look.font),
    wordmark: site.look.wordmark ? { ...site.look.wordmark, slant: site.look.font === 'sport' } : undefined,
    logoPlate: site.logoPlate ? 'light' : undefined,
    favicon: site.shopStudio?.emblem || site.paintStudio?.emblem || site.edition?.emblem || site.truckStudio?.emblem || faviconFor(site),
    // A mobile business shows the area it covers, not a pin people would drive to.
    mapEmbed: site.launch || site.mobile ? 'area' : config.business.address ? 'address' : 'place',
    visit: site.launch
      ? { kicker: 'Where this is headed', title: [`${city} and`, 'nearby towns'], nav: 'Area', hideAddress: true, hideDirections: true, hideMap: true, note: `Based in ${place}. The workshop is not open yet.` }
      : site.mobile
      ? { kicker: 'Where we work', title: preset.cleaning ? [preset.around || 'We clean', `around ${city}`] : ['We come', 'to you'], nav: 'Area', hideAddress: true, hideDirections: true, note: `Based in ${place}` }
      : { kicker: 'Come see us', title: ['Find us in', city], nav: 'Find us' },
    hero: {
      ...base.hero,
      image: photo.id,
      imageSrc: upload || pexels(photo.id, 2000),
      imageMobile: upload || phoneCrop(photo),
      focus: `${Math.round((photo.fx ?? 0.5) * 100)}% ${Math.round((photo.fy ?? 0.5) * 100)}%`,
      photo: 'open',
      melts: playful ? melts(site.hero.photo, site.look.palette?.block || site.look.brand) : undefined,
      eyebrow: place,
      headline: () => headline,
      lines: site.hero.lines,
      primaryCta: button,
      secondaryCta: site.shopStudio ? (base.hero.secondaryCta || 'Find a part') : phone ? `Call ${phone}` : 'Call us',
      secondaryHref: site.shopStudio ? '#parts-finder' : 'call',
      secondaryOption: undefined,
      tertiaryCta: site.shopStudio ? 'Call now' : undefined,
      directionsCta: site.mobile || site.launch ? undefined : 'Get directions',
    },
    services,
    areaService: site.launch ? 'Planned chassis work' : rustWork ? 'Rust and body repair' : base.areaService,
    // No fleet section for a shop that didn't list fleet work.
    modules: preset.trimForm && !offered.has('fleet') ? base.modules?.filter((item) => item !== 'fleet') : base.modules,
    tireStudio: base.tireStudio && { ...base.tireStudio, problems: base.tireStudio.problems.map((item) => ({ ...item, option: nearest(item.id, item.option) })), kinds: offered.has('used') ? base.tireStudio.kinds : [] },
    truckCheck: base.truckCheck && { ...base.truckCheck, vehicles: base.truckCheck.vehicles.filter(does), systems: base.truckCheck.systems.filter(does), symptoms: base.truckCheck.symptoms.filter(does) },
    roomStudio: base.roomStudio && {
      ...base.roomStudio,
      // The office is only on the page of somebody who cleans offices, and windows only when they do windows.
      rooms: base.roomStudio.rooms.filter((item) => (item !== 'office' || offered.has('office')) && (!base.roomStudio!.roomNeeds?.[item] || site.topics.some((entry) => entry.topic === base.roomStudio!.roomNeeds![item]))),
      colors: base.roomStudio.colors && site.topics.some((item) => item.topic === base.roomStudio!.colors!.needs) ? base.roomStudio.colors : undefined,
      kinds: base.roomStudio.kinds.filter((item) => isOffered(item.id)),
      extras: base.roomStudio.extras.filter((item) => !item.needs || site.topics.some((entry) => entry.topic === item.needs)),
    },
    // Don't ask about machine work when the shop didn't list it.
    quote: preset.trimForm ? { ...quote, options: quote.options.map((item) => (isOffered(item.key) ? item : { ...item, hidden: true })) } : rustWork ? { ...quote, options: quote.options.map((item) => (item.key === 'hail' && !site.topics.some((entry) => entry.topic === 'hail') ? { ...item, hidden: true } : item)) } : site.topics.some((item) => item.topic === 'machine') ? quote : { ...quote, options: quote.options.map((item) => (item.key === 'machine' && quote.options.length > 7 ? { ...item, hidden: true } : item)) },
    damageStudio: rustWork && base.damageStudio ? {
      ...base.damageStudio,
      title: ['Tap where', 'the rust is'],
      intro: 'Pick rust, a dent or peeling paint, then tap the panel. Your list goes straight to the shop.',
      kinds: base.damageStudio.kinds.filter((item) => item.id !== 'hail' || site.topics.some((entry) => entry.topic === 'hail')),
    } : base.damageStudio,
    symptomExplorer: site.launch && base.symptomExplorer ? { ...base.symptomExplorer, cta: 'Send inquiry' } : base.symptomExplorer,
    quickMatch: {
      ...base.quickMatch,
      items: (site.problems.length ? site.problems : preset.problems).flatMap((item, index) => {
        const found = topicOf(item.topic, item.says)
        if (!found) return []
        // The next free photo, so a problem card doesn't repeat the picture on the service card below it.
        const image = [...found.images].reverse().find((id) => !usedImages.has(id)) ?? (preset.cleaning ? all.map((entry) => entry.image).find((id) => !usedImages.has(id)) : undefined) ?? found.images[found.images.length - 1]
        usedImages.add(image)
        return [{
          id: `${item.topic}-${index}`, problem: item.says, detail: found.cta, icon: found.icon, option: found.option, answer: item.says, image,
          imageSrc: found.symptoms?.view === 'dash' ? '/symptom-explorer/cluster.webp' : undefined,
          symptoms: found.symptoms, studio: found.studio, explore: found.explore, check: found.check, cta: found.cta,
        }]
      }),
    },
    paint: base.paint?.steps && (base.hero.primaryHref || preset.trimForm) ? { ...base.paint, image: howImage!, cta: button, ...(site.launch ? { kicker: 'How it works', title: ['Tell us', 'the vehicle'] as [string, string], intro: 'The workshop is still being set up. Send the car, the concern and the upgrade you have in mind.', steps: [{ title: 'Show us where', text: 'Tap the spot on the truck, or find the light on the dashboard.' }, { title: 'Tell us what you drive', text: 'Year, make and model. A photo or a short video helps too.' }, { title: 'We call you back', text: 'You hear whether this is work the shop plans to take on.' }] } : {}) } : base.paint,
    gallery: base.gallery ? { ...base.gallery, items: site.launch ? galleryItems().map((item) => ({ ...item, title: item.title.replace(/ work$/i, '').replace(/ job$/i, '') })) : galleryItems(), ...(site.launch ? { nav: 'Photos', kicker: 'Reference photos', title: 'Chassis, brakes and suspension', intro: 'Reference photos of the kind of work this page is about. They are not jobs from this shop.' } : rustWork ? { kicker: 'Reference photos', title: 'Metal, primer and finish', intro: 'These pictures show bodywork and older vehicles. They are not jobs from this shop.' } : {}) } : undefined,
    beforeAfter: (() => {
      const catalog = (site.beforeAfter || []).flatMap((pair) => typeof pair.before === 'number' && typeof pair.after === 'number' ? [{ before: pair.before, after: pair.after, label: pair.label }] : [])
      return catalog.length ? catalog : site.beforeAfter ? [] : base.beforeAfter
    })(),
    copy: {
      ...base.copy,
      ...(site.launch ? { servicesKicker: 'Planned services', servicesTitle: ['Chassis and', 'suspension'] as [string, string], serviceCta: 'Ask about this', whyKicker: 'About the plans' } : {}),
      ...(rustWork && !site.launch ? { servicesKicker: 'What to ask about', servicesTitle: ['Rust, panels', 'and restoration'] as [string, string], serviceCta: 'Ask about this' } : {}),
      whyTitle: site.about.title,
      facts: site.facts,
      reviewsTitle: ['See what people say', 'on Google'],
      finalKicker: place,
      finalTitle: site.closing,
      showUnratedStars: false,
    },
    images: { ...base.images, about, process: reviewImage },
  }
}

const ICON_SHAPES = {
  shield: 'M32 3L58 12V31C58 46 47 56 32 61C17 56 6 46 6 31V12Z',
  hex: 'M32 2L58 17V47L32 62L6 47V17Z',
  circle: 'M32 3A29 29 0 1 1 31.99 3Z',
  plate: 'M8 8H56L62 14V50L56 56H8L2 50V14Z',
}

function shopProfile(base: SpecialtyProfile): SpecialtyProfile {
  return {
    ...base,
    hero: { ...base.hero, primaryHref: '#shop-studio', secondaryHref: '#parts-finder' },
    modules: ['shop-studio', 'gallery', 'paint'],
    leadModules: ['shop-studio'],
  }
}

/** Keep paint requests and marked panels in the same project and photo form. */
function paintProfile(base: SpecialtyProfile): SpecialtyProfile {
  const damage = base.damageStudio!
  return {
    ...base,
    quote: {
      ...base.quote,
      title: 'Project estimate',
      subtitle: 'Add your vehicle details and a few photos for the shop.',
      optionsTitle: 'What’s the project?',
      options: [
        ...base.quote.options.filter(({ key }) => !['hail', 'unsure', 'several'].includes(key)),
        { key: 'custom', label: 'Custom paint inquiry', icon: 'Brush' },
        { key: 'restoration', label: 'Restoration inquiry', icon: 'Sparkles' },
        { key: 'unsure', label: 'Something else', icon: 'HelpCircle' },
        { key: 'several', label: 'Multiple project details', icon: 'ClipboardList', hidden: true },
      ],
      fields: base.quote.fields.filter(({ key }) => !['insurance', 'drives'].includes(key)).map(field => {
        if (field.key === 'concerns') return { ...field, label: 'Project details' }
        if (field.key === 'color') return { ...field, label: 'Current color', placeholder: 'Current color' }
        if (field.key === 'notes') return { ...field, label: 'Project notes', placeholder: 'What would you like to repair or change?' }
        return field
      }),
      photoLabel: 'Add damage or inspiration photos',
      summaryNoun: 'project',
      ticket: { heading: 'Here’s what the shop gets', title: 'New project estimate' },
    },
    damageStudio: {
      ...damage,
      kicker: 'Body repair',
      title: ['Show us', 'the damage.'],
      intro: 'Choose a damage type, then tap each affected panel. You can add photos with your request.',
      tapTitle: 'Pick a panel',
      startText: 'Turn the vehicle to find the damaged area. Select as many spots and damage types as you need.',
      listTitle: 'Project list',
      cta: 'Request a project estimate',
      kinds: [
        ...damage.kinds.filter(item => item.id !== 'hail').map(item => item.id === 'paint' ? { ...item, label: 'Paint damage' } : item),
        { id: 'collision', label: 'Collision damage', option: 'collision', tip: 'Take a wide shot that shows where the panels meet and a close-up of the impact.' },
      ],
    },
    gallery: base.gallery && {
      ...base.gallery, kicker: 'Project inspiration', title: 'From bare panels to final finish',
      intro: 'Stock photography for inspiration. These images come from a reference collection and do not show customer work by the shop.',
      filters: ['All', 'Body', 'Paint', 'Finish'],
    },
  }
}

/** Browser tab icon drawn from the shop's emblem, so the tab isn't ours. */
function faviconFor(site: SiteConfig): string | undefined {
  const mark = site.look.wordmark
  if (!mark) return undefined
  const theme = buildTheme(site.look.base, site.look.brand, site.look.font)
  const letters = mark.letters.replace(/[^A-Za-z0-9&]/g, '').slice(0, 3).replace(/&/g, '&amp;')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="${ICON_SHAPES[mark.shape]}" fill="${theme.brand}"/><text x="32" y="${mark.shape === 'shield' ? 41 : 43}" text-anchor="middle" font-family="Arial Narrow,Arial,sans-serif" font-weight="800" font-size="${letters.length > 2 ? 22 : 30}" fill="${theme.onBrand}">${letters}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
