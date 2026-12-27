import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { positions, presets } from '../../../components/templates/specialty/v1/rescue/wheels'
import { buildPreviewConfig, checkPreviewFile } from './build'
import { previewFileSchema } from './spec'
import { previewConfigSchema } from '../schema'
import { offerContextFromConfig } from '../offer-context'
import { buildValueOfferCopy } from '../value-offer'

const file = previewFileSchema.parse(JSON.parse(readFileSync(new URL('../../../previews/tilleys-tire-rescue.json', import.meta.url), 'utf8')))
assert.deepEqual(checkPreviewFile(file), [])
const config = buildPreviewConfig(file)
assert.equal(previewConfigSchema.parse(config).site?.tireRescue, true)
assert.match(buildValueOfferCopy(offerContextFromConfig(config)).searchQuery, /mobile tire repair New Cordell/)
for (const {topic} of [...file.services,...file.problems]) assert.ok(presets[topic])
for (const [vehicle,count,dual,total] of [
  ['Car / SUV',2,false,4], ['Pickup',2,true,6], ['Semi',3,true,10], ['Semi',2,false,4],
  ['Trailer',1,false,2], ['Trailer',2,true,8], ['Trailer',3,true,12],
] as const) {
  const wheels = positions(vehicle,count,dual).flatMap(row => row.sides.flat())
  assert.equal(new Set(wheels).size, total)
  assert.equal(wheels.length,total)
}
assert.deepEqual(positions('Semi',3,true)[1].sides[0],['Driver · Drive 1 · Outer','Driver · Drive 1 · Inner'])
console.log('Rescue wheel and preview tests passed')
