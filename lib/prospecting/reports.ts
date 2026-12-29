import { coreMetrics, firstAttemptCohorts, METRIC_DEFINITIONS, rate } from './analytics'
import { rangeBounds, type RangeKey, workingDaysLeft } from './ranges'
import { dbError, settingsRow, supabaseServer } from './db'
import type { AnalyticsInteraction, AnalyticsOpportunity } from './types'
import { todayInZone } from './timezone'

async function loadInteractions(from?: string, to?: string) {
  const rows: any[] = []
  for (let offset = 0; offset < 50000; offset += 1000) {
    let query = supabaseServer.from('prospecting_interactions').select('*').order('occurred_at', { ascending: true }).range(offset, offset + 999)
    if (from) query = query.gte('occurred_at', from)
    if (to) query = query.lt('occurred_at', to)
    const { data, error } = await query
    dbError(error)
    rows.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return rows
}

function mapInteraction(row: any): AnalyticsInteraction {
  return {
    id: row.id, leadId: row.lead_id, campaignId: row.campaign_id, sessionId: row.session_id, opportunityId: row.opportunity_id,
    occurredAt: row.occurred_at, interactionType: row.interaction_type, direction: row.direction, outcome: row.outcome,
    attempted: row.attempted, connectedHuman: row.connected_human, decisionMaker: row.decision_maker, conversationStarted: row.conversation_started,
    pitchDelivered: row.pitch_delivered, demoOffered: row.demo_offered, demoAccepted: row.demo_accepted, demoCreated: row.demo_created,
    demoSent: row.demo_sent, smsSent: row.sms_sent, positiveInterest: row.positive_interest, negativeResponse: row.negative_response,
    customerWon: row.customer_won, productId: row.product_id, scriptId: row.script_id, voided: row.voided, durationSeconds: row.duration_seconds,
  }
}

async function loadOpportunities() {
  const { data, error } = await supabaseServer.from('prospecting_opportunities').select('*').limit(10000)
  dbError(error)
  return (data || []).map((row) => ({
    id: row.id, leadId: row.lead_id, productId: row.product_id, status: row.status, payingMrr: row.paying_mrr, committedMrr: row.committed_mrr,
    currency: row.currency, saleAt: row.sale_at, firstPaidAt: row.first_paid_at,
  })) as AnalyticsOpportunity[]
}

export async function overviewReport(range: RangeKey = 'today', customFrom?: string, customTo?: string) {
  const settings = await settingsRow()
  const zone = settings?.operator_timezone || 'Europe/Copenhagen'
  const bounds = rangeBounds(range, zone, customFrom, customTo)
  const [periodRows, previousRows, allRows, opportunities, followups, campaigns, session] = await Promise.all([
    loadInteractions(bounds.from, bounds.to),
    loadInteractions(bounds.previousFrom, bounds.previousTo),
    loadInteractions(),
    loadOpportunities(),
    supabaseServer.from('prospecting_followups').select('id,status,due_at,lead_id,followup_type').eq('status', 'open').order('due_at').limit(20),
    supabaseServer.from('prospecting_campaigns').select('id,name,status,color').neq('status', 'archived').limit(20),
    supabaseServer.from('prospecting_sessions').select('*').in('status', ['active', 'paused']).order('updated_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  dbError(followups.error)
  dbError(campaigns.error)
  dbError(session.error)

  const metrics = coreMetrics(periodRows.map(mapInteraction), opportunities, bounds.from, bounds.to)
  const previous = coreMetrics(previousRows.map(mapInteraction), opportunities, bounds.previousFrom, bounds.previousTo)
  const week = rangeBounds('this_week', zone)
  const weekMetrics = coreMetrics(allRows.map(mapInteraction), opportunities, week.from, week.to)
  const weeklyTarget = settings?.weekly_call_target || null
  const now = new Date()
  const overdue = (followups.data || []).filter((row) => Date.parse(row.due_at) < now.getTime())
  const todayEnd = rangeBounds('today', zone).to
  const dueToday = (followups.data || []).filter((row) => Date.parse(row.due_at) >= now.getTime() && Date.parse(row.due_at) < Date.parse(todayEnd))

  const verified = opportunities.filter((row) => row.firstPaidAt && row.status === 'won')
  const verifiedMrr = verified.reduce((sum, row) => sum + (row.payingMrr || 0), 0)

  const daily: Record<string, number> = {}
  for (const row of periodRows) {
    if (row.interaction_type !== 'outbound_call' || row.voided) continue
    const day = todayInZone(zone, new Date(row.occurred_at))
    daily[day] = (daily[day] || 0) + 1
  }

  const recent = await supabaseServer.from('prospecting_leads').select('id,business_name,city,state_code,last_contacted_at,last_call_outcome').not('last_contacted_at', 'is', null).order('last_contacted_at', { ascending: false }).limit(8)

  return {
    settings,
    bounds,
    metrics,
    previous,
    definitions: METRIC_DEFINITIONS,
    week: {
      attempts: weekMetrics.attempts,
      target: weeklyTarget,
      remaining: weeklyTarget == null ? null : Math.max(0, weeklyTarget - weekMetrics.attempts),
      percent: weeklyTarget ? Math.min(100, Math.round((weekMetrics.attempts / weeklyTarget) * 100)) : null,
      workingDaysLeft: workingDaysLeft(zone, settings?.working_days || [1, 2, 3, 4, 5, 6]),
    },
    followups: { overdue, today: dueToday },
    campaigns: campaigns.data || [],
    session: session.data || null,
    daily: Object.entries(daily).map(([day, calls]) => ({ day, calls })),
    recent: recent.data || [],
    revenue: {
      committedMrr: opportunities.filter((row) => row.status === 'won').reduce((sum, row) => sum + (row.committedMrr || row.payingMrr || 0), 0),
      payingMrr: verified.length ? verifiedMrr : null,
      verifiedAvailable: verified.length > 0,
    },
    empty: allRows.length === 0,
  }
}

export async function analyticsReport(filters: { from?: string; to?: string; campaignId?: string; productId?: string; industry?: string; state?: string }) {
  const rows = (await loadInteractions(filters.from, filters.to)).filter((row) => !filters.campaignId || row.campaign_id === filters.campaignId).filter((row) => !filters.productId || row.product_id === filters.productId)
  const opportunities = await loadOpportunities()
  const interactions = rows.map(mapInteraction)
  const metrics = coreMetrics(interactions, opportunities, filters.from, filters.to)
  const cohorts = firstAttemptCohorts(interactions, opportunities)

  const leads = await supabaseServer.from('prospecting_leads').select('id,industry,state_code,city,timezone,google_rating,google_review_count,website_quality,website_type,estimated_monthly_traffic,ai_chatbot,online_booking').limit(20000)
  dbError(leads.error)
  const leadById = new Map((leads.data || []).map((lead) => [lead.id, lead]))

  const group = (key: (lead: any, row: AnalyticsInteraction) => string) => {
    const buckets: Record<string, { attempts: number; answered: number; customers: Set<string> }> = {}
    for (const row of interactions.filter((item) => item.interactionType === 'outbound_call' && item.attempted && !item.voided)) {
      const lead = leadById.get(row.leadId)
      if (filters.industry && lead?.industry !== filters.industry) continue
      if (filters.state && lead?.state_code !== filters.state) continue
      const name = key(lead, row) || 'Unknown'
      buckets[name] ||= { attempts: 0, answered: 0, customers: new Set() }
      buckets[name].attempts += 1
      if (row.connectedHuman) buckets[name].answered += 1
    }
    for (const opportunity of opportunities.filter((item) => item.status === 'won')) {
      const lead = leadById.get(opportunity.leadId)
      const name = key(lead, { leadId: opportunity.leadId } as AnalyticsInteraction) || 'Unknown'
      if (buckets[name]) buckets[name].customers.add(opportunity.leadId)
    }
    return Object.entries(buckets).map(([name, value]) => ({
      name, attempts: value.attempts, answered: value.answered, answerRate: rate(value.answered, value.attempts), customers: value.customers.size, lowSample: value.attempts < 30,
    })).sort((a, b) => b.attempts - a.attempts)
  }

  const scripts = await supabaseServer.from('prospecting_scripts').select('id,name')
  const scriptNames = new Map((scripts.data || []).map((script) => [script.id, script.name]))
  const openers = group((_lead, row) => scriptNames.get(row.scriptId || '') || 'No opener recorded')

  const calls = interactions.filter((row) => row.interactionType === 'outbound_call' && row.attempted && !row.voided).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
  const batch = (start: number, size: number) => {
    const slice = calls.slice(start, start + size)
    const answered = slice.filter((row) => row.connectedHuman).length
    return { start: start + 1, end: start + slice.length, attempts: slice.length, answerRate: rate(answered, slice.length), matureDays: slice[0] ? Math.floor((Date.now() - Date.parse(slice[0].occurredAt)) / 86400000) : 0 }
  }

  const objections = await supabaseServer.from('prospecting_objections').select('category,resolved,campaign_id,product_id').limit(5000)
  const objectionCounts: Record<string, { count: number; resolved: number }> = {}
  for (const row of objections.data || []) {
    objectionCounts[row.category] ||= { count: 0, resolved: 0 }
    objectionCounts[row.category].count += 1
    if (row.resolved) objectionCounts[row.category].resolved += 1
  }

  const expenses = await supabaseServer.from('prospecting_expenses').select('*').limit(1000)
  const spend = (expenses.data || []).reduce((sum, row) => sum + Number(row.amount || 0), 0)

  return {
    metrics,
    definitions: METRIC_DEFINITIONS,
    cohorts,
    byIndustry: group((lead) => lead?.industry || 'Unknown'),
    byState: group((lead) => lead?.state_code || 'Unknown'),
    byTimezone: group((lead) => lead?.timezone || 'Unknown'),
    byWebsite: group((lead) => lead?.website_quality || lead?.website_type || 'Unknown'),
    byOpener: openers,
    batches: [batch(0, 30), batch(30, 30), batch(60, 30), batch(0, 100), batch(100, 100), batch(Math.max(0, calls.length - 100), 100)],
    firstVsLatest: { first100: batch(0, 100), latest100: batch(Math.max(0, calls.length - 100), 100) },
    objections: Object.entries(objectionCounts).map(([category, value]) => ({ category, ...value })).sort((a, b) => b.count - a.count),
    costs: { spend, costPerCall: metrics.attempts ? spend / metrics.attempts : null, costPerCustomer: metrics.customers ? spend / metrics.customers : null },
    callsPerCustomer: metrics.customers ? metrics.attempts / metrics.customers : null,
  }
}

export async function activityFeed(limit = 80) {
  const { data, error } = await supabaseServer.from('prospecting_events').select('*, prospecting_leads(business_name)').order('occurred_at', { ascending: false }).limit(limit)
  dbError(error)
  return data || []
}
