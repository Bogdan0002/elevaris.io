import assert from 'node:assert/strict'
import { offerContextFromConfig } from './offer-context'
import { hashAttribution, offerUiVersion, offerVariantFor } from './offer-variant'
import { buildValueOfferCopy, exampleRequest } from './value-offer'
import type { PreviewConfig } from './types'

const sample = {
  slug: 'farside-auto-repair-tahlequah-ok',
  niche: 'auto-repair',
  templateId: 'farside-auto-v1',
  business: { name: 'Farside Auto Repair', city: 'Tahlequah', state: 'OK', phone: '9187184349' },
  placeId: 'ChIJKR_xu_X9yYcRpHneXD__gpU',
  offer: { shortText: 'Estimate' },
  branding: {},
  services: [{ name: 'Brake repair', description: '' }, { name: 'Diagnostics', description: '' }],
  areasServed: ['Tahlequah'],
  hours: 'Monday–Friday 8 AM–7 PM',
} as PreviewConfig

const context = offerContextFromConfig(sample)
const copy = buildValueOfferCopy(context)
const blob = JSON.stringify(copy).toLowerCase()

assert.equal(context.businessName, 'Farside Auto Repair')
assert.equal(offerVariantFor('same-preview'), offerVariantFor('same-preview'))
assert.equal(offerUiVersion('a'), 'v4')
assert.equal(offerUiVersion('b'), 'v4')
assert.equal(offerVariantFor('abc', 'b'), 'b')
assert.equal(offerVariantFor('abc', null, 'b'), 'b')
assert.equal(offerVariantFor('abc', 'a', 'b'), 'a')
assert.equal(typeof hashAttribution('abc'), 'number')
assert.equal(copy.searchQuery, 'auto repair near me')
assert.match(copy.scenes.search.title, /Tahlequah/)
assert.match(copy.missedText, /Farside Auto Repair/)
assert.match(copy.reviewText, /Google review/)
assert.equal(copy.request, 'My brakes are grinding. Can you check them this week?')
// The bar and the demo must never give the price away before the recap.
assert.equal(/\$|price|month|99/.test(blob), false)
assert.equal(blob.includes('guarantee first'), false)
assert.equal(blob.includes('first-page'), false)
assert.equal(blob.includes('first page'), false)
assert.equal(blob.includes('1st'), false)
assert.equal(blob.includes('growth plan'), false)
assert.equal(blob.includes('$149'), false)
assert.equal(blob.includes('turn your online presence'), false)

const jims = offerContextFromConfig({
  ...sample,
  slug: 'jim-s-collision-salem-ma',
  templateId: 'jims-collision-v1',
  business: { name: "Jim's Collision", city: 'Salem', state: 'MA', phone: '9787414636' },
  services: [{ name: 'Automotive Collision Repair', description: '' }],
} as PreviewConfig)
const jimsCopy = buildValueOfferCopy(jims)
assert.equal(jimsCopy.searchQuery, 'collision repair near me')
assert.match(jimsCopy.request, /bumper/)
assert.match(jimsCopy.missedText, /Jim's Collision/)

const eastEnd = offerContextFromConfig({
  ...sample,
  slug: 'east-end-muffler-richmond-va',
  templateId: 'east-end-muffler-v1',
  business: { name: 'East End Muffler', city: 'Richmond', state: 'VA', phone: '8042189419' },
  services: [{ name: 'Muffler Repair and Replacement', description: '' }],
} as PreviewConfig)
const eastEndCopy = buildValueOfferCopy(eastEnd)
assert.equal(eastEndCopy.searchQuery, 'muffler repair near me')
assert.match(eastEndCopy.request, /exhaust/)

// A shop is never shown a request for work it does not list.
const machine = { businessName: 'V&E', city: '', state: '', niche: 'auto-repair', templateId: 'machine-shop-v1', services: ['Cylinder Head Machining'] }
assert.equal(exampleRequest(machine), 'Hi, can I get a quote for Cylinder Head Machining?')
assert.equal(exampleRequest({ ...machine, niche: 'cleaning', templateId: 'cleaning-v2', services: ['House Cleaning'] }), '3 bedrooms, 2 baths. Can you come every other week?')
assert.equal(exampleRequest({ ...machine, niche: 'cleaning', templateId: 'cleaning-v1', services: ['Vent Hood Cleaning'] }), 'Hi, can I get a quote for Vent Hood Cleaning?')

const cotton = buildValueOfferCopy(offerContextFromConfig({
  ...sample,
  slug: 'cotton-salvage-wagoner-ok',
  templateId: 'cotton-salvage-v1',
  business: { name: 'Cotton Salvage', city: 'Wagoner', state: 'OK', phone: '9184024000' },
  services: [{ name: 'Wheels', description: '' }],
} as PreviewConfig))
assert.equal(cotton.searchQuery, 'salvage yard near me')
assert.equal(cotton.request, 'I need a driver-side mirror for a 2016 Ford F-150.')
assert.equal(cotton.missedText, 'Hey! Thanks for calling Cotton Salvage. Sorry we missed you. What vehicle and part are you looking for?')
assert.equal(cotton.pick?.part, 'mirror-l')
assert.equal(/\$|price|month|99|in stock|inventory|guarantee/i.test(JSON.stringify(cotton)), false)
const whites = buildValueOfferCopy(offerContextFromConfig({
  ...sample,
  slug: 'whites-auto-shop-mill-creek-ok',
  templateId: 'whites-auto-shop-v1',
  business: { name: "White's Auto Shop", city: 'Mill Creek', state: 'OK', phone: '4052687402' },
  services: [{ name: 'Brakes', description: '' }],
} as PreviewConfig))
assert.equal(whites.searchQuery, 'mechanic in Mill Creek')
assert.equal(whites.missedText, "Hey! Thanks for calling White's Auto Shop. Sorry we missed you. What vehicle are you having trouble with?")
assert.equal(whites.missedReply, 'I have a 2017 Chevy Silverado. The check engine light came on and it’s running rough.')
assert.equal(whites.light?.id, 'check-engine')
assert.equal(/\$|price|month|99|guarantee/i.test(JSON.stringify(whites)), false)
// Everyone else keeps the standard demo.
assert.equal(copy.light || jimsCopy.light || cotton.light, undefined)
assert.equal(copy.pick || copy.siteCta || copy.inbox || jimsCopy.pick || jimsCopy.siteCta, undefined)

console.log('value-offer tests passed')
