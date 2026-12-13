import assert from 'node:assert/strict'
import { applyPreviewDefaults } from './helpers'
import {
  CLEAN_CATEGORIES,
  CLEAN_GOOGLE_CATEGORIES,
  CLEAN_GOOGLE_CATEGORY_LABELS,
  cleanCategoryFromText,
  cleanServiceSpecFor,
  resolveCleanPresentation,
} from './clean-presentation'
import type { PreviewConfig } from './types'

function preview(services: string[], googleCategory?: string, name = 'Bright Side Co', mode: PreviewConfig['mode'] = 'preview'): PreviewConfig {
  return applyPreviewDefaults({
    slug: 'fixture',
    niche: 'cleaning',
    templateId: 'cleaning-v2',
    mode,
    business: { name, city: 'Austin', state: 'TX', phone: '+1 512-555-0199' },
    offer: { shortText: 'Free quote' },
    services: services.map((service) => ({ name: service, description: '' })),
    areasServed: ['Austin', 'Round Rock'],
    googleBusinessProfile: googleCategory ? { primaryCategory: googleCategory } : undefined,
  })
}

assert.equal(CLEAN_GOOGLE_CATEGORY_LABELS.length, 35, 'all 35 Google cleaning categories are covered')
for (const category of CLEAN_CATEGORIES) {
  for (const label of CLEAN_GOOGLE_CATEGORIES[category]) {
    assert.equal(cleanCategoryFromText(label), category, `${label} maps to ${category}`)
    const presentation = resolveCleanPresentation(preview([], label))
    assert.equal(presentation.category, category, `${label} drives the template category`)
    assert.ok(presentation.services.length >= 1, `${label} always has a service card`)
    assert.ok(presentation.issues.length >= 2, `${label} has an issue picker`)
    assert.ok(presentation.wizard.sizes.length >= 3 && presentation.wizard.times.length >= 3, `${label} wizard has options`)
  }
}

const expectations: Array<[string, string]> = [
  ['Recurring House Cleaning', 'house'],
  ['Deep Cleaning', 'deep'],
  ['Move-Out Cleaning', 'move'],
  ['Airbnb Turnover Cleaning', 'rental'],
  ['Post-Construction Cleanup', 'construction'],
  ['Office Cleaning', 'commercial'],
  ['Floor Stripping & Waxing', 'commercial'],
  ['Carpet Cleaning', 'carpet'],
  ['Pet Stain Removal', 'carpet'],
  ['Sofa & Sectional Cleaning', 'upholstery'],
  ['Leather Sofa Cleaning', 'leather'],
  ['Tile & Grout Cleaning', 'tile'],
  ['Hardwood Floor Refinishing', 'floor'],
  ['Screen and Recoat', 'floor'],
  ['Driveway Pressure Washing', 'pressure'],
  ['Roof Soft Washing', 'pressure'],
  ['Residential Window Cleaning', 'window'],
  ['Gutter Cleaning', 'gutter'],
  ['Graffiti Removal', 'graffiti'],
  ['Air Duct Cleaning', 'air-duct'],
  ['Dryer Vent Cleaning', 'dryer-vent'],
  ['Chimney Sweep', 'chimney'],
  ['Fireplace Inspection', 'chimney'],
  ['Water Damage Restoration', 'water-damage'],
  ['Mold Remediation', 'water-damage'],
  ['Smoke Odor Removal', 'fire-damage'],
  ['Brick Facade Restoration', 'building'],
  ['Soda Blasting', 'blast'],
  ['Water Tank Cleaning', 'tank'],
  ['Junk Removal', 'junk'],
  ['Hot Tub Removal', 'junk'],
  ['Weekly Pool Service', 'pool'],
  ['Dry Cleaning & Alterations', 'dry-clean'],
  ['Wash & Fold', 'laundry'],
  ['Coin Laundry', 'laundromat'],
  ['Full Interior Detail', 'detailing'],
  ['Headlight Restoration', 'detailing'],
  ['Express Car Wash', 'car-wash'],
  ['Boat Hull and Deck Wash', 'boat'],
]
for (const [service, key] of expectations) {
  assert.equal(cleanServiceSpecFor(service)?.key, key, `${service} should map to ${key}`)
}

const house = resolveCleanPresentation(preview(['House Cleaning', 'Deep Cleaning', 'Move-Out Cleaning'], 'House cleaning service'))
assert.equal(house.headline, 'House Cleaning in Austin')
assert.equal(new Set(house.services.map((service) => service.image)).size, 3, 'service photos are unique')
assert.ok(house.reviews.every((review) => review.kind === 'illustrative'), 'fallback reviews are labeled examples')
assert.equal(house.reviewsAreGenuine, false)
assert.equal(house.beforeAfter?.genuine, false, 'preview shows an example before/after')

const live = resolveCleanPresentation(preview(['House Cleaning'], 'House cleaning service', 'Bright Side Co', 'production'))
assert.equal(live.beforeAfter, undefined, 'production hides the example before/after')

const generic = resolveCleanPresentation(preview(['Residential Window Cleaning', 'Pressure Washing'], 'Cleaning service', 'Mako Bros Window Cleaning'))
assert.equal(generic.category, 'window-cleaning', 'generic Google label defers to the business name')

const duct = resolveCleanPresentation(preview(['Air Duct Cleaning', 'Dryer Vent Cleaning'], undefined, 'Fresh Air Pros'))
assert.equal(duct.category, 'air-duct-cleaning', 'category inferred from services')
assert.ok(duct.heroImage.includes('6471914'))

const odd = resolveCleanPresentation(preview(['Annual Service Plan'], 'Chimney sweep'))
assert.equal(odd.services[0].key, 'chimney', 'unknown services fall back to the category photo')

const laundromat = resolveCleanPresentation(preview(['Self-Service Washers', 'Wash & Fold'], 'Laundromat'))
assert.equal(laundromat.visit, 'shop')
assert.equal(laundromat.wizardKind, 'laundry')

const supplied = resolveCleanPresentation({
  ...preview(['Carpet Cleaning'], 'Carpet cleaning service'),
  sampleReviews: [{ name: 'Ana P.', text: 'Great job on our carpets.', stars: 5, kind: 'genuine', source: 'google' }],
})
assert.equal(supplied.reviewsAreGenuine, true)
assert.equal(supplied.reviews.length, 1)

console.log('clean-presentation tests passed')
