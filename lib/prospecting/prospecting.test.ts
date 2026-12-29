import assert from 'node:assert/strict'
import { coreMetrics, firstAttemptCohorts, rate } from './analytics'
import { parseCsv } from './csv'
import { matchLead } from './dedupe'
import { toCsv } from './export'
import { followupBucket, quickFollowup } from './followups'
import { openState, parseBusinessHours } from './hours'
import { autoMapHeaders } from './mapping'
import { leadFromMappedRow, normalizeLeadInput } from './normalize'
import { factsForOutcome, firstAttemptCohort } from './outcomes'
import { digitsOnly, normalizePhone } from './phone'
import { buildQueue, eligibleForQueue } from './queue'
import { renderScript, scriptAvailable } from './scripts'
import { shortcutFromEvent } from './shortcuts'
import { dayBounds, resolveTimezone, zonedTimeToUtc } from './timezone'
import type { AnalyticsInteraction, AnalyticsOpportunity, QueueLead } from './types'
import { safeHttpUrl } from './urls'

const phoneCases = ['(405) 555-1234', '405-555-1234', '4055551234', '+1 405 555 1234', '14055551234']
for (const value of phoneCases) {
  const parsed = normalizePhone(value)
  assert.equal(parsed.e164, '+14055551234', value)
  assert.equal(parsed.original, value)
}
assert.equal(normalizePhone('0123').valid, false)
assert.equal(normalizePhone('+44 20 7946 0958').e164, '+442079460958')
assert.equal(digitsOnly('+1 405 555 1234'), '14055551234')
assert.equal(typeof normalizePhone('4055551234').e164, 'string')

const outscraper = parseCsv('\uFEFFname,phone,site,city,state,place_id,google_id\n"Ace, Auto",(405) 555-0100,https://ace.example,Norman,OK,ChIJ123,gid-9\n')
assert.equal(outscraper.delimiter, ',')
assert.equal(outscraper.rows[0].name, 'Ace, Auto')
assert.equal(autoMapHeaders(outscraper.headers).place_id, 'placeId')
assert.equal(autoMapHeaders(outscraper.headers).google_id, 'googleId')
assert.notEqual(autoMapHeaders(['google_id', 'place_id']).google_id, 'placeId')

const quoted = parseCsv('name,phone,description\n"Shop\nTwo",4055550199,"Needs a site, badly"\n')
assert.equal(quoted.rows[0].name, 'Shop\nTwo')
assert.equal(quoted.rows[0].description, 'Needs a site, badly')

const generic = parseCsv('business_name;phone_number;website\nCafé Nord;+45 12 34 56 78;\n')
assert.equal(generic.delimiter, ';')
assert.equal(generic.rows[0].business_name, 'Café Nord')

const mapped = leadFromMappedRow(outscraper.rows[0], autoMapHeaders(outscraper.headers))
assert.equal(mapped.lead?.phoneE164, '+14055550100')
assert.equal(mapped.lead?.placeId, 'ChIJ123')
assert.equal(mapped.lead?.externalIds?.google_id, 'gid-9')
assert.equal(mapped.lead?.websiteDomain, 'ace.example')

const missing = leadFromMappedRow({ name: '', phone: '4055550100' }, { name: 'businessName', phone: 'phone' })
assert.equal(missing.error, 'Business name is missing')

const noPhone = leadFromMappedRow({ name: 'Only Name' }, { name: 'businessName' })
assert.equal(noPhone.lead?.businessName, 'Only Name')
assert.equal(noPhone.lead?.phoneE164, null)

const existing = [{ id: 'a', businessName: 'Ace Auto', placeId: 'ChIJ123', phoneE164: '+14055550100', city: 'Norman', stateCode: 'OK', websiteDomain: 'ace.example', address: '1 Main' }]
assert.equal(matchLead(mapped.lead!, existing).kind, 'place_id')
assert.equal(matchLead(normalizeLeadInput({ businessName: 'Ace Auto', phoneOriginal: '4055550100', city: 'Norman', state: 'OK' }), existing).kind, 'phone')
assert.equal(matchLead(normalizeLeadInput({ businessName: 'Other Shop', phoneOriginal: '4055550100', city: 'Tulsa', state: 'OK' }), existing).kind, 'ambiguous')
assert.equal(matchLead(normalizeLeadInput({ businessName: 'Brand New', phoneOriginal: '4055550111' }), existing).kind, 'none')

