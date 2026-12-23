import assert from 'node:assert/strict'
import { checkPreviewFit, checkTemplateFit } from './template-fit'

const deDescription =
  'D&E Equipment Repair LLC, Gladewater, TX. 235 Greenleaf St, Gladewater, TX 75647. Phone +1 (903) 316-1996. 4.9 stars, 35 Google reviews, BBB A+. Heavy-duty equipment repair, diesel engine repair, mobile mechanical repair, truck repair, agricultural equipment, excavators, skid steers, tractors.'
const deServices = [
  'Heavy-Duty Equipment Repair',
  'Diesel Engine Repair',
  'Mobile Mechanical Repair',
  'Truck Repair',
  'Agricultural & Farm Equipment Repair',
  'Hydraulic System Repair',
]

const errors = (fit: ReturnType<typeof checkTemplateFit>) => fit.issues.filter((issue) => issue.level === 'error')
const familyWarnings = (fit: ReturnType<typeof checkTemplateFit>) => fit.issues.filter((issue) => issue.fixTemplateId)

// The incident: equipment repair prospect generated on a cleaning template.
const deOnCleaning = checkTemplateFit({
  templateId: 'cleaning-v2',
  businessName: 'D&E Equipment Repair LLC',
  gbpCategory: 'Heavy-Duty Equipment and Diesel Engine Repair',
  services: deServices,
  description: deDescription,
  city: 'Gladewater',
  phone: '+1 (903) 316-1996',
  placeId: 'ChIJ52sV7ZEINoYRSsVx9tV5Oyw',
})
assert.equal(deOnCleaning.detectedFamily, 'heavy')
assert.equal(errors(deOnCleaning)[0]?.fixTemplateId, 'heavy-equipment-v1')

const deOnHeavy = checkTemplateFit({ ...deOnCleaningInput(), templateId: 'heavy-equipment-v1' })
assert.equal(deOnHeavy.issues.length, 0, JSON.stringify(deOnHeavy.issues))

const fussellFamily = checkTemplateFit({
  templateId: 'ag-equipment-v1',
  businessName: 'Fussell Large Ag LLC',
  gbpCategory: 'Mechanic',
  services: ['Agricultural equipment repair', 'Tractor diagnostics and repair', 'Hydraulic system troubleshooting'],
})
assert.equal(fussellFamily.detectedFamily, 'ag-equipment')
assert.equal(fussellFamily.issues.length, 0, JSON.stringify(fussellFamily.issues))

const northShoreFamily = checkTemplateFit({
  templateId: 'auto-dealer-v1',
  businessName: 'North Shore Wholesale',
  gbpCategory: 'Used car dealer',
  services: ['Used vehicle sales', 'Commercial truck sales', 'Automotive brokerage', 'General automotive repair'],
})
assert.equal(northShoreFamily.detectedFamily, 'auto-dealer')
assert.equal(northShoreFamily.issues.length, 0, JSON.stringify(northShoreFamily.issues))

const vinceEdFamily = checkTemplateFit({
  templateId: 'machine-shop-v1',
  businessName: 'Vince Ed Automotive Repair Service',
  gbpCategory: 'Machine shop',
  services: ['Engine diagnostics and repair', 'Engine rebuilding', 'Automotive machine shop services', 'Transmission diagnostics and repair'],
})
assert.equal(vinceEdFamily.detectedFamily, 'machine-shop')
assert.equal(vinceEdFamily.issues.length, 0, JSON.stringify(vinceEdFamily.issues))

const twoLFamily = checkTemplateFit({
  templateId: '2l-motorsports-v1',
  businessName: '2L Motorsports',
  gbpCategory: 'ATV repair shop',
  services: ['ATV repair and maintenance', 'UTV and side-by-side repair', 'Engine diagnostics and troubleshooting'],
})
assert.equal(twoLFamily.detectedFamily, '2l-motorsports')
assert.equal(twoLFamily.issues.length, 0, JSON.stringify(twoLFamily.issues))

const discountHubFamily = checkTemplateFit({
  templateId: 'discount-auto-hub-v1',
  businessName: 'Discount Auto Hub',
  gbpCategory: 'Auto body shop',
  services: ['Auto body repair', 'Collision damage repairs', 'Dent and scratch repair'],
})
assert.equal(discountHubFamily.detectedFamily, 'discount-auto-hub')
assert.equal(discountHubFamily.issues.length, 0, JSON.stringify(discountHubFamily.issues))

const doctorsFamily = checkTemplateFit({
  templateId: 'doctors-collision-v1',
  businessName: 'Doctors Collision',
  gbpCategory: 'Automotive Repair Shop',
  services: ['Automotive collision repair', 'Auto body repair', 'Automotive painting and refinishing'],
})
assert.equal(doctorsFamily.detectedFamily, 'doctors-collision')
assert.equal(doctorsFamily.issues.length, 0, JSON.stringify(doctorsFamily.issues))

const gremillionFamily = checkTemplateFit({
  templateId: 'gremillion-v1',
  businessName: 'Gremillion Auto & Metal Fabrications',
  gbpCategory: 'Automotive Repair Shop',
  services: ['General mechanical repairs', 'Welding project inquiries', 'Custom metalwork inquiries'],
})
assert.equal(gremillionFamily.detectedFamily, 'gremillion')
assert.equal(gremillionFamily.issues.length, 0, JSON.stringify(gremillionFamily.issues))

