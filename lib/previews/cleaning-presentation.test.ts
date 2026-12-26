import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { applyPreviewDefaults } from './helpers'
import { previewSafeCopy, resolveCleaningPresentation } from './cleaning-presentation'
import type { PreviewConfig, ServiceItem } from './types'

function preview(input: {
  name: string
  services: string[]
  reviews?: PreviewConfig['sampleReviews']
  city?: string
}): PreviewConfig {
  return applyPreviewDefaults({
    slug: 'fixture',
    niche: 'cleaning',
    templateId: 'cleaning-v1',
    mode: 'preview',
    business: {
      name: input.name,
      city: input.city || 'Austin',
      state: 'TX',
      phone: '+1 512-555-0199',
    },
    offer: { shortText: 'Request a free quote' },
    services: input.services.map((name): ServiceItem => ({ name, description: `${name} for local customers.` })),
    areasServed: ['Austin', 'Round Rock'],
    sampleReviews: input.reviews,
  })
}

const fixtures = [
  {
    name: 'Bright Home Cleaning',
    services: ['Recurring House Cleaning', 'Deep Cleaning', 'Move-Out Cleaning'],
    category: 'residential-cleaning',
    phrase: 'house cleaning',
  },
  {
    name: 'Northside Janitorial',
    services: ['Office Cleaning', 'Restroom Sanitation', 'Floor Care'],
    category: 'commercial-janitorial',
    phrase: 'office cleaning',
  },
  {
    name: 'Mako Bros Window Cleaning',
    services: ['Residential Window Cleaning', 'Pressure Washing', 'Storefront Glass'],
    category: 'window-cleaning',
    phrase: 'residential window cleaning',
  },
  {
    name: 'Clear Path Pressure Washing',
    services: ['Pressure Washing', 'Soft Washing', 'Driveway Cleaning'],
    category: 'exterior-cleaning',
    phrase: 'pressure washing',
  },
  {
    name: 'Ridge Line Roof Cleaning',
    services: ['Roof Cleaning', 'Gutter Cleaning'],
    category: 'exterior-cleaning',
    phrase: 'roof cleaning',
  },
  {
    name: 'Soft Step Carpet Cleaning',
    services: ['Carpet Cleaning', 'Upholstery Cleaning'],
    category: 'carpet-upholstery',
    phrase: 'carpet cleaning',
  },
  {
    name: 'Home and Exterior Cleaning Co',
    services: ['House Cleaning', 'Pressure Washing'],
    category: 'exterior-cleaning',
    phrase: 'house cleaning',
  },
  {
    name: 'Quiet Broom Cleaning',
    services: ['House Cleaning'],
    category: 'residential-cleaning',
    phrase: 'house cleaning',
  },
]

for (const fixture of fixtures) {
  const config = preview(fixture)
  const presentation = resolveCleaningPresentation(config)
  assert.equal(presentation.profile.primaryCategory, fixture.category, fixture.name)
  assert.equal(presentation.servicePhrase, fixture.phrase, fixture.name)
  assert.ok(presentation.reviews.length >= 3, fixture.name)
  assert.equal(presentation.reviewsAreGenuine, false, fixture.name)
  assert.equal(presentation.sections.reviews, true, fixture.name)
  assert.equal(presentation.headline.toLowerCase().includes('services services'), false, fixture.name)
  assert.equal(`${presentation.servicePhrase} services`.includes('services services'), false)
  assert.equal(presentation.aboutParagraphs.length, 2, fixture.name)
  assert.ok(presentation.bookingOptions.length > 0, fixture.name)
  assert.ok(presentation.heroImage.includes('pexels'), fixture.name)
  assert.ok(presentation.surfaces.length >= 4, fixture.name)
  assert.ok(presentation.gallery.every((item) => item.image), fixture.name)
  assert.equal(presentation.stats.some((stat) => /insured|guarantee|customers/i.test(stat.label)), false)
}

const legacy = applyPreviewDefaults({
  slug: 'legacy-review',
  niche: 'cleaning',
  templateId: 'cleaning-v1',
  business: { name: 'Legacy Cleaners', city: 'Dallas', state: 'TX', phone: '+1 214-555-0100' },
  services: [{ name: 'Air Duct Cleaning', description: 'Clean supply and return ducts.' }],
  areasServed: ['Dallas'],
  sampleReviews: [{ name: 'Pat Lee', text: 'They cleaned the ducts.', stars: 5 }],
})
assert.equal(legacy.sampleReviews?.[0].kind, 'illustrative')
assert.equal(legacy.sampleReviews?.[0].verified, false)
assert.equal(legacy.sampleReviews?.[0].source, 'unknown')
const duct = resolveCleaningPresentation(legacy)
assert.equal(duct.variant, 'air-duct')
assert.equal(duct.reviewsAreGenuine, false)
assert.match(duct.headline.toLowerCase(), /duct/)