assert.equal(factsForOutcome('no_answer').attempted, true)
assert.equal(factsForOutcome('no_answer').connectedHuman, false)
assert.equal(factsForOutcome('no_answer').pitchDelivered, false)
assert.equal(factsForOutcome('gatekeeper').connectedHuman, true)
assert.equal(factsForOutcome('gatekeeper').decisionMaker, false)
assert.equal(factsForOutcome('answered').pitchDelivered, false)
assert.equal(factsForOutcome('interested', { decisionMaker: true, pitchDelivered: true, demoSent: true, followUpScheduled: true }).demoSent, true)
assert.equal(factsForOutcome('interested').pitchDelivered, false)
assert.equal(firstAttemptCohort('no_answer'), 'unanswered')
assert.equal(firstAttemptCohort('answered'), 'answered')

assert.equal(safeHttpUrl('javascript:alert(1)'), null)
assert.equal(safeHttpUrl('https://example.com')?.startsWith('https://example.com'), true)

const hours = parseBusinessHours({ Monday: ['9 AM-5 PM'], Tuesday: 'Closed' })
assert.equal(hours?.monday.ranges[0].start, 9 * 60)
assert.equal(openState(null, 'America/Chicago'), 'unknown')
assert.equal(openState({ Monday: 'Closed' }, null), 'unknown')

const phoenix = resolveTimezone({ stateCode: 'AZ' })
assert.equal(phoenix.timezone, 'America/Phoenix')
assert.equal(resolveTimezone({ stateCode: 'TX' }).timezone, null)
assert.equal(resolveTimezone({ timezone: 'America/Chicago', stateCode: 'TX' }).confidence, 'high')

const spring = zonedTimeToUtc('2026-03-08', '09:00', 'America/New_York')
const fall = zonedTimeToUtc('2026-11-01', '09:00', 'America/New_York')
assert.equal(dayBounds('2026-03-08', 'America/New_York').end.getTime() - dayBounds('2026-03-08', 'America/New_York').start.getTime(), 23 * 3600_000)
assert.ok(spring.getTime() > 0 && fall.getTime() > 0)
assert.equal(followupBucket('open', new Date(Date.now() - 3600_000).toISOString(), 'Europe/Copenhagen'), 'overdue')
assert.ok(quickFollowup('tomorrow_morning', 'Europe/Copenhagen', 'America/Chicago').getTime() > Date.now())

const rendered = renderScript('Hello {{business_name}} in {{city}}', { business_name: 'Ace', city: '' })
assert.equal(rendered.missing.includes('city'), true)
assert.equal(rendered.text.includes('{{'), false)
assert.equal(scriptAvailable(true, null), false)
assert.equal(scriptAvailable(true, 1200), true)

assert.equal(shortcutFromEvent({ key: '1', metaKey: false, ctrlKey: false, repeat: false, target: null }), 'no_answer')
assert.equal(shortcutFromEvent({ key: '1', metaKey: false, ctrlKey: false, repeat: true, target: null }), null)
assert.equal(shortcutFromEvent({ key: 'z', metaKey: false, ctrlKey: true, repeat: false, target: null }), 'undo')

const queueLead = (extra: Partial<QueueLead>): QueueLead => ({
  id: '1', doNotContact: false, invalidNumber: false, existingCustomer: false, archived: false, phoneE164: '+14055550100',
  callAttempts: 0, lastContactedAt: null, nextFollowUpAt: null, timezone: 'America/Chicago', businessHours: null,
  priority: 'normal', googleReviewCount: 10, googleRating: 4.5, estimatedMonthlyTraffic: null, city: 'Norman', stateCode: 'OK',
  ...extra,
})
assert.equal(eligibleForQueue(queueLead({ doNotContact: true }), { uncontactedOnly: true }), false)
assert.equal(eligibleForQueue(queueLead({ invalidNumber: true, phoneE164: null }), {}), false)
assert.equal(eligibleForQueue(queueLead({ phoneE164: '+14055550100' }), {}, new Date(), new Set(['+14055550100'])), false)
assert.equal(buildQueue([queueLead({ id: 'a', callAttempts: 2 }), queueLead({ id: 'b' })], { uncontactedOnly: true }).map((row) => row.id).join(','), 'b')

const csv = toCsv(['phone', 'note'], [{ phone: '+14055550100', note: '=1+1' }])
assert.equal(csv.includes("'+14055550100") || csv.includes('+14055550100'), true)
assert.equal(csv.includes("'=1+1"), true)

assert.equal(rate(1, 0).unavailable, true)
assert.equal(rate(1, 0).value, null)

function call(partial: Partial<AnalyticsInteraction> & { id: string; leadId: string; occurredAt: string; outcome: string }): AnalyticsInteraction {
  const connected = !['no_answer', 'voicemail', 'busy', 'wrong_number', 'invalid_number', 'disconnected'].includes(partial.outcome)
  return {
    interactionType: 'outbound_call', attempted: true, connectedHuman: connected, decisionMaker: false, conversationStarted: connected,
    pitchDelivered: false, demoOffered: false, demoAccepted: false, demoCreated: false, demoSent: false, smsSent: false,
    positiveInterest: partial.outcome === 'interested', negativeResponse: partial.outcome === 'not_interested', customerWon: false,
    ...partial,
  }
}

