import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { offerContextFromConfig } from '../offer-context'
import { previewConfigSchema } from '../schema'
import { buildValueOfferCopy } from '../value-offer'
import { buildPreviewConfig, checkPreviewFile } from './build'
import { profileFor } from './compile'
import { defaultLang } from './locale'
import { previewFileSchema } from './spec'

const file = previewFileSchema.parse(JSON.parse(readFileSync(new URL('../../../previews/pedroflash-auto-repair.json', import.meta.url), 'utf8')))
assert.deepEqual(checkPreviewFile(file), [])
const preview = buildPreviewConfig(file)
assert.deepEqual(previewConfigSchema.parse(preview).site?.shopStudio, file.shopStudio)
assert.equal(preview.slug, 'pedroflash-auto-repair-jasper-in')
assert.equal(defaultLang(preview.site), 'es')
const profile = profileFor(preview)!
assert.equal(profile.favicon, file.shopStudio?.emblem)
assert.ok(profile.modules.includes('shop-studio'))
assert.equal(profile.partsExplorer?.defaultVehicle, 'car')
assert.equal(profile.hero.primaryHref, '#shop-studio')
assert.equal(profile.quote.fields.some((field) => field.key === 'install'), true)
assert.equal(profile.quote.fields.some((field) => field.key === 'language'), true)
const copy = buildValueOfferCopy({ ...offerContextFromConfig(preview), lang: 'es' })
assert.equal(copy.searchQuery, 'Mecánico cerca de mí')
assert.match(copy.missedText, /PedroFlash/)
assert.match(copy.missedReply, /Honda Civic 2017/)
const other = buildPreviewConfig({ ...file, shopStudio: undefined, languages: undefined, slug: undefined })
assert.equal(profileFor(other)?.modules.includes('shop-studio'), false)
assert.equal(defaultLang(other.site), 'en')
console.log('Shop studio bilingual checks passed')
