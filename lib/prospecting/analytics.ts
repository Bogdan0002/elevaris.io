import { firstAttemptCohort } from './outcomes'
import type { AnalyticsInteraction, AnalyticsOpportunity } from './types'

export interface Rate {
  value: number | null
  numerator: number
  denominator: number
  sample: number
  unavailable: boolean
}

export function rate(numerator: number, denominator: number): Rate {
  if (!denominator) return { value: null, numerator, denominator, sample: 0, unavailable: true }
  return { value: numerator / denominator, numerator, denominator, sample: denominator, unavailable: false }
}

const live = (rows: AnalyticsInteraction[]) => rows.filter((row) => !row.voided)

export function outboundCalls(rows: AnalyticsInteraction[]): AnalyticsInteraction[] {
  return live(rows).filter((row) => row.interactionType === 'outbound_call' && row.attempted)
}

export function inRange(iso: string, from?: string, to?: string): boolean {
  const time = Date.parse(iso)
  if (Number.isNaN(time)) return false
  if (from && time < Date.parse(from)) return false
  if (to && time >= Date.parse(to)) return false
  return true
}

export interface CoreMetrics {
  attempts: number
  uniqueBusinesses: number
  answered: number
  unanswered: number
  voicemails: number
  busy: number
  invalid: number
  decisionMakers: number
  conversations: number
  pitches: number
  interested: number
  demosCreated: number
  demosSent: number
  followUpsScheduled: number
  callbacks: number
  customers: number
  lost: number
  mrr: number | null
  answerRate: Rate
  decisionMakerRate: Rate
  pitchRate: Rate
  interestRate: Rate
  demoAcceptanceRate: Rate
  callToSale: Rate
  customersPer100: Rate
}

export function coreMetrics(interactions: AnalyticsInteraction[], opportunities: AnalyticsOpportunity[], from?: string, to?: string): CoreMetrics {
  const rows = live(interactions).filter((row) => inRange(row.occurredAt, from, to))
  const calls = rows.filter((row) => row.interactionType === 'outbound_call' && row.attempted)
  const unique = new Set(calls.map((row) => row.leadId))
  const answered = calls.filter((row) => row.connectedHuman)
  const decisionRows = answered.filter((row) => row.decisionMaker)
  const pitches = rows.filter((row) => row.pitchDelivered)
  const pitchedLeads = new Set(pitches.map((row) => row.leadId))
  const interestedLeads = new Set(rows.filter((row) => row.positiveInterest).map((row) => row.leadId))
  const offered = rows.filter((row) => row.demoOffered)
  const accepted = offered.filter((row) => row.demoAccepted)
  const won = opportunities.filter((row) => row.status === 'won' && (!row.saleAt || inRange(row.saleAt, from, to)))
  const wonLeads = new Set(won.map((row) => row.leadId))
  const currencies = new Set(won.map((row) => row.currency || 'USD'))
  const mrr = currencies.size > 1 ? null : won.reduce((sum, row) => sum + (row.payingMrr || 0), 0)
  const decisionLeads = new Set(decisionRows.map((row) => row.leadId))

  return {
    attempts: calls.length,
    uniqueBusinesses: unique.size,
    answered: answered.length,
    unanswered: calls.filter((row) => !row.connectedHuman && !['wrong_number', 'disconnected', 'invalid_number'].includes(row.outcome || '')).length,
    voicemails: calls.filter((row) => row.outcome === 'voicemail').length,
    busy: calls.filter((row) => row.outcome === 'busy').length,
    invalid: calls.filter((row) => ['wrong_number', 'disconnected', 'invalid_number'].includes(row.outcome || '')).length,
    decisionMakers: decisionRows.length,
    conversations: rows.filter((row) => row.conversationStarted).length,
    pitches: pitches.length,
    interested: interestedLeads.size,
    demosCreated: rows.filter((row) => row.demoCreated).length,
    demosSent: rows.filter((row) => row.demoSent).length,
    followUpsScheduled: rows.filter((row) => row.interactionType === 'follow_up_scheduled').length,
    callbacks: rows.filter((row) => row.interactionType === 'inbound_callback' || row.interactionType === 'callback_received').length,
    customers: wonLeads.size,
    lost: opportunities.filter((row) => row.status === 'lost').length,
    mrr,
    answerRate: rate(answered.length, calls.length),
    decisionMakerRate: rate(decisionRows.length, answered.length),
    pitchRate: rate(new Set(pitches.filter((row) => decisionLeads.has(row.leadId)).map((row) => row.leadId)).size, decisionLeads.size),
    interestRate: rate([...interestedLeads].filter((id) => pitchedLeads.has(id)).length, pitchedLeads.size),
    demoAcceptanceRate: rate(accepted.length, offered.length),
    callToSale: rate([...wonLeads].filter((id) => unique.has(id)).length, unique.size),
    customersPer100: rate([...wonLeads].filter((id) => unique.has(id)).length * 100, unique.size),
  }
}

