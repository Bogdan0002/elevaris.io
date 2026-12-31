import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { NEXT_MONTHLY_PRICE, previewPrice } from '../../constants/preview-price'
import { STRIPE_CHECKOUT_URLS } from '../../constants/pricing'
import { offerContextFromConfig, TRADE_SEARCH } from '../offer-context'
import { previewConfigSchema } from '../schema'
import { SPECIALTY_PROFILES } from '../specialty'
import type { SpecialtyProfile } from '../specialty/types'
import { resolveSpecialtyPresentation } from '../specialty/presentation'
import { buildValueOfferCopy } from '../value-offer'
import { buildPreviewConfig, checkPreviewFile, parsePreviewFile, sentencesOf } from './build'
import { compileSite, profileFor } from './compile'
import type { PreviewFile } from './spec'
import { ROOM_SCENES } from '../specialty/room-map'
import { BASES, BASE_KEYS, FONT_KEYS, buildDayTheme, buildShopTheme, buildTheme, contrast, isLight, lookFromLogo, paletteFrom, distance } from './theme'
import { SPLASH_KEYS, SPLASH_LOOKS, splashFromLogo } from './splash'
import { strongColors } from './logo-colors'
import { isBright, TRADES, TRADE_KEYS, type TradePreset } from './trades'

/* Every mix of background, letters and brand color stays readable. */
for (const base of BASE_KEYS) for (const font of FONT_KEYS) for (const brand of ['#000000', '#FFFFFF', '#0B1424', '#D9412B', '#E8A33D', '#2F7BFF', '#1C6B3A', '#7A7A7A', '#FFE600']) {
  const theme = buildTheme(base, brand, font)
  assert.ok(contrast(theme.brand, theme.onBrand || '#FFFFFF') >= 3.4, `${base} ${brand}: button text`)
  assert.ok(contrast(theme.mark || '', BASES[base].surface) >= 4.5, `${base} ${brand}: highlighted words`)
}

/** A short file for any trade, built only from what the catalog offers. */
function fileFor(trade: (typeof TRADE_KEYS)[number]): PreviewFile {
  const preset = TRADES[trade]
  const pool = [...preset.problems, ...preset.problems]
  return {
    trade,
    business: { name: 'Zebulon Works', city: 'Ozark', state: 'MO', phone: '(417) 555-0133', address: '10 Main St, Ozark, MO 65721' },
    areas: ['Ozark', 'Nixa'],
    look: { base: isBright(preset) ? 'mist' : 'ink', brand: '#D9412B', font: isBright(preset) ? 'fresh' : 'industrial', wordmark: { shape: 'hex', letters: 'Z', top: 'Zebulon' } },
    hero: { photo: preset.heroes[0].id, lines: ['Something here', '*broke again.*'], text: 'Tell us what happened and what you drive, and someone from the shop will call you back.' },
    services: preset.topics.slice(0, 8).map((item, index) => ({ topic: item.key, name: `Service ${index + 1}`, text: `This is what we do for job number ${index + 1} when it comes into the shop.` })),
    about: { title: ['Main Street,', 'Ozark'], text: ['The shop is on Main Street in Ozark, and people come here when something on their vehicle quits working.'] },
    facts: preset.facts as PreviewFile['facts'],
    problems: pool.slice(0, 4).map((item, index) => ({ topic: item.topic, says: index < preset.problems.length ? item.says : `${item.says.slice(0, 30)} (${index})` })),
    closing: 'What broke?',
    slogan: 'Tell us what broke.',
    demo: { request: 'It broke. 2015 F-150.', question: 'What happened to it?', reply: 'It broke on the way home.' },
  }
}

