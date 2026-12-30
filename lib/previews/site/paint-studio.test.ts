import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { bodywork, colors, finishes, pickupImage, shades, tones } from '../../../components/templates/specialty/v1/paint/palette'
import { offerContextFromConfig } from '../offer-context'
import { previewConfigSchema } from '../schema'
import { PARTS_SCENES } from '../specialty/parts-map'
import { buildValueOfferCopy } from '../value-offer'
import { buildPreviewConfig, checkPreviewFile } from './build'
import { profileFor } from './compile'
import { previewFileSchema } from './spec'
import { contrast } from './theme'

const file = previewFileSchema.parse(JSON.parse(readFileSync(new URL('../../../previews/calvert-customz.json', import.meta.url), 'utf8')))
assert.deepEqual(checkPreviewFile(file).filter((item) => item.level === 'fix'), [])
const preview = buildPreviewConfig(file)
assert.deepEqual(previewConfigSchema.parse(preview).site?.paintStudio, file.paintStudio)
const profile = profileFor(preview)!
assert.equal(profile.favicon, file.paintStudio?.emblem)
assert.equal(profile.quote.photo, true)
assert.deepEqual(profile.quickMatch.items.map(item => item.problem), file.problems?.map(item => item.says))
assert.deepEqual(profile.gallery?.items.map(item => item.image), file.gallery)
assert.deepEqual(profile.damageStudio?.kinds.map(item => item.id).sort(), ['collision','crack','dent','paint','rust','scratch'])
for (const item of [...profile.services, ...profile.damageStudio!.kinds, ...profile.quickMatch.items]) {
  assert.ok(profile.quote.options.some(option => item.option === option.key))
}
for (const vehicle of ['car', 'truck'] as const) {
  assert.ok(PARTS_SCENES[vehicle].rear.parts.some(part => part.key === 'rear-bumper'))
  assert.ok(PARTS_SCENES[vehicle].driver.parts.some(part => part.key === 'door-fl'))
  for (const mask of Object.values(bodywork[vehicle])) assert.match(mask.trim(), /^M.*Z$/s)
}
assert.equal(new Set(colors.map(item => item.hex)).size, 8)
for (const color of colors) {
  const finishesSeen = new Set<string>()
  for (const finish of finishes) {
    const lut = tones(color.hex, finish)
    assert.equal(lut.length, 256)
    assert.ok(lut.flat().every(channel => channel >= 0 && channel <= 255))
    assert.ok(lut[218].every((channel, index) => channel > lut[50][index]))
    finishesSeen.add(lut[218].join())
  }
  assert.equal(finishesSeen.size, 3)
}
const copy = buildValueOfferCopy(offerContextFromConfig(preview))
assert.equal(copy.damage?.rearCar, true)
assert.equal(copy.searchQuery, 'auto body shop in Durant')
assert.equal(copy.missedReply, file.demo?.reply)
assert.ok(copy.missedText.endsWith(file.demo!.question))
assert.match(copy.inbox!.ready.title, /Inspection/)
const standard = buildPreviewConfig({ ...file, paintStudio: undefined })
assert.equal(profileFor(standard)?.quote.title, 'Damage estimate')
assert.equal(!!buildValueOfferCopy(offerContextFromConfig(standard)).damage?.rearCar, false)
// The page that takes the color a visitor picks: every color has its truck and stays readable.
for (const { name, hex } of [...colors, { name: 'primer', hex: '#7D7F80' }]) {
  assert.ok(existsSync('public' + pickupImage(name)), name)
  const { solid, on, light } = shades(hex)
  assert.ok(contrast(on, solid) >= 4, name + ' button')
  assert.ok(contrast(light, '#131316') >= 4.5, name + ' text')
}
const pickup = previewFileSchema.parse(JSON.parse(readFileSync(new URL('../../../previews/sweneys-precision-paint-llc.json', import.meta.url), 'utf8')))
assert.deepEqual(checkPreviewFile(pickup).filter((item) => item.level === 'fix'), [])
assert.match(profileFor(buildPreviewConfig(pickup))!.favicon || '', /^data:image/)
console.log('Paint studio checks passed for 24 color and finish combinations, both vehicles and the project demo')
