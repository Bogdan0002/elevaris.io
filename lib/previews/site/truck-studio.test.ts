import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, factory, featured, geometry, ground, lifts, paints, quoteValues, tires, wheels } from '../../../components/templates/specialty/v1/truck/build'
import { offerContextFromConfig } from '../offer-context'
import { previewConfigSchema } from '../schema'
import { dieselRegions } from '../specialty/diesel-regions'
import { buildValueOfferCopy } from '../value-offer'
import { buildPreviewConfig } from './build'
import { profileFor } from './compile'
import { previewFileSchema } from './spec'
import { tradePreset } from './trades'

const file = previewFileSchema.parse(JSON.parse(readFileSync(new URL('../../../previews/jdt-performance.json', import.meta.url), 'utf8')))
const preview = buildPreviewConfig(file)
assert.deepEqual(previewConfigSchema.parse(preview).site?.truckStudio, file.truckStudio)
const profile = profileFor(preview)!
assert.equal(profile.favicon, file.truckStudio?.emblem)
assert.equal(profile.services.length, 6)
assert.equal(profile.quickMatch.items.length, 4)
for (const item of [...profile.services, ...profile.quickMatch.items]) {
  assert.ok(profile.quote.options.some(option => option.key === item.option), item.option)
  const target = item.symptoms
  if (!target?.region) continue
  const area = dieselRegions.find(region => region.id === target.region)
  assert.ok(area, target.region)
  if (target.symptom) assert.ok(area.symptoms.some(symptom => symptom.id === target.symptom))
  if (target.when) assert.ok(profile.quote.fields.find(field => field.key === 'when')?.options?.includes(target.when))
}
assert.equal(tradePreset('diesel').profile.quote.fields.some(field => field.key === 'concept'), false)
const demo = buildValueOfferCopy(offerContextFromConfig(preview))
assert.equal(demo.truck, true)
assert.equal(demo.missedReply, file.demo.reply)
assert.ok(demo.missedText.endsWith(file.demo.question))
assert.equal(describe(factory).Suspension, 'Stock')
assert.equal(describe(featured).Suspension, '4-inch lift concept')
for (const tire of tires.keys()) {
  let front = Infinity
  for (const lift of lifts.keys()) {
    const { hub, radius, travel, angle } = geometry({ ...factory, tire, lift })
    assert.equal(hub + radius, ground)
    assert.ok(hub - travel[0] < front, 'front rises at each step')
    front = hub - travel[0]
    if (lift > 0) assert.equal(Math.abs(angle), 0)
    for (const paint of paints.keys()) for (const wheel of wheels.keys()) {
      const build = { tire, lift, wheel, paint }
      const { make, model, concept } = quoteValues(build)
      const { Vehicle, ...selected } = describe(build)
      assert.equal(make + ' ' + model, Vehicle)
      for (const choice of Object.values(selected)) assert.ok(concept.includes(choice))
    }
  }
}
console.log('Truck studio checks passed for all 300 builds')
