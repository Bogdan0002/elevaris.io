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

console.log('heavy presentation tests passed')
