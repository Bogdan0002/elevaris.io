import assert from 'node:assert/strict'
import type { PreviewConfig } from './types'
import { parseHours, resolveTirePresentation, tireServiceSpecFor } from './tire-presentation'
import { checkTemplateFit } from './template-fit'

const cases: Array<[string, string]> = [
  ['New Tire Sales', 'new'],
  ['Used Tire Sales', 'used'],
  ['Aftermarket Wheels & Rims', 'wheels'],
  ['Custom Wheel Upgrades', 'custom'],
  ['Tire Mounting & Installation', 'mounting'],
  ['Tire Balancing', 'balancing'],
  ['Wheel Balancing', 'balancing'],
  ['Tire Rotation', 'rotation'],
  ['Flat Tire Repair', 'flat'],
  ['Tire Puncture Repair & Patching', 'flat'],
  ['Brake Services', 'brakes'],
  ['Wheel Alignment', 'alignment'],
  ['Tire & Wheel Packages', 'packages'],
  ['TPMS Service', 'tpms'],
]
for (const [name, key] of cases) assert.equal(tireServiceSpecFor(name).key, key, name)

const hours = parseHours('Monday–Saturday 8 AM–7 PM, Sunday 9 AM–6 PM')
assert.ok(hours)
assert.equal(hours!.length, 7)
assert.equal(hours![0].label, 'Monday')
assert.equal(hours![0].hours, '8 AM – 7 PM')
assert.equal(hours![6].hours, '9 AM – 6 PM')
assert.equal(parseHours('Mon-Fri 7:30am-6pm; Sat 8am-2pm; Sun closed')![5].hours, '8 AM – 2 PM')
assert.equal(parseHours('By appointment'), null)
assert.equal(parseHours('Monday–Friday, 9 AM–5 PM')![0].hours, '9 AM – 5 PM')
assert.equal(parseHours('Monday–Saturday, 7 AM–6 PM. Sunday closed.')![6].hours, 'closed')
assert.equal(parseHours('Open 24 hours, Monday through Sunday.')![3].hours, 'Open 24 hours')
assert.equal(parseHours('Open 24/7, Monday through Sunday')![6].hours, 'Open 24 hours')
assert.equal(parseHours('Monday–Friday and Sunday, 10 AM–10 PM. Saturday closed.'), null)

const base = {
  slug: 'test',
  niche: 'auto-repair',
  templateId: 'tire-wheel-v1',
  business: { name: 'Sulphur Tires and Wheels', city: 'Sulphur', state: 'LA', phone: '+1 337-313-3562', address: '136 S Cities Service Hwy, Sulphur, LA 70663' },
  placeId: 'ChIJyVPgQQCPO4YROjOKuQk1wWI',
  offer: { shortText: 'Same-day installation options available' },
  branding: {},
  areasServed: ['Sulphur', 'Lake Charles'],
  hours: 'Monday–Saturday 8 AM–7 PM, Sunday 9 AM–6 PM',
  services: ['New Tires', 'Used Tires', 'Aftermarket Wheels & Rims', 'Flat Tire Repair', 'Brake Service'].map((name) => ({ name, description: '' })),
} as unknown as PreviewConfig

const full = resolveTirePresentation(base)
assert.deepEqual(full.offers, { new: true, used: true, wheels: true, packages: true, brakes: true, trailer: false, sameDay: true })
assert.ok(full.quoteOptions.includes('brakes') && full.quoteOptions.includes('packages') && full.quoteOptions.includes('used'))
assert.ok(full.openEveryDay)
assert.ok(full.reviewUrl?.includes('ChIJyVPgQQCPO4YROjOKuQk1wWI'))
assert.ok(full.quickMatches.some((match) => match.id === 'brakes'))

// A plain tire repair shop must not advertise wheels, used tires, brakes or same-day installs it never claimed.
const basic = resolveTirePresentation({ ...base, offer: { shortText: '' }, hours: undefined, services: [{ name: 'Flat Tire Repair', description: '' }, { name: 'Tire Rotation', description: '' }] })
assert.deepEqual(basic.offers, { new: true, used: false, wheels: false, packages: false, brakes: false, trailer: false, sameDay: false })
assert.ok(!basic.quoteOptions.includes('brakes') && !basic.quoteOptions.includes('wheels') && !basic.quoteOptions.includes('used'))
assert.ok(!basic.quickMatches.some((match) => match.id === 'upgrade' || match.id === 'brakes'))
assert.equal(basic.openEveryDay, false)

const sulphurFit = checkTemplateFit({
  templateId: 'tire-wheel-v1',
  businessName: 'Sulphur Tires and Wheels',
  gbpCategory: 'Tire shop',
  services: ['New Tires', 'Used Tires', 'Aftermarket Wheels & Rims', 'Tire Mounting & Balancing', 'Flat Tire Repair', 'Brake Service'],
})
assert.equal(sulphurFit.detectedFamily, 'tire')
assert.equal(sulphurFit.issues.length, 0)

const sulphurOnCleaning = checkTemplateFit({ templateId: 'cleaning-v2', businessName: 'Sulphur Tires and Wheels', gbpCategory: 'Tire shop', services: ['New Tires', 'Used Tires'] })
assert.equal(sulphurOnCleaning.issues[0]?.level, 'error')
assert.equal(sulphurOnCleaning.issues[0]?.fixTemplateId, 'tire-wheel-v1')

const sulphurOnAuto = checkTemplateFit({ templateId: 'auto-repair-v1', businessName: 'Sulphur Tires and Wheels', gbpCategory: 'Tire shop', services: ['New Tires', 'Custom Wheels'] })
assert.equal(sulphurOnAuto.issues[0]?.level, 'warning')
assert.equal(sulphurOnAuto.issues[0]?.fixTemplateId, 'tire-wheel-v1')

// A mechanic that also rotates and aligns tires stays on the auto repair template.
const mechanic = checkTemplateFit({ templateId: 'auto-repair-v1', businessName: 'Ace Auto Repair', gbpCategory: 'Auto repair shop', services: ['Brake Repair', 'Oil Change', 'Tire Rotation', 'Wheel Alignment', 'Check Engine Diagnostics'] })
assert.equal(mechanic.detectedFamily, 'auto')
assert.equal(mechanic.issues.length, 0)

// Trailer tires unlock the trailer finder card and size example.
assert.equal(resolveTirePresentation({ ...base, services: [{ name: 'Trailer Tires', description: '' }] }).offers.trailer, true)

console.log('tire-presentation tests passed')