export interface CohortRow {
  cohort: 'answered' | 'unanswered' | 'invalid'
  prospects: number
  laterAttempts: number
  callbacks: number
  conversations: number
  demosCreated: number
  demosSent: number
  positive: number
  customers: number
  mrr: number
  conversion: Rate
}

/** First outbound attempt decides the cohort. Later callbacks and sales stay in that cohort. */
export function firstAttemptCohorts(interactions: AnalyticsInteraction[], opportunities: AnalyticsOpportunity[]): CohortRow[] {
  const calls = outboundCalls(interactions).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
  const first = new Map<string, AnalyticsInteraction>()
  for (const call of calls) if (!first.has(call.leadId)) first.set(call.leadId, call)
  const groups: Record<'answered' | 'unanswered' | 'invalid', string[]> = { answered: [], unanswered: [], invalid: [] }
  for (const [leadId, call] of Array.from(first.entries())) {
    const cohort = firstAttemptCohort(call.outcome)
    if (cohort) groups[cohort].push(leadId)
  }
  return (['answered', 'unanswered', 'invalid'] as const).map((cohort) => {
    const ids = new Set(groups[cohort])
    const later = calls.filter((call) => ids.has(call.leadId) && call.id !== first.get(call.leadId)?.id)
    const related = live(interactions).filter((row) => ids.has(row.leadId))
    const won = opportunities.filter((row) => row.status === 'won' && ids.has(row.leadId))
    const customers = new Set(won.map((row) => row.leadId))
    return {
      cohort,
      prospects: ids.size,
      laterAttempts: later.length,
      callbacks: related.filter((row) => row.interactionType === 'inbound_callback' || row.interactionType === 'callback_received').length,
      conversations: related.filter((row) => row.conversationStarted).length,
      demosCreated: related.filter((row) => row.demoCreated).length,
      demosSent: related.filter((row) => row.demoSent).length,
      positive: new Set(related.filter((row) => row.positiveInterest).map((row) => row.leadId)).size,
      customers: customers.size,
      mrr: won.reduce((sum, row) => sum + (row.payingMrr || 0), 0),
      conversion: rate(customers.size, ids.size),
    }
  })
}

export function batchSlice<T>(rows: T[], start: number, size: number): T[] {
  return rows.slice(start, start + size)
}

export const METRIC_DEFINITIONS: Record<string, string> = {
  attempts: 'Outbound calls logged as attempted. Copying a number or skipping a prospect is not an attempt.',
  uniqueBusinesses: 'Distinct prospects with at least one outbound attempt in the period.',
  answered: 'Outbound attempts where a human connection was recorded.',
  answerRate: 'Human answered outbound attempts divided by outbound attempts.',
  decisionMakers: 'Answered attempts where the decision maker was reached.',
  decisionMakerRate: 'Decision makers reached divided by human answered attempts.',
  pitches: 'Interactions where a pitch was recorded as delivered. An answered call is not a pitch by itself.',
  pitchRate: 'Pitches delivered divided by decision-maker conversations.',
  interested: 'Distinct prospects with a positive-interest fact.',
  demosSent: 'Demos marked manually as sent. Generating or copying a link is not a send.',
  customers: 'Distinct prospects with a won opportunity. A proposal or opened checkout is not a customer.',
  mrr: 'Paying monthly recurring revenue on won opportunities. Mixed currencies are shown as unavailable.',
  conversion: 'Customers divided by the relevant unique-prospect cohort. Unavailable when the cohort is empty.',
}
