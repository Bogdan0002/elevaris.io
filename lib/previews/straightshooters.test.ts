import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { checkTemplateFit } from './template-fit'
import { slugify } from '../utils/slugify'
import { PROBLEMS, SERVICES } from '../../components/templates/straightshooters/v1/content'

assert.equal(slugify('Straightshooters Mobile Mechanic', 'Tuttle', 'OK'), 'straightshooters-mobile-mechanic-tuttle-ok')
assert.equal(SERVICES.length, 8)
assert.equal(PROBLEMS.length, 7)
assert.deepEqual(
  PROBLEMS.map((item) => item.label),
  [
    "My vehicle won't start",
    "Something doesn't sound right",
    'Brake problems',
    'Warning lights',
    'Battery or electrical problems',
    'Routine maintenance',
    'Something else',
  ],
)
assert.match(PROBLEMS[0].next, /not a diagnosis/i)

const fit = checkTemplateFit({
  templateId: 'straightshooters-v1',
  businessName: 'Straightshooters Mobile Mechanic',
  gbpCategory: 'Auto repair shop',
  services: SERVICES.map((service) => service.name),
  city: 'Tuttle',
  phone: '+1 (928) 533-0889',
  placeId: 'ChIJTZ_eCrJ1socROCrWLX0iSNw',
})
assert.equal(fit.issues.filter((issue) => issue.level === 'error').length, 0, JSON.stringify(fit.issues))
assert.equal(fit.selectedFamily, 'auto')

const source = readFileSync('components/templates/straightshooters/v1/Site.tsx', 'utf8')
assert.equal(/24\s*\/\s*7|open 24 hours|warranty|certified|5-star/i.test(source), false)
assert.match(source, /PreviewSalesCta/)
assert.match(source, /PreviewAnalytics/)
assert.match(source, /What&apos;s Going On With Your Vehicle\?/)

console.log('straightshooters: all checks passed')
