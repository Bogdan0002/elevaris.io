import assert from 'node:assert/strict'
import { applyPreviewDefaults } from './helpers'
import { heavyServiceSpecFor, resolveHeavyPresentation } from './heavy-presentation'

const expectations: Array<[string, string]> = [
  ['Heavy-Duty Equipment Repair', 'heavy'],
  ['Diesel Engine Repair', 'diesel'],
  ['Truck Repair', 'truck'],
  ['Agricultural & Farm Equipment Repair', 'agriculture'],
  ['Mobile Mechanical Repair', 'mobile'],
  ['Mechanical Diagnostics', 'diagnostics'],
  ['General Automotive Repair', 'automotive'],
  ['Construction Equipment Repair', 'construction'],
  ['Hydraulic System Diagnostics and Repair', 'hydraulic'],
  ['Excavator and Skid Steer Repairs', 'construction'],
  ['Tractor Repairs', 'agriculture'],
  ['Diesel Fuel System Diagnostics', 'fuel'],
  ['Electrical Troubleshooting', 'electrical'],
  ['Commercial Fleet Maintenance', 'maintenance'],
  ['Preventive Equipment Maintenance', 'maintenance'],
  ['Heavy-Duty Brake Repairs', 'brakes'],
  ['Cooling System Repairs', 'cooling'],
  ['On-Site Breakdown Assistance', 'mobile'],
  ['Welding', 'general'],
]
for (const [name, key] of expectations) {
  assert.equal(heavyServiceSpecFor(name).key, key, `${name} -> ${key}`)
}

const config = applyPreviewDefaults({
  slug: 'fixture',
  niche: 'auto-repair',
  templateId: 'heavy-equipment-v1',
  business: { name: 'Fixture Diesel', city: 'Tyler', state: 'TX', phone: '+1 903-555-0100' },
  offer: { shortText: 'Request a repair' },
  services: expectations.slice(0, 10).map(([name]) => ({ name, description: '' })),
  areasServed: ['Tyler', 'Longview'],
  sampleReviews: [{ name: 'Example', text: 'Illustrative only', stars: 5 }],
})
const presentation = resolveHeavyPresentation(config)
const images = presentation.services.map((service) => service.image)
assert.equal(new Set(images).size, images.length, 'service photos do not repeat')
assert.equal(presentation.reviews.length, 0, 'illustrative reviews are never shown as customer reviews')
assert.ok(presentation.hasMobile)
assert.equal(presentation.reviewUrl, undefined)

const claimed = resolveHeavyPresentation(applyPreviewDefaults({
  slug: 'claimed-fixture',
  niche: 'auto-repair',
  templateId: 'heavy-equipment-v1',
  mode: 'preview',
  business: { name: 'Claimed Diesel', city: 'Gladewater', state: 'TX', phone: '+1 903-555-0100' },
  offer: { shortText: 'Request a repair' },
  hero: { headline: 'Heavy Equipment. Serious Repairs. Less Downtime.', subheadline: 'Keep your machinery running.' },
  services: [{ name: 'Agricultural & Farm Equipment Repair', description: 'Tractors and farm machinery repaired so you never lose a season.' }],
  content: { whyUsReasons: [{ title: 'Accurate diagnostics', description: 'The real problem found the first time, without guesswork.', icon: 'Search' }] },
  areasServed: ['Gladewater'],
}))
assert.equal(/less downtime/i.test(claimed.headline), false)
assert.equal(/never lose a season/i.test(claimed.services[0]?.description || ''), false)
assert.equal(/without guesswork/i.test(claimed.themes[0]?.description || ''), false)

console.log('heavy presentation tests passed')
