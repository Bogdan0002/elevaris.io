import assert from 'node:assert/strict'
import { emptyFunnel } from './funnel'
import { looksInWindow, reachedStage, visitsByAttribution } from './visits'

const visits = visitsByAttribution([
  { attribution_id: 'shop-a', event: 'preview_viewed', created_at: '2026-12-20T10:00:00.000Z' },
  { attribution_id: 'shop-a', event: 'smart_preview_open', created_at: '2026-12-29T01:34:15.000Z', occurred_at: '2026-12-29T01:34:13.000Z' },
  { attribution_id: 'shop-b', event: 'preview_viewed', created_at: '2026-12-29T08:00:00.000Z' },
  { attribution_id: 'shop-a', event: 'offer_impression', created_at: '2026-12-29T01:35:00.000Z' },
])

assert.deepEqual(visits['shop-a'], ['2026-12-20T10:00:00.000Z', '2026-12-29T01:34:13.000Z'])
assert.deepEqual(looksInWindow(visits['shop-a'], '2026-12-28T23:00:00.000Z', '2026-12-29T23:00:00.000Z'), ['2026-12-29T01:34:13.000Z'])
assert.deepEqual(looksInWindow(visits['shop-b'], '2026-12-28T23:00:00.000Z', '2026-12-29T23:00:00.000Z'), ['2026-12-29T08:00:00.000Z'])
assert.deepEqual(looksInWindow(visits['shop-a'], '2026-12-21T00:00:00.000Z', '2026-12-22T00:00:00.000Z'), [])

const looked = { ...emptyFunnel(), visitors: 3, offerImpressions: 0 }
const sawCard = { ...emptyFunnel(), visitors: 2, offerImpressions: 1, offerOpens: 1 }
assert.equal(reachedStage(looked, 'unseen'), true)
assert.equal(reachedStage(sawCard, 'unseen'), false)
assert.equal(reachedStage(sawCard, 'seen'), true)
assert.equal(reachedStage(sawCard, 'offer'), true)
assert.equal(reachedStage(null, 'visited'), false)
assert.equal(reachedStage(looked, ''), true)

console.log('visit filters passed')
