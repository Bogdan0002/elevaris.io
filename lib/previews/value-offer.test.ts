import assert from 'node:assert/strict'
import { offerContextFromConfig } from './offer-context'
import { hashAttribution, offerUiVersion, offerVariantFor } from './offer-variant'
import { buildValueOfferCopy } from './value-offer'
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
assert.notEqual(offerUiVersion('a'), offerUiVersion('b'))
assert.equal(offerVariantFor('abc', 'b'), 'b')
assert.equal(offerVariantFor('abc', null, 'b'), 'b')
assert.equal(offerVariantFor('abc', 'a', 'b'), 'a')
assert.equal(typeof hashAttribution('abc'), 'number')
assert.match(copy.eyebrow, /Farside Auto Repair/)
assert.equal(copy.searchLabel, 'auto repair near me')
assert.match(copy.cardTitle, /What happens if you miss a call/)
assert.match(copy.slides[0].title, /Tahlequah/)
assert.match(copy.seoTitle, /auto repair in Tahlequah/)
assert.match(copy.seoNote, /not guaranteed/)
assert.match(copy.busyBody, /text/)
assert.match(copy.missedCallExample, /Farside Auto Repair/)
assert.match(copy.reviewRequestExample, /Google review/)
assert.match(copy.websiteBody, /Farside Auto Repair/)
assert.match(copy.appBody, /mobile app/)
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
assert.equal(jimsCopy.searchLabel, 'collision repair near me')
assert.match(jimsCopy.missedCallExample, /Jim's Collision/)
assert.match(jimsCopy.reviewRequestExample, /Jim's Collision/)

const eastEnd = offerContextFromConfig({
  ...sample,
  slug: 'east-end-muffler-richmond-va',
  templateId: 'east-end-muffler-v1',
  business: { name: 'East End Muffler', city: 'Richmond', state: 'VA', phone: '8042189419' },
  services: [{ name: 'Muffler Repair and Replacement', description: '' }],
} as PreviewConfig)
const eastEndCopy = buildValueOfferCopy(eastEnd)
assert.equal(eastEndCopy.searchLabel, 'muffler repair near me')
assert.match(eastEndCopy.websiteBody, /East End Muffler/)

console.log('value-offer tests passed')
