import assert from 'node:assert/strict'
import type { FenceDetails, FenceEvent } from '../events'
import { readDeliveries, readStats, type EventRow } from './stats'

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

rows.length = 0
const ad: FenceDetails = { source: 'google', page: 'vinyl-privacy', utm_campaign: 'fences-tampa' }, site: FenceDetails = { source: 'main-site' }
// From the ad: one sent with the line, one took the line and then left it out, one only looked, one called.
visit('a1', 'a1', 300, 'phone', [['landing_viewed', 0, ad], ['first_change', 5, ad], ['planner_started', 20, ad], ['layout_skipped', 40, ad], ['layout_confirmed', 45, ad], ['request_started', 46, ad], ['submit_succeeded', 90, ad]])
visit('a2', 'a2', 290, 'phone', [['landing_viewed', 0, ad], ['first_change', 5, ad], ['planner_started', 20, ad], ['layout_confirmed', 40, ad], ['layout_skipped', 45, ad], ['request_started', 46, ad]])
visit('a3', 'a3', 280, 'desktop', [['landing_viewed', 0, ad]])
visit('a4', 'a4', 270, 'phone', [['landing_viewed', 0, ad], ['phone_clicked', 9, ad]])
// From their own website, and sent right away. The later event has another source, which must not count twice.
visit('b1', 'b1', 260, 'desktop', [['landing_viewed', 0, site], ['request_started', 8, site], ['submit_succeeded', 30, ad]])
visit('b2', 'b2', 250, 'desktop', [['landing_viewed', 0, site], ['first_change', 3, site], ['main_site_clicked', 30, site]])
// Counted before sources existed.
visit('c1', 'c1', 240, 'desktop', [['homepage_viewed', 0]])
const byAd = readStats([...rows].reverse(), [], NOW)
assert.equal(byAd.visits, 7)
assert.deepEqual(byAd.landing.map((step) => step.count), [6, 4, 3, 2], 'b1 asked without a change and still got at least that far')
assert.deepEqual(byAd.sources, [
  { key: 'google', visits: 4, acted: 3, changed: 2, asked: 2, sent: 1 }, { key: 'main-site', visits: 2, acted: 2, changed: 2, asked: 1, sent: 1 }, { key: 'unknown', visits: 1, acted: 0, changed: 0, asked: 0, sent: 0 },
])
assert.equal(byAd.sources.reduce((sum, item) => sum + item.visits, 0), byAd.visits, 'every visit has exactly one source')
assert.equal(byAd.sources.reduce((sum, item) => sum + item.sent, 0), byAd.sent, 'every request too')
assert.deepEqual(byAd.pages.map((item) => [item.key, item.visits, item.sent]), [['vinyl-privacy', 4, 1]])
assert.deepEqual(byAd.campaigns.map((item) => [item.key, item.visits, item.sent]), [['fences-tampa', 4, 1]])
assert.deepEqual(byAd.byDevice.map((item) => [item.key, item.visits, item.sent]), [['desktop', 4, 1], ['phone', 3, 1]])
assert.deepEqual(byAd.phone, { part: 1, whole: 7 }, 'a tap on the phone number is no request')
assert.deepEqual(byAd.planner, { part: 2, whole: 7 })
assert.deepEqual(byAd.layout, { part: 1, whole: 2 }, 'only the last answer counts')

const mail = (status: 'pending' | 'sending' | 'sent' | 'failed' | 'held', outcome: 'delivered' | 'delayed' | 'bounced' | 'complained' | 'failed' | null = null) => ({ channel: 'email' as const, status, outcome })
const mails = readDeliveries([mail('sent', 'delivered'), mail('sent', 'delivered'), mail('sent'), mail('sent', 'delayed'), mail('sent', 'bounced'), mail('sent', 'complained'), mail('pending'), mail('sending'), mail('held'), mail('failed'), { channel: 'webhook', status: 'sent', outcome: null }])
assert.deepEqual(mails, { total: 10, others: 1, delivered: 2, accepted: 2, bounced: 2, queued: 2, held: 1, failed: 1 })
assert.equal(mails.delivered + mails.accepted + mails.bounced + mails.queued + mails.held + mails.failed, mails.total, 'each email is in exactly one group')

console.log('stats: ok')
