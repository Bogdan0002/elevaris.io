import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { geometry, ground } from '../../../components/templates/specialty/v1/truck/build'
import { accessories, describe, duration, original, paints, renderBuild, restore, rims, sequence, signature, stances, summary, tires } from '../../../components/templates/specialty/v1/truck/edition/options'
import { offerContextFromConfig } from '../offer-context'
import { previewConfigSchema } from '../schema'
import { resolveSpecialtyPresentation } from '../specialty/presentation'
import { buildValueOfferCopy } from '../value-offer'
import { buildPreviewConfig } from './build'
import { profileFor } from './compile'
import { previewFileSchema } from './spec'

const file = previewFileSchema.parse(JSON.parse(readFileSync(new URL('../../../previews/ram-black-mountain.json', import.meta.url), 'utf8')))
const preview = buildPreviewConfig(file)
assert.deepEqual(previewConfigSchema.parse(preview).site?.edition, file.edition)
const view = resolveSpecialtyPresentation(preview, profileFor(preview)!)
assert.equal(view.gallery.items.length,3)
assert.equal(view.services.length,4)
assert.equal(view.profileUrl, file.business.profileUrl)
const copy = buildValueOfferCopy(offerContextFromConfig(preview))
assert.equal(copy.edition, true)
assert.equal(copy.missedReply, file.demo.reply)
assert.ok(copy.missedText.endsWith(file.demo.question))
assert.doesNotMatch(JSON.stringify(copy), /repair|mechanic|appointment|used cars/i)
assert.deepEqual(sequence[0].build, original)
assert.deepEqual(sequence.at(-1)?.build, signature)
assert.ok(duration >= 2000 && duration <= 3000)
for (const [i,key] of (['paint','lift','wheel','tire','extras'] as const).entries()) {
  assert.deepEqual(sequence[i+1].build, { ...sequence[i].build, [key]:signature[key] })
}
assert.equal(restore('{'),signature)
assert.equal(restore(JSON.stringify({ ...original, extras:[-1] })),signature)
assert.equal(restore(JSON.stringify({ ...original, lift:4 })),signature)
for (const tire of tires.keys()) {
  let prev = Infinity
  for (const lift of stances.keys()) {
    const { hub, radius, travel } = geometry(renderBuild({ ...original,tire,lift }))
    assert.equal(hub + radius, ground)
    assert.ok(hub-travel[0] < prev)
    prev = hub-travel[0]
    for (const wheel of rims.keys()) for (const paint of paints.keys()) {
      const build = { ...original, tire, lift, wheel, paint }
      assert.deepEqual(restore(JSON.stringify(build)), build)
      for (const value of Object.values(describe(build))) assert.ok(summary(build).includes(value))
    }
  }
}
for (let mask = 0; mask < 2 ** accessories.length; mask++) {
  const extras = signature.extras.filter(i => mask & (1 << i))
  const build = { ...signature, extras }
  assert.deepEqual(restore(JSON.stringify(build)), build)
  for (const [index,name] of accessories.entries()) assert.equal(summary(build).includes(name), extras.includes(index))
}
console.log('Edition checks passed for 288 base configurations and 64 accessory sets')