const cardona = applyPreviewDefaults({
  slug: 'cardona-fixture',
  niche: 'cleaning',
  templateId: 'cleaning-v1',
  mode: 'preview',
  business: { name: "J's Cardona Vent Hood Specialist", city: 'Dallas', state: 'TX', phone: '+1 214-555-0100' },
  hero: { headline: 'Professional Vent Hood Power Washing', subheadline: 'Specialized cleaning for commercial kitchens. Fire code compliant. Fast turnaround.', ctaText: 'Get Free Quote' },
  about: { story: 'We maintain fire code compliance while minimizing downtime for restaurants.' },
  services: [
    { name: 'Vent Hood Power Washing', description: 'Professional power washing for restaurant vent hoods.', features: ['Fire code compliant', 'Same-day service available'] },
    { name: 'Exhaust System Cleaning', description: 'Deep cleaning of exhaust systems.' },
    { name: 'Grease Trap Cleaning', description: 'Grease trap cleaning requests.' },
  ],
  areasServed: ['Dallas'],
})
const kitchen = resolveCleaningPresentation(cardona)
assert.equal(kitchen.variant, 'kitchen-exhaust')
assert.equal(kitchen.surfaces.some((surface) => /driveway|siding/i.test(surface.label)), false)
assert.equal(kitchen.surfaces.some((surface) => /vent hood/i.test(surface.label)), true)
assert.equal(/driveway|siding/i.test(kitchen.contactHeadline), false)
assert.equal(/fire code|fast turnaround/i.test(kitchen.subheadline), false)
assert.equal(kitchen.aboutParagraphs.some((paragraph) => /fire code/i.test(paragraph)), false)
assert.match(kitchen.heroImage, /pexels/)

const detailing = resolveCleaningPresentation(preview({
  name: 'Texas Luxury Detailing',
  services: ['Ceramic coating', 'Full detail package', 'Interior detailing'],
  city: 'San Antonio',
}))
assert.equal(detailing.variant, 'detailing')
assert.equal(/house cleaning|homes and businesses|your property/i.test(detailing.aboutHeadline + detailing.aboutParagraphs.join(' ')), false)
assert.match(detailing.quoteHeadline, /Need (a|an) /)
assert.equal(detailing.surfaces.some((surface) => /interior/i.test(surface.label)), true)

const mixedDetailing = applyPreviewDefaults({
  slug: 'details-fixture',
  niche: 'cleaning',
  templateId: 'cleaning-v1',
  mode: 'preview',
  business: { name: 'In The Details Auto Spa', city: 'Allison Park', state: 'PA', phone: '+1 412-555-0100' },
  googleBusinessProfile: { placeId: 'fixture', primaryCategory: 'Auto detailing service' },
  services: [
    { name: 'Auto Detailing Service', description: 'Detailing requests.' },
    { name: 'Commercial Cleaning', description: 'Leftover cleaning listing.' },
    { name: 'Deep Cleaning', description: 'Leftover cleaning listing.' },
    { name: 'Move-in/Move-out Cleaning', description: 'Leftover cleaning listing.' },
  ],
  areasServed: ['Allison Park'],
})
assert.equal(mixedDetailing.services.some((service) => /commercial cleaning|deep cleaning|move-in/i.test(typeof service === 'string' ? service : service.name)), false)
assert.equal(mixedDetailing.services.some((service) => /detailing/i.test(typeof service === 'string' ? service : service.name)), true)
assert.equal(previewSafeCopy('Reduces fire risk', 'Send the job details', 'preview'), 'Send the job details')

const lawn = resolveCleaningPresentation(applyPreviewDefaults({
  slug: 'lawn-fixture',
  niche: 'cleaning',
  templateId: 'cleaning-v1',
  mode: 'preview',
  business: { name: "Frick's Total Lawn Care & Landscaping", city: 'Elkhart', state: 'IN', phone: '+1 574-555-0100' },
  cleaningProfile: { primaryCategory: 'exterior-cleaning', secondaryCategories: [], audience: 'residential', environment: 'exterior', assetCollection: 'exterior-cleaning', serviceModel: 'project' },
  googleBusinessProfile: { placeId: 'fixture', primaryCategory: 'Lawn Care, Landscaping & Gutter Cleaning' },
  services: [
    { name: 'Residential Lawn Mowing', description: 'Routine mowing.' },
    { name: 'Landscaping and Landscape Maintenance', description: 'Landscape maintenance.' },
    { name: 'Gutter Cleaning and Debris Removal', description: 'Gutter cleaning.' },
  ],
  areasServed: ['Elkhart'],
}))
assert.equal(lawn.variant, 'lawn')
assert.equal(/house cleaning|driveway|siding/i.test(lawn.headline + lawn.aboutHeadline + lawn.contactHeadline), false)
assert.equal(lawn.surfaces.some((surface) => /mowing|lawn/i.test(surface.label)), true)
assert.match(lawn.heroImage, /pexels/)

const meche = applyPreviewDefaults({
  slug: 'meche-fixture',
  niche: 'cleaning',
  templateId: 'cleaning-v2',
  mode: 'preview',
  business: { name: "Don't Stress Call Meche Auto Sales and Repair", city: 'Church Point', state: 'LA', phone: '+1 337-555-0100' },
  cleaningProfile: { primaryCategory: 'residential-cleaning', secondaryCategories: [], audience: 'residential', environment: 'interior', assetCollection: 'residential-cleaning', serviceModel: 'recurring' },
  googleBusinessProfile: { placeId: 'fixture', primaryCategory: 'Auto repair shop' },
  services: [
    { name: 'General Automotive Repair', description: 'Repair inquiries.' },
    { name: 'Brake Repair', description: 'Brake inquiries.' },
  ],
  areasServed: ['Church Point'],
})
assert.equal(meche.templateId, 'auto-repair-v1')
assert.equal(meche.niche, 'auto-repair')

const generator = readFileSync(new URL('../ai/generateFromDescription.ts', import.meta.url), 'utf8')
assert.equal(generator.split('chat.completions.create').length - 1, 1)
assert.match(generator, /max_tokens: 1800/)
assert.equal(generator.includes('generateDefaultReviews'), false)

console.log('cleaning presentation fixtures passed')