const real = Object.values(SPECIALTY_PROFILES).map((profile) => profile.name).filter((name) => name && name.length > 6)
for (const trade of TRADE_KEYS) {
  const preset = TRADES[trade]
  const keys = preset.topics.map((item) => item.key)
  const options = preset.profile.quote.options.map((item) => item.key)
  assert.equal(new Set(keys).size, keys.length, `${trade}: a topic is listed twice`)
  assert.equal(new Set(preset.heroes.map((item) => item.id)).size, preset.heroes.length, `${trade}: a photo is listed twice`)
  assert.ok(preset.heroes.length >= 4, `${trade}: needs at least 4 photos for the first screen`)
  assert.ok((preset.profile.gallery?.items.length || 0) >= 5, `${trade}: needs a gallery`)
  for (const item of preset.problems) assert.ok(keys.includes(item.topic), `${trade}: problem points to unknown topic ${item.topic}`)
  for (const item of preset.topics) assert.ok(options.includes(item.option), `${trade}: ${item.key} opens unknown form option ${item.option}`)
  assert.equal(TRADE_SEARCH[trade], preset.search, `${trade}: search words differ in the offer panel`)

  const file = fileFor(trade)
  assert.deepEqual(checkPreviewFile(file).filter((item) => item.level === 'fix'), [], trade)
  const config = previewConfigSchema.parse(buildPreviewConfig(file)) as ReturnType<typeof buildPreviewConfig>
  assert.equal(config.site?.trade, trade)
  const profile = profileFor(config)!
  const view = resolveSpecialtyPresentation(config, profile)
  assert.equal(view.headline, 'Something here broke again.')
  assert.equal(view.services.length, file.services.length)
  view.services.forEach((service, index) => assert.equal(service.key, file.services[index].topic, `${trade}: ${service.key} landed on the wrong service`))
  assert.equal(profile.quickMatch.items.length, 4, `${trade}: four problem cards`)

  // Whatever the preset was copied from must not show up on somebody else's site.
  const { ai: _ai, detect: _detect, ...shown } = profile
  const text = JSON.stringify({ shown, view, headline: String(profile.hero.headline), about: String(profile.copy.aboutFallback) })
  for (const word of ['White’s', "White's", 'Mill Creek', 'Cotton', 'Holdenville', 'Parkers', 'Farside', 'Jim’s', 'Salem', 'Shattuck', 'Fussell', 'Vince', 'Piper', ...real.filter((name) => !name.includes('Zebulon') && /’s|'s|Salvage$|Motorsports|Collision|Garage/.test(name))]) {
    assert.ok(!text.includes(word), `${trade}: "${word}" belongs to another shop`)
  }

  const copy = buildValueOfferCopy(offerContextFromConfig(config))
  // Salvage shows one part being tapped, so what the customer says has to be about that part.
  if (trade !== 'salvage') assert.equal(copy.missedReply, file.demo.reply)
  assert.ok(copy.missedText.includes(file.demo.question), `${trade}: the missed-call text asks the shop's own question`)
}

/* Trucks that break down: the see-through truck leads the page, and asks only about what the shop does. */
const roadTruck = fileFor('truck-road')
const roadWith = (topics: string[]) => profileFor(buildPreviewConfig({ ...roadTruck, services: topics.map((topic, index) => ({ ...roadTruck.services[index % roadTruck.services.length], name: `Job ${index}`, topic })), problems: roadTruck.problems.map((item) => ({ ...item, topic: topics[0] })) }))!
const plainRoad = roadWith(['air', 'engine', 'cooling', 'electrical']), fullRoad = roadWith(['air', 'engine', 'tires', 'trailer', 'driveline'])
assert.equal(plainRoad.hero.primaryHref, '#truck-check')
assert.ok(!plainRoad.truckCheck!.symptoms.some((item) => ['tire', 'gear', 'trailer'].includes(item.id)), 'no tire, gear or trailer work unless the shop lists it')
assert.ok(['tire', 'gear', 'trailer'].every((id) => fullRoad.truckCheck!.symptoms.some((item) => item.id === id)))
assert.equal(fullRoad.quickMatch.items[0].check, 'air')
for (const trade of ['truck-road', 'roadside', 'tire-rescue'] as const) {
  const { truckCheck, quote } = TRADES[trade].profile as SpecialtyProfile, chips = (key: string) => quote.fields.find((field) => field.key === key)!.options!
  for (const item of truckCheck!.vehicles) assert.ok(chips('vehicle').includes(item.label), `${trade}: ${item.label} is not in the form`)
  for (const item of truckCheck!.symptoms) assert.ok(chips('problem').includes(item.label), `${trade}: ${item.label} is not in the form`)
  const ids = [...truckCheck!.symptoms, ...truckCheck!.systems].map((item) => item.id as string)
  for (const item of TRADES[trade].topics as Array<{ key: string; check?: string }>) if (item.check) assert.ok(ids.includes(item.check.split('@')[0]) && (!item.check.includes('@') || truckCheck!.vehicles.some((entry) => entry.label === item.check!.split('@')[1])), `${trade}: ${item.key} opens nothing`)
}
/* Mobile tires: no towing, lockouts or semis on the page, in the tool or in the form, unless the shop lists them. */
const tireTruck = fileFor('tire-rescue')
const tireWith = (topics: string[]) => profileFor(buildPreviewConfig({ ...tireTruck, services: topics.map((topic, index) => ({ ...tireTruck.services[index % tireTruck.services.length], name: `Job ${index}`, topic })), problems: tireTruck.problems.map((item) => ({ ...item, topic: topics[0] })) }))!
const carTires = tireWith(['flat', 'blowout', 'new', 'jump']), bigTires = tireWith(['flat', 'semi', 'trailer', 'tow'])
const asked = (profile: SpecialtyProfile, key: string) => profile.quote.fields.find((field) => field.key === key)!.options!
assert.deepEqual(carTires.truckCheck!.vehicles.map((item) => item.label), ['Car or SUV', 'Pickup'])
assert.deepEqual(asked(carTires, 'vehicle'), ['Car or SUV', 'Pickup', 'Box truck', 'RV'])
assert.deepEqual(asked(carTires, 'problem'), ['Flat or low tire', 'Blowout', 'Need a tire put on', 'Won’t start', 'Something else'])
assert.ok(asked(bigTires, 'problem').includes('Needs a tow') && !asked(bigTires, 'problem').includes('Won’t start'))
assert.deepEqual(bigTires.truckCheck!.vehicles.map((item) => item.label), ['Car or SUV', 'Pickup', 'Semi', 'Trailer'])

for (const trade of TRADE_KEYS) assert.ok((TRADES[trade] as TradePreset).profile.hero.primaryHref, `${trade}: the main button opens no tool`)
assert.deepEqual(TRADES['auto-electric'].profile.engineCheck?.systems.map((item) => item.id), ['battery', 'cables', 'starter', 'alternator'], 'auto-electric lights the starting and charging parts')

/* Cleaners: light pages for homes, dark ones for shops, and nothing on the page they didn't list. */
const maid = fileFor('cleaning')
const maidWith = (topics: string[]) => profileFor(buildPreviewConfig({ ...maid, services: topics.map((topic, index) => ({ ...maid.services[index], topic })), problems: maid.problems.map((item) => ({ ...item, topic: topics[0] })) }))!
assert.equal(buildPreviewConfig(maid).niche, 'cleaning')
assert.ok(maidWith(['regular', 'deep', 'move', 'kitchen']).theme.light)
assert.deepEqual(maidWith(['regular', 'deep', 'move', 'kitchen']).roomStudio!.rooms, ['kitchen', 'bathroom', 'living'], 'no office for somebody who only cleans homes')
assert.deepEqual(maidWith(['regular', 'deep', 'move', 'kitchen']).roomStudio!.kinds.map((item) => item.id), ['regular', 'deep', 'move', 'once'])
assert.ok(!maidWith(['regular', 'deep', 'move', 'kitchen']).roomStudio!.extras.some((item) => item.id === 'windows'), 'windows only when they do windows')
assert.ok(maidWith(['regular', 'deep', 'office', 'windows']).roomStudio!.extras.some((item) => item.id === 'windows'))
assert.ok(maidWith(['regular', 'deep', 'office', 'windows']).roomStudio!.rooms.includes('office'))
for (const extra of TRADES.cleaning.profile.roomStudio!.extras) if (extra.part) assert.ok(ROOM_SCENES[extra.room!].parts.some((item) => item.key === extra.part), `${extra.id} points to a missing spot`)
assert.ok(checkPreviewFile({ ...maid, look: { ...maid.look, base: 'ink' } }).some((item) => item.where === 'look.base'))
assert.ok(checkPreviewFile({ ...fileFor('mechanic'), look: { ...maid.look } }).some((item) => item.where === 'look.base'))
for (const said of ['Sparkling clean every time.', 'Eco-friendly products only.', 'Our team is background checked.', 'Pick your rooms and see a price.']) assert.ok(checkPreviewFile({ ...maid, slogan: said }).some((item) => item.level === 'fix' && item.where === 'slogan'), said)
for (const base of BASE_KEYS.filter(isLight)) for (const brand of ['#FFE600', '#F6A6C1', '#6B46D9', '#0EA5E9', '#111111']) {
  const theme = buildTheme(base, brand, 'fresh')
  assert.ok(contrast(theme.mark!, theme.bg) >= 4.5, `${base} ${brand}: highlighted words on the page`)
  assert.ok(contrast(theme.light!.mark, theme.light!.deep) >= 4.5, `${base} ${brand}: highlighted words in the footer`)
  assert.ok(contrast(theme.light!.ink, theme.bg) >= 11, base)
}

/* Any three colors: words and buttons stay readable on every field. */
const swatches = ['#000000', '#FFFFFF', '#808080', '#777777', '#FF0000', '#FFE600', '#00A651', '#0EA5E9', '#2147F0', '#6B46D9', '#F47C6E', '#F7C7D4', '#C4D94E', '#1B2059', '#B94A27', '#8FD0F5']
for (const base of ['linen', 'carbon'] as const) for (const brand of swatches) for (const block of swatches) for (const pop of [...swatches, undefined]) {
  const theme = buildDayTheme(base, brand, 'fresh', 'split', pop ? { paper: '#F6F3EC', block, pop } : paletteFrom(brand))
  const day = theme.day!, name = `${base} ${brand} ${block} ${pop}`
  assert.ok(contrast(day.onBlock, day.block) >= 4.9, `${name}: words on block`)
  assert.ok(contrast(day.onPop, day.pop) >= 4.9, `${name}: words on pop`)
  assert.ok(contrast(day.onBlockButton, day.blockButton) >= 4.4, `${name}: button on block`)
  assert.ok(contrast(day.onPopButton, day.popButton) >= 4.4, `${name}: button on pop`)
  assert.ok(contrast(day.blockButton, day.block) >= 2.5 && contrast(day.popButton, day.pop) >= 2.5, `${name}: button stands out`)
  assert.ok(contrast(theme.onBrand, theme.brand) >= 4.4, `${name}: button on page`)
  assert.ok(contrast(theme.mark!, theme.bg) >= 4.4 && contrast(day.ink, theme.bg) >= 11, `${name}: words on page`)
}
for (const brand of swatches) for (const block of swatches) for (const pop of [...swatches, undefined]) for (const paper of ['#101D33', '#000000', '#5A2A2A']) {
  const theme = buildShopTheme('ink', brand, 'industrial', pop ? { paper, block, pop } : paletteFrom(brand, true)), name = `shop ${paper} ${brand} ${block} ${pop}`
  assert.ok(contrast('#FFFFFF', theme.surface2) >= 9, `${name}: words on page`)
  assert.ok(contrast(theme.mark!, theme.surface) >= 4.4, `${name}: highlighted words`)
  assert.ok(contrast(theme.field!.text, theme.field!.color) >= 4.9, `${name}: words on the field`)
  assert.ok(contrast(theme.field!.onButton, theme.field!.button) >= 4.4 && contrast(theme.field!.button, theme.field!.color) >= 2.7, `${name}: button on the field`)
  assert.ok(contrast(theme.onBrand, theme.brand) >= 4.4, `${name}: button`)
}
/* The playful page for cleaners: five sets that keep their exact colors, and any logo gives three that differ. */
for (const key of SPLASH_KEYS) {
  const { brand, palette, hero } = SPLASH_LOOKS[key]
  const fun = { ...maid, look: { ...maid.look, base: 'linen' as const, font: 'round' as const, layout: 'splash' as const, brand, palette }, hero: { ...maid.hero, photo: hero }, about: { ...maid.about, photo: undefined } }
  assert.deepEqual(checkPreviewFile(fun).filter((item) => item.level === 'fix' && /look|photo/.test(item.where)), [], key)
  const profile = profileFor(buildPreviewConfig(fun))!
  assert.equal(profile.theme.day!.block, palette.block.toUpperCase(), `${key}: the color still matches the wall in the photo`)
  assert.equal(profile.hero.melts, true, `${key}: photo without an edge`)
  assert.equal(profileFor(buildPreviewConfig({ ...fun, hero: { ...fun.hero, photo: 201 } }))!.hero.melts, false, 'any other photo gets a frame')
  assert.ok(!checkPreviewFile(fun, [{ slug: 'other', site: buildPreviewConfig({ ...fun, business: { ...fun.business, name: 'Other' } }).site }]).some((item) => item.level === 'fix' && item.where.startsWith('look')), 'two playful pages may share a set')
}
for (const one of swatches) for (const two of [...swatches, undefined]) {
  const { brand, palette } = splashFromLogo([one, ...(two ? [two] : [])])!
  assert.ok(Math.min(distance(palette.block, palette.pop), distance(brand, palette.block), distance(brand, palette.pop)) >= 60, `logo ${one} ${two}: three different colors`)
}
assert.ok(checkPreviewFile({ ...fileFor('hood-cleaning'), look: { ...fileFor('hood-cleaning').look, layout: 'splash' } }).some((item) => item.where === 'look.layout'), 'dark pages have no playful version')
assert.equal(profileFor(buildPreviewConfig({ ...fileFor('mechanic'), look: { ...fileFor('mechanic').look, palette: undefined } }))!.theme.field, undefined, 'a page without its own colors stays as it was')
const maidLook = (look: object) => checkPreviewFile({ ...maid, look: { ...maid.look, ...look } }).filter((item) => item.level === 'fix').map((item) => item.where)
assert.ok(maidLook({ palette: { paper: '#A0522D', block: '#19385B', pop: '#F4A7A0' } }).includes('look.palette.paper'))
assert.ok(maidLook({ palette: { paper: '#F6F3EC', block: '#F2EFE6', pop: '#F4A7A0' } }).includes('look.palette.block'))
assert.ok(maidLook({ palette: { paper: '#F6F3EC', block: '#19385B', pop: '#1D3F63' } }).includes('look.palette.pop'))
assert.ok(checkPreviewFile({ ...fileFor('mechanic'), look: { ...fileFor('mechanic').look, palette: paletteFrom('#19385B') } }).some((item) => item.where === 'look.palette.paper'), 'vehicle pages stay dark')

/* A logo gives its colors, and black, white and gray don't count. */
const pixels = (...parts: Array<[number, number[]]>) => parts.flatMap(([count, color]) => Array.from({ length: count }, () => color).flat())
assert.deepEqual(strongColors(pixels([500, [255, 255, 255, 255]], [300, [200, 30, 40, 255]], [120, [20, 60, 160, 255]], [200, [20, 20, 20, 255]], [90, [0, 255, 0, 0]])), ['#C81E28', '#143CA0'])
assert.deepEqual(strongColors(pixels([500, [255, 255, 255, 255]], [300, [40, 40, 42, 255]])), [])
assert.equal(lookFromLogo([]), undefined)
assert.deepEqual([lookFromLogo(['#C81E28', '#143CA0'])!.palette.block, lookFromLogo(['#C81E28', '#143CA0'])!.palette.pop], ['#C81E28', '#143CA0'])

/* The files we point to as good ones really pass. */
for (const name of readdirSync(new URL('../../../previews', import.meta.url)).filter((item) => item.startsWith('_') && item.endsWith('.json'))) {
  const { file, findings } = parsePreviewFile(JSON.parse(readFileSync(new URL(`../../../previews/${name}`, import.meta.url), 'utf8')))
  assert.ok(file, `${name}: ${JSON.stringify(findings)}`)
  assert.deepEqual(checkPreviewFile(file).filter((item) => item.level === 'fix'), [], name)
}

/* The form only asks about what the shop does. */
const tireShop = fileFor('tires')
const tireServices = (topics: string[]) => ({ ...tireShop, services: topics.map((topic, index) => ({ ...tireShop.services[index], topic })), problems: tireShop.problems.map((item) => ({ ...item, topic: 'set' })) })
const onlyTires = profileFor(buildPreviewConfig(tireServices(['new', 'set', 'used', 'mounting', 'valve'])))!
assert.deepEqual(onlyTires.quote.options.filter((item) => !item.hidden).map((item) => item.key), ['new', 'used', 'mount', 'valve', 'unsure'])
assert.deepEqual(onlyTires.tireStudio?.problems.map((item) => item.option), ['new', 'unsure', 'valve', 'mount', 'new', 'new'], 'a problem never leads to a service the shop left out')
assert.ok(checkPreviewFile({ ...tireServices(['new', 'set', 'used', 'mounting']), problems: tireShop.problems.map((item) => ({ ...item, topic: 'brakes' })) }).some((item) => item.where.startsWith('problems')), 'no problem cards for work they don’t do')
assert.ok(checkPreviewFile({ ...tireShop, closing: 'Brakes too', brief: { show: ['Sunday'], avoid: ['brake'] } }).some((item) => item.level === 'fix' && item.where === 'closing'), 'what the request rules out stays out')
for (const said of ['Friendly service and a low price.', 'Help finding a suitable tire.', 'The counter is slammed, so tap here.']) assert.ok(checkPreviewFile({ ...tireShop, slogan: said }).some((item) => item.level === 'fix' && item.where === 'slogan'), said)
assert.equal(parsePreviewFile({ ...tireShop, closing: "What's it doing?" }).file?.closing, 'What’s it doing?')
/* A tire page from before the rebuild keeps every service, problem and photo. */
const oldTires = buildPreviewConfig(tireShop)
oldTires.site!.topics = [{ name: 'New Tires', topic: 'tires' }, { name: 'Wheels & Rims', topic: 'tires' }, { name: 'Tire Installation', topic: 'install' }, { name: 'Roadside Tire Assistance', topic: 'repair' }]
oldTires.site!.problems = [{ says: 'I want a new set of wheels.', topic: 'tires' }, { says: 'I’m stuck.', topic: 'repair' }]
oldTires.site!.gallery = [9576099, 39375196]
const kept = profileFor(oldTires)!
assert.deepEqual(kept.services.map((item) => item.key), ['new', 'wheels', 'mounting', 'roadside'])
assert.deepEqual(kept.quickMatch.items.map((item) => item.option), ['wheels', 'roadside'])
assert.equal(kept.gallery!.items.length, 5)
/* A dark red stays red when it is made readable. */
const red = buildTheme('ink', '#7A1512', 'sport').mark!
assert.ok(parseInt(red.slice(1, 3), 16) - parseInt(red.slice(5, 7), 16) > 130, `${red} is pink`)

/* The check catches what owners would laugh at. */
const base = fileFor('mechanic')
const complains = (change: Partial<PreviewFile>, where: string) => assert.ok(checkPreviewFile({ ...base, ...change }).some((item) => item.level === 'fix' && item.where.startsWith(where)), `should complain about ${where}`)
complains({ closing: 'Quality service you can trust' }, 'closing')
complains({ slogan: 'Family owned since 1982' }, 'slogan')
complains({ slogan: 'This is an example' }, 'slogan')
complains({ hero: { ...base.hero, photo: 1 } }, 'hero.photo')
complains({ hero: { ...base.hero, lines: ['No highlight', 'in here'] } }, 'hero.lines')
complains({ look: { base: 'ink', brand: '#D9412B', font: 'sport' } }, 'look')
complains({ services: base.services.map((item) => ({ ...item, topic: 'wash' })) }, 'services')
assert.deepEqual(checkPreviewFile({ ...base, slogan: 'Family owned since 1982', verified: ['Family owned since 1982: their Facebook page'] }).filter((item) => item.level === 'fix'), [])
const twin = buildPreviewConfig({ ...base, business: { ...base.business, name: 'Other Shop' } })
assert.ok(checkPreviewFile(base, [{ slug: twin.slug, headline: 'Different', site: twin.site }]).some((item) => item.level === 'fix' && item.where === 'look'), 'two shops of one trade may not look the same')
assert.ok(checkPreviewFile(base, [{ slug: 'reference', lines: sentencesOf(base) }]).some((item) => item.text.startsWith('Copied from')), 'copied sentences are caught')
assert.equal(compileSite(twin.site!, twin).services.length, base.services.length)
assert.equal(buildPreviewConfig(base).features?.showReviews, false, 'no rating means the review block stays off')
assert.equal(buildPreviewConfig({ ...base, business: { ...base.business, rating: 4.8, reviewCount: 12 } }).features?.showReviews, true)
const waiting = buildPreviewConfig({ ...fileFor('collision'), beforeAfter: [] })
assert.deepEqual(waiting.site?.beforeAfter, [])
assert.equal(resolveSpecialtyPresentation(waiting, profileFor(waiting)!).beforeAfter.waiting, true)
assert.ok(resolveSpecialtyPresentation(waiting, profileFor(waiting)!).modules.includes('before-after'))
const paired = buildPreviewConfig({ ...fileFor('collision'), beforeAfter: [{ before: 4489760, after: 41465493, label: 'Rocker panel' }] })
assert.equal(resolveSpecialtyPresentation(paired, profileFor(paired)!).beforeAfter.isExample, true)
assert.equal(resolveSpecialtyPresentation(paired, profileFor(paired)!).beforeAfter.pairs[0].label, 'Rocker panel')
const owned = buildPreviewConfig(fileFor('collision'), { galleryImages: [{ url: 'https://example.com/after.jpg', alt: 'Rocker', caption: 'Rocker', beforeAfter: { before: 'https://example.com/before.jpg', after: 'https://example.com/after.jpg' } }], beforeAfter: [{ before: 'https://example.com/before.jpg', after: 'https://example.com/after.jpg', label: 'Rocker' }] })
assert.equal(resolveSpecialtyPresentation(owned, profileFor(owned)!).beforeAfter.isExample, false)
assert.equal(resolveSpecialtyPresentation(owned, profileFor(owned)!).beforeAfter.pairs[0].before, 'https://example.com/before.jpg')

/* The price on the page and the price at checkout come from the same place. */
const link = 'https://buy.stripe.com/test'
const soon = previewPrice(new Date('2027-01-10T00:00:00Z'), link, '2027-01-31')
assert.deepEqual([soon.now, soon.next, soon.lastDay, soon.checkoutUrl], [99, NEXT_MONTHLY_PRICE, 'January 31', STRIPE_CHECKOUT_URLS.launch])
assert.equal(previewPrice(new Date('2027-02-01T07:00:00Z'), link, '2027-01-31').now, 99, 'still the last day on the West Coast')
assert.deepEqual(previewPrice(new Date('2027-02-01T09:00:00Z'), link, '2027-01-31'), { now: NEXT_MONTHLY_PRICE, checkoutUrl: link })
assert.deepEqual([previewPrice(new Date('2030-01-01'), '', '2027-01-31').now, previewPrice(new Date('2030-01-01'), link, '').now], [99, 99], 'nothing changes until both are set')

console.log('site tests passed')
