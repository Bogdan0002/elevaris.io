import assert from 'node:assert/strict'
import { applyPreviewDefaults } from './helpers'
import { autoCategoryFromText, autoServiceSpecFor, resolveAutoPresentation } from './auto-presentation'
import type { PreviewConfig } from './types'

function preview(services: string[], googleCategory?: string, name = 'Ace Auto Repair'): PreviewConfig {
  return applyPreviewDefaults({
    slug: 'fixture',
    niche: 'auto-repair',
    templateId: 'auto-repair-v1',
    mode: 'preview',
    business: { name, city: 'Mesa', state: 'AZ', phone: '+1 480-555-0142' },
    offer: { shortText: 'Book online' },
    services: services.map((service) => ({ name: service, description: '' })),
    areasServed: ['Mesa', 'Gilbert'],
    googleBusinessProfile: googleCategory ? { primaryCategory: googleCategory } : undefined,
  })
}

const expectations: Array<[string, string]> = [
  ['Check Engine Light Diagnostics', 'diagnostics'],
  ['Brake Pads & Rotors', 'brakes'],
  ['Brake Fluid Flush', 'brakes'],
  ['Transmission Fluid Service', 'transmission'],
  ['Diesel Engine Repair', 'diesel'],
  ['AC Recharge', 'ac'],
  ['Coolant Flush', 'cooling'],
  ['Catalytic Converter Replacement', 'exhaust'],
  ['Wheel Alignment', 'alignment'],
  ['Tire Rotation & Balancing', 'tires'],
  ['Battery Replacement', 'electrical'],
  ['Oil Change', 'oil'],
  ['Collision Repair', 'body'],
  ['Spark Plug Tune-Up', 'maintenance'],
  ['Timing Belt Replacement', 'engine'],
  ['Windshield Wipers', 'body'],
]

for (const [service, key] of expectations) {
  assert.equal(autoServiceSpecFor(service).key, key, `${service} should map to ${key}`)
}

assert.equal(autoCategoryFromText('Mechanic'), 'auto-repair')
assert.equal(autoCategoryFromText('Car repair and maintenance service'), 'auto-repair')
assert.equal(autoCategoryFromText('Brake shop'), 'brake-shop')
assert.equal(autoCategoryFromText('Auto air conditioning service'), 'auto-ac')
assert.equal(autoCategoryFromText('Tire shop'), 'tire-shop')
assert.equal(autoCategoryFromText('Muffler shop'), 'muffler-shop')

const general = resolveAutoPresentation(preview(['Brake Repair', 'Oil Change', 'A/C Repair', 'Diagnostics']))
assert.equal(general.category, 'auto-repair')
assert.equal(general.headline, 'Auto Repair in Mesa')
assert.ok(general.symptoms.length >= 3, 'general shops get a symptom checker')
assert.equal(new Set(general.services.map((service) => service.image)).size, general.services.length, 'service photos are unique')
assert.ok(general.reviews.every((review) => review.kind === 'illustrative'), 'fallback reviews are labeled examples')
assert.equal(general.reviewsAreGenuine, false)

const brakeShop = resolveAutoPresentation(preview(['Brake Repair', 'Brake Inspection'], 'Brake shop'))
assert.equal(brakeShop.category, 'brake-shop')
assert.ok(brakeShop.heroImage.includes('3642618'), 'brake shop hero uses brake photo')
assert.equal(new Set(brakeShop.services.map((service) => service.image)).size, 2, 'duplicate keys get distinct photos')

const tireShop = resolveAutoPresentation(preview(['New Tires', 'Flat Repair', 'Tire Rotation'], undefined, 'Mesa Tire Pros'))
assert.equal(tireShop.category, 'tire-shop', 'category inferred from name')

console.log('auto-presentation tests passed')