const interactions: AnalyticsInteraction[] = []
for (let i = 1; i <= 100; i += 1) {
  const answered = i <= 25
  interactions.push(call({
    id: `c${i}`, leadId: `l${i}`, occurredAt: `2026-12-01T15:${String(i % 60).padStart(2, '0')}:00.000Z`,
    outcome: answered ? (i <= 3 ? 'interested' : i <= 10 ? 'answered' : 'not_interested') : 'no_answer',
    decisionMaker: i <= 10, pitchDelivered: i <= 6, demoOffered: i <= 3, demoAccepted: i <= 2, demoCreated: i <= 2, demoSent: i <= 2,
  }))
}
for (let i = 76; i <= 80; i += 1) {
  interactions.push({
    id: `cb${i}`, leadId: `l${i}`, occurredAt: '2026-12-03T16:00:00.000Z', interactionType: 'inbound_callback', attempted: false,
    connectedHuman: true, decisionMaker: true, conversationStarted: true, pitchDelivered: i <= 77, demoOffered: i <= 77,
    demoAccepted: i <= 77, demoCreated: i <= 77, demoSent: i <= 77, smsSent: false, positiveInterest: i === 76, negativeResponse: false,
    customerWon: i === 76, outcome: 'answered',
  })
}
interactions.push(call({ id: 'repeat', leadId: 'l90', occurredAt: '2026-12-04T16:00:00.000Z', outcome: 'no_answer' }))

const opportunities: AnalyticsOpportunity[] = [
  { id: 'o1', leadId: 'l1', status: 'won', payingMrr: 99, currency: 'USD', saleAt: '2026-12-02T12:00:00.000Z' },
  { id: 'o2', leadId: 'l76', status: 'won', payingMrr: 149, currency: 'USD', saleAt: '2026-12-05T12:00:00.000Z' },
]

const metrics = coreMetrics(interactions, opportunities)
assert.equal(metrics.attempts, 101)
assert.equal(metrics.uniqueBusinesses, 100)
assert.equal(metrics.answered, 25)
assert.equal(metrics.answerRate.numerator, 25)
assert.equal(metrics.answerRate.denominator, 101)
assert.equal(metrics.decisionMakers, 10)
assert.equal(metrics.pitches, 8)
assert.equal(metrics.interested, 4)
assert.equal(metrics.demosSent, 4)
assert.equal(metrics.callbacks, 5)
assert.equal(metrics.customers, 2)
assert.equal(metrics.mrr, 248)

const cohorts = firstAttemptCohorts(interactions, opportunities)
const unanswered = cohorts.find((row) => row.cohort === 'unanswered')!
const answered = cohorts.find((row) => row.cohort === 'answered')!
assert.equal(answered.prospects, 25)
assert.equal(unanswered.prospects, 75)
assert.equal(unanswered.callbacks, 5)
assert.equal(unanswered.customers, 1)
assert.equal(answered.customers, 1)
assert.equal(unanswered.mrr + answered.mrr, 248)

const december = coreMetrics(interactions, opportunities, '2026-12-01T00:00:00.000Z', '2026-12-02T00:00:00.000Z')
assert.equal(december.attempts, 100)
assert.equal(december.callbacks, 0)
assert.equal(december.customers, 0)

const voided = coreMetrics(interactions.map((row) => row.id === 'repeat' ? { ...row, voided: true } : row), opportunities)
assert.equal(voided.attempts, 100)

const sharedLeadCalls = [
  call({ id: 's1', leadId: 'same', campaignId: 'florida', occurredAt: '2026-12-10T12:00:00.000Z', outcome: 'no_answer' }),
  call({ id: 's2', leadId: 'same', campaignId: 'cleaning', occurredAt: '2026-12-11T12:00:00.000Z', outcome: 'interested', decisionMaker: true, pitchDelivered: true }),
]
assert.equal(coreMetrics(sharedLeadCalls, []).uniqueBusinesses, 1)
assert.equal(coreMetrics(sharedLeadCalls, []).attempts, 2)

const multiProduct: AnalyticsOpportunity[] = [
  { id: 'p1', leadId: 'buyer', status: 'won', payingMrr: 49, currency: 'USD', saleAt: '2026-12-12T12:00:00.000Z', productId: 'chat' },
  { id: 'p2', leadId: 'buyer', status: 'won', payingMrr: 99, currency: 'USD', saleAt: '2026-12-20T12:00:00.000Z', productId: 'recovery' },
]
assert.equal(coreMetrics([], multiProduct).customers, 1)
assert.equal(coreMetrics([], multiProduct).mrr, 148)

console.log('prospecting tests passed')