const hawgFarmFamily = checkTemplateFit({
  templateId: 'hawg-farm-v1',
  businessName: "Wild Child's Hawg Farm",
  gbpCategory: 'Mechanic',
  services: ['General automotive repairs', 'Motorcycle repairs and parts', 'ATV and four-wheeler repairs', 'Used automotive parts', 'Used tires'],
})
assert.equal(hawgFarmFamily.detectedFamily, 'hawg-farm')
assert.equal(hawgFarmFamily.issues.length, 0, JSON.stringify(hawgFarmFamily.issues))

// Description-only check before AI generation (step 1 of the ops form).
const step1 = checkTemplateFit({ templateId: 'cleaning-v2', description: deDescription })
assert.equal(errors(step1).length, 1)

// Live mismatch: auto repair shop rendered with cleaning-v2.
const autoOnCleaning = checkPreviewFit({
  templateId: 'cleaning-v2',
  business: { name: "Don't Stress Call Meche NBA Auto Sales and Repair" },
  googleBusinessProfile: { primaryCategory: 'Auto repair shop' },
  services: [{ name: 'General Automotive Repair' }, { name: 'Engine Diagnostics' }],
})
assert.equal(autoOnCleaning.detectedFamily, 'auto')
assert.equal(errors(autoOnCleaning)[0]?.fixTemplateId, 'auto-repair-v1')

// Legitimate businesses must not get family warnings.
const legit: Array<[string, Parameters<typeof checkPreviewFit>[0]]> = [
  ['diesel shop', { templateId: 'auto-repair-v1', business: { name: 'Michell Diesel Repair' }, googleBusinessProfile: { primaryCategory: 'Diesel engine repair service' }, services: ['Diesel Engine Repair', 'General Mechanical Repairs'] }],
  ['mobile mechanic', { templateId: 'auto-repair-v1', business: { name: "Joe's Mobile Mechanic" }, googleBusinessProfile: { primaryCategory: 'Mechanic' }, services: ['Mobile brake repair', 'Check engine diagnostics', 'Battery replacement'] }],
  ['house cleaner', { templateId: 'cleaning-v2', business: { name: "Hannah's Cleaning Services" }, googleBusinessProfile: { primaryCategory: 'House cleaning service' }, services: ['Residential House Cleaning', 'Janitorial Services'] }],
  ['fleet pressure washer', { templateId: 'cleaning-v2', business: { name: 'Fleet Wash Pros' }, googleBusinessProfile: { primaryCategory: 'Pressure washing service' }, services: ['Fleet washing', 'Heavy equipment washing', 'Pressure washing'] }],
  ['car detailer', { templateId: 'cleaning-v2', business: { name: 'Texas Luxury Detailing' }, googleBusinessProfile: { primaryCategory: 'Car detailing service' }, services: ['Ceramic coating', 'Full detail package', 'Engine bay detailing'] }],
  ['window cleaner, generic category', { templateId: 'cleaning-v2', business: { name: 'Crystal Clear Windows' }, googleBusinessProfile: { primaryCategory: 'Cleaning service' }, services: ['Window cleaning', 'Gutter cleaning', 'Screen repair'] }],
]
for (const [label, config] of legit) {
  const fit = checkPreviewFit(config)
  assert.equal(familyWarnings(fit).length, 0, `${label}: ${JSON.stringify(fit.issues)}`)
  assert.equal(errors(fit).length, 0, label)
}

// Legacy cleaning-v1 has exterior/window/carpet/duct variants, so those stay quiet...
const pressureOnV1 = checkPreviewFit({
  templateId: 'universal-v1',
  business: { name: 'Value Power Cleaning LLC' },
  services: ['Residential Pressure Washing', 'House Washing', 'Driveway Cleaning'],
})
assert.equal(pressureOnV1.issues.length, 0, JSON.stringify(pressureOnV1.issues))

// ...but categories it has no variant for get a soft suggestion only.
const detailerOnV1 = checkPreviewFit({
  templateId: 'universal-v1',
  business: { name: 'Texas Luxury Detailing' },
  services: ['Ceramic Maintenance', 'Full Detail Package'],
})
assert.equal(errors(detailerOnV1).length, 0)
assert.equal(familyWarnings(detailerOnV1)[0]?.fixTemplateId, 'cleaning-v2')

// cleaning-v2 presenting as house cleaning while services are exterior.
const exteriorAsHouse = checkPreviewFit({
  templateId: 'cleaning-v2',
  business: { name: 'Smith Services' },
  googleBusinessProfile: { primaryCategory: 'House cleaning service' },
  services: ['Pressure washing', 'Gutter cleaning', 'Roof soft washing'],
})
assert.ok(exteriorAsHouse.issues.some((issue) => issue.fixGbpCategory), JSON.stringify(exteriorAsHouse.issues))

// Identity checks flag AI drift from the pasted facts.
const drift = checkTemplateFit({ ...deOnCleaningInput(), templateId: 'heavy-equipment-v1', businessName: 'D and E Repair Services', phone: '+1 903-555-0100' })
assert.equal(drift.issues.filter((issue) => /Business name|Phone/.test(issue.message)).length, 2)

function deOnCleaningInput() {
  return {
    templateId: 'cleaning-v2',
    businessName: 'D&E Equipment Repair LLC',
    gbpCategory: 'Heavy-Duty Equipment and Diesel Engine Repair',
    services: deServices,
    description: deDescription,
    city: 'Gladewater',
    phone: '+1 (903) 316-1996',
    placeId: 'ChIJ52sV7ZEINoYRSsVx9tV5Oyw',
  }
}

console.log('template-fit: all checks passed')
