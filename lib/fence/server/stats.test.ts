import assert from 'node:assert/strict'
import type { FenceDetails, FenceEvent } from '../events'
import { readStats, type EventRow } from './stats'

/** A made-up day with known counts. Run with: npx -y tsx lib/fence/server/stats.test.ts */
const NOW = Date.parse('2026-03-10T20:00:00Z')
const rows: EventRow[] = []
function visit(session: string, tab: string, startMinutesAgo: number, device: 'phone' | 'desktop', steps: [FenceEvent, number, FenceDetails?][]) {
  for (const [event, seconds, details = {}] of steps) rows.push({ configurator_id: 'c', event, session_id: session, visitor_id: tab, traffic: 'live', device, details, occurred_at: new Date(NOW - startMinutesAgo * 60_000 + seconds * 1000).toISOString() })
}

// 1: designed, used the map and sent.
visit('s1', 't1', 300, 'phone', [['homepage_viewed', 0], ['designer_started', 5], ['first_change', 10], ['material_selected', 11, { style: 'horizontal-wood', finish: 'cedar' }], ['material_selected', 15, { style: 'vinyl-privacy', finish: 'white' }], ['property_confirmed', 40], ['request_started', 60, { path: 'design' }], ['submit_succeeded', 100]])
// 2: sent without designing.
visit('s2', 't2', 280, 'desktop', [['homepage_viewed', 0], ['request_started', 20, { path: 'quick' }], ['validation_issue', 25, { issue: 'zip' }], ['validation_issue', 27, { issue: 'zip' }], ['submit_succeeded', 40]])
// 3: stopped at the request, for good.
visit('s3', 't3', 260, 'phone', [['homepage_viewed', 0], ['designer_started', 3], ['first_change', 8], ['map_skipped', 20], ['request_started', 30, { path: 'design' }], ['submit_failed', 50, { reason: 'offline' }]])
// 4 and 5: the same tab. Left after designing, came back an hour later and sent. That is no drop-off.
visit('s4', 't4', 240, 'desktop', [['homepage_viewed', 0], ['designer_started', 4], ['first_change', 12]])
visit('s5', 't4', 170, 'desktop', [['designer_started', 0], ['request_started', 10, { path: 'design' }], ['submit_succeeded', 30]])
// 6 and 7: came back too, but never sent. Only the last visit says where this person stopped.
visit('s6', 't6', 200, 'phone', [['homepage_viewed', 0]])
visit('s7', 't6', 120, 'phone', [['homepage_viewed', 0], ['designer_started', 9]])
// 8: only looked.
visit('s8', 't8', 90, 'desktop', [['homepage_viewed', 0]])
// 9: still busy, so nobody may call it lost.
visit('s9', 't9', 10, 'desktop', [['homepage_viewed', 0], ['designer_started', 30]])

// The order in which rows arrive must not matter.
const stats = readStats([...rows].reverse(), [
  { stage: 'won', style: 'vinyl-privacy', finish: 'white', heightFt: 6, gates: ['walk'] }, { stage: 'new', style: null, finish: null, heightFt: null, gates: [] },
], NOW)

assert.equal(stats.visits, 9)
assert.equal(stats.sent, 3)
assert.equal(stats.few, true)
assert.deepEqual(stats.funnel.map((step) => step.count), [9, 5, 4, 3], 'visited, acted, opened the request, sent')
assert.deepEqual(stats.designer.map((step) => step.count), [6, 4, 3, 2])
assert.deepEqual(stats.direct.map((step) => step.count), [1, 1])
for (const funnel of [stats.funnel, stats.designer, stats.direct]) funnel.slice(1).forEach((step, i) => assert.ok(step.count <= funnel[i].count, 'a later step is never bigger'))
assert.equal(stats.over.active, 1)
assert.equal(stats.over.cameBack, 2, 's4 sent later, s6 went on in s7')
assert.equal(stats.over.left, 3, 's3, s7 and s8')
assert.deepEqual(stats.over.last.map((item) => item.key).sort(), ['Opened the designer', 'Saw the homepage', 'Sending failed'])
assert.deepEqual(stats.toSent, { ms: 40_000, count: 3 })
// s1 after 10 s, s2 after 20 s, s3 after 8 s, s4 after 12 s, s5 after 10 s.
assert.deepEqual(stats.toFirstAction, { ms: 10_000, count: 5 })
assert.deepEqual(stats.devices, [{ device: 'phone', part: 1, whole: 4 }, { device: 'desktop', part: 2, whole: 5 }])
assert.deepEqual(stats.map, { used: { part: 1, whole: 1 }, skipped: { part: 0, whole: 1 } })
assert.deepEqual(stats.failures.send, { part: 1, whole: 4 })
assert.deepEqual(stats.failures.issues, [{ key: 'zip', total: 2 }])
assert.deepEqual(stats.picked.styles, [{ key: 'vinyl-privacy', total: 1 }], 'only the last pick of a visit counts')
assert.equal(stats.outcomes.find((item) => item.stage === 'won')?.total, 1)
assert.equal(readStats([], [], NOW).visits, 0)
assert.equal(readStats([], [], NOW).toSent.ms, null)

console.log('stats: ok')
