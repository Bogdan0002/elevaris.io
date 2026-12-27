import assert from 'node:assert/strict'
import mechanic from '@/previews/_mechanic-reference.json'
import { TRADES, TRADE_KEYS } from '@/lib/previews/site/trades'
import { settleFacts } from './facts'
import { assemble, reviewFile } from './generate'
import { writerSchema } from './prompt'

const text = `Red Fork Auto Repair, Sapulpa, OK. 1200 S Main St, Sapulpa, OK 74066. (918) 555-0142.
4.7 stars, 1,204 reviews. Mon-Fri 8-5. Family owned since 1998. Best shop in town. We are not certified.
No alignment. ChIJFc1eW4M9socR6WYaNakW-iM`
const raw = {
  trade: 'mechanic', name: 'Red Fork Auto Repair', city: 'Sapulpa', state: 'ok', phone: '918 555 9999', address: '1200 S Main St, Sapulpa, OK 74066', email: 'made@up.com', hours: 'Monday–Friday 8 AM–5 PM',
  rating: 4.7, reviewCount: 1204, mobile: false, services: ['Brakes'], notOffered: ['alignment'], mustShow: ['Family owned', 'Sunday'], towns: ['Kiefer, OK', 'Jenks'], different: null, brandColor: 'red',
  online: [{ what: 'ownership', value: 'Black-owned', source: 'https://example.com/a' }, { what: 'hours', value: '24/7', source: 'no link' }], conflicts: [],
}
const facts = settleFacts(raw, text)
assert.equal(facts.phone, '(918) 555-0142', 'the pasted number wins')
assert.equal(facts.state, 'OK')
assert.equal(facts.email, undefined, 'an email nobody pasted stays out')
assert.deepEqual([facts.rating, facts.reviewCount, facts.placeId], [4.7, 1204, 'ChIJFc1eW4M9socR6WYaNakW-iM'])
assert.equal(facts.hours, 'Monday–Friday 8 AM–5 PM')
assert.deepEqual(facts.mustShow, ['Family owned'])
assert.deepEqual(facts.verified, ['Pasted: Family owned since 1998'], 'no "best", nothing denied, nothing from the web')
assert.equal(facts.online.length, 1, 'only facts with a link')

// Without a source in the pasted text, stars and hours never reach the page.
const thin = settleFacts({ ...raw, hours: 'Monday–Friday 7 AM–6 PM' }, 'Red Fork Auto Repair in Sapulpa')
assert.deepEqual([thin.rating, thin.hours, thin.address], [undefined, undefined, undefined])
assert.ok(thin.notes.some((item) => item.includes('phone')), 'a number from the web is pointed out')

const { business: _b, brief: _br, areas: _a, trade: _t, ...words } = mechanic
const file = assemble({ ...words, headlineIdeas: ['x'] }, facts) as Record<string, unknown>
assert.deepEqual(file.areas, ['Sapulpa', 'Kiefer', 'Jenks'])
assert.ok(!('headlineIdeas' in file))
const review = reviewFile(file, [], facts.notOffered)
assert.ok(review.file, JSON.stringify(review.findings))
assert.ok(review.findings.some((item) => item.text.includes('Copied from')), 'a copy of the finished page is refused')
assert.ok(review.findings.some((item) => item.where === 'brief.show' && item.text.includes('Family owned')))
const claims = (line: string) => reviewFile({ ...file, slogan: line }, []).findings.filter((item) => item.where === 'slogan').length
assert.ok(claims('A Black-owned shop on Main'), 'ownership needs a source')
assert.ok(claims('By appointment on Main'), 'so do appointments')
assert.equal(claims('Family owned, on Main'), 0, 'the pasted claim is fine')

// Every trade can be written for: strict schemas need real choices everywhere.
for (const key of TRADE_KEYS) {
  const schema = JSON.stringify(writerSchema(TRADES[key]))
  assert.ok(!schema.includes('"enum":[]'), `${key} has no photos or topics to choose from`)
  assert.ok((TRADES[key].profile.gallery?.items.length || 0) >= 6, `${key} needs six photos: five for the gallery and one for about`)
}
console.log('site ai tests passed')
