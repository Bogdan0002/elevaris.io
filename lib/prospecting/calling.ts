import { randomUUID } from 'crypto'
import { factsForOutcome, firstAttemptCohort, stageAfterOutcome } from './outcomes'
import { buildQueue, type QueueSettings } from './queue'
import { dbError, operatorName, settingsRow, supabaseServer } from './db'
import { recordEvent } from './events'
import type { CallOutcome } from './types'
import { getLead } from './leads'

async function suppressedPhones(): Promise<Set<string>> {
  const phones = new Set<string>()
  const { data, error } = await supabaseServer.from('prospecting_suppressions').select('phone_e164').not('phone_e164', 'is', null).limit(20000)
  dbError(error)
  for (const row of data || []) if (row.phone_e164) phones.add(row.phone_e164)
  return phones
}

async function loadQueueLeads(campaignId?: string | null, leadIds?: string[]) {
  const rows: any[] = []
  if (leadIds?.length) {
    const { data, error } = await supabaseServer.from('prospecting_leads').select('id,business_name,city,state_code,do_not_contact,invalid_number,existing_customer,archived,phone_e164,call_attempts,last_contacted_at,next_follow_up_at,timezone,business_hours,priority,google_review_count,google_rating,estimated_monthly_traffic').in('id', leadIds.slice(0, 1000))
    dbError(error)
    return data || []
  }
  let ids: string[] | null = null
  if (campaignId) {
    const { data, error } = await supabaseServer.from('prospecting_campaign_leads').select('lead_id').eq('campaign_id', campaignId).limit(20000)
    dbError(error)
    ids = (data || []).map((row) => row.lead_id)
    if (!ids.length) return []
  }
  for (let from = 0; from < 20000; from += 500) {
    let query = supabaseServer.from('prospecting_leads').select('id,business_name,city,state_code,do_not_contact,invalid_number,existing_customer,archived,phone_e164,call_attempts,last_contacted_at,next_follow_up_at,timezone,business_hours,priority,google_review_count,google_rating,estimated_monthly_traffic').eq('archived', false)
    if (ids) query = query.in('id', ids.slice(from, from + 500))
    else query = query.range(from, from + 499)
    const { data, error } = await query
    dbError(error)
    rows.push(...(data || []))
    if (ids ? from + 500 >= ids.length : !data || data.length < 500) break
  }
  return rows
}

export async function startSession(input: { campaignId?: string | null; leadIds?: string[]; settings?: QueueSettings; scriptId?: string | null; source?: string }) {
  const settings = await settingsRow()
  const queueSettings: QueueSettings = {
    uncontactedOnly: true,
    excludeInvalid: true,
    excludeCustomers: true,
    excludeContactedDays: settings?.exclude_contacted_days || 0,
    windowStart: settings?.calling_window_start || '09:00',
    windowEnd: settings?.calling_window_end || '17:00',
    ...input.settings,
  }
  const leads = await loadQueueLeads(input.campaignId, input.leadIds)
  const queue = buildQueue(leads.map((lead) => ({
    id: lead.id, doNotContact: lead.do_not_contact, invalidNumber: lead.invalid_number, existingCustomer: lead.existing_customer,
    archived: lead.archived, phoneE164: lead.phone_e164, callAttempts: lead.call_attempts, lastContactedAt: lead.last_contacted_at,
    nextFollowUpAt: lead.next_follow_up_at, timezone: lead.timezone, businessHours: lead.business_hours, priority: lead.priority,
    googleReviewCount: lead.google_review_count, googleRating: lead.google_rating, estimatedMonthlyTraffic: lead.estimated_monthly_traffic,
    city: lead.city, stateCode: lead.state_code,
  })), queueSettings, new Date(), await suppressedPhones())
  if (!queue.length) throw new Error('No eligible prospects are left for this queue')

  await supabaseServer.from('prospecting_sessions').update({ status: 'paused', paused_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('status', 'active')

  const { data, error } = await supabaseServer.from('prospecting_sessions').insert({
    operator: await operatorName(),
    campaign_id: input.campaignId || null,
    source: input.source || (input.campaignId ? 'campaign' : 'selection'),
    status: 'active',
    queue_settings: queueSettings,
    current_lead_id: queue[0].id,
    position: 0,
    lock_token: randomUUID(),
    lock_expires_at: new Date(Date.now() + 120_000).toISOString(),
    script_id: input.scriptId || null,
  }).select('*').single()
  dbError(error)
  const items = queue.map((lead, index) => ({ session_id: data.id, lead_id: lead.id, position: index, status: index === 0 ? 'current' : 'pending' }))
  for (let index = 0; index < items.length; index += 200) {
    const inserted = await supabaseServer.from('prospecting_queue_items').insert(items.slice(index, index + 200))
    dbError(inserted.error)
  }
  return sessionState(data.id)
}

export async function activeSession() {
  const { data, error } = await supabaseServer.from('prospecting_sessions').select('*').in('status', ['active', 'paused']).order('updated_at', { ascending: false }).limit(1).maybeSingle()
  dbError(error)
  return data ? sessionState(data.id) : null
}

export async function sessionState(id: string) {
  const { data: session, error } = await supabaseServer.from('prospecting_sessions').select('*').eq('id', id).maybeSingle()
  dbError(error)
  if (!session) throw new Error('This calling session does not exist')
  const { data: items, error: itemError } = await supabaseServer.from('prospecting_queue_items').select('id,lead_id,position,status').eq('session_id', id).order('position')
  dbError(itemError)
  const leadIds = (items || []).map((item) => item.lead_id)
  const { data: leads } = leadIds.length
    ? await supabaseServer.from('prospecting_leads').select('id,business_name,city,state_code,phone_e164,lifecycle_stage,last_call_outcome,do_not_contact,priority').in('id', leadIds.slice(0, 500))
    : { data: [] }
  const byId = new Map((leads || []).map((lead) => [lead.id, lead]))
  const queue = (items || []).map((item) => ({ ...item, lead: byId.get(item.lead_id) || null }))
  const current = session.current_lead_id ? await getLead(session.current_lead_id) : null
  const remaining = queue.filter((item) => item.status === 'pending' || item.status === 'current').length
  return { session, queue, current, remaining, total: queue.length }
}

async function requireLock(session: any, lockToken?: string | null) {
  if (session.lock_token && lockToken && session.lock_token !== lockToken && session.lock_expires_at && Date.parse(session.lock_expires_at) > Date.now()) {
    throw new Error('This session is open in another tab. Continue there, or wait a moment and refresh.')
  }
  const token = lockToken || session.lock_token || randomUUID()
  await supabaseServer.from('prospecting_sessions').update({ lock_token: token, lock_expires_at: new Date(Date.now() + 120_000).toISOString() }).eq('id', session.id)
  return token
}

async function advance(sessionId: string, fromLeadId: string, status: 'done' | 'skipped' | 'skipped_today' | 'removed') {
  await supabaseServer.from('prospecting_queue_items').update({ status }).eq('session_id', sessionId).eq('lead_id', fromLeadId)
  const { data: next } = await supabaseServer.from('prospecting_queue_items').select('lead_id,position').eq('session_id', sessionId).eq('status', 'pending').order('position').limit(1).maybeSingle()
  if (next) {
    await supabaseServer.from('prospecting_queue_items').update({ status: 'current' }).eq('session_id', sessionId).eq('lead_id', next.lead_id)
    await supabaseServer.from('prospecting_sessions').update({ current_lead_id: next.lead_id, position: next.position, undo_payload: null, updated_at: new Date().toISOString() }).eq('id', sessionId)
  } else {
    await supabaseServer.from('prospecting_sessions').update({ current_lead_id: null, status: 'ended', ended_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', sessionId)
  }
}

export async function logCall(input: {
  sessionId?: string | null
  leadId: string
  campaignId?: string | null
  outcome: CallOutcome
  facts?: Record<string, boolean>
  notes?: string
  productId?: string | null
  scriptId?: string | null
  scriptVersion?: number | null
  scriptBody?: string | null
  durationSeconds?: number | null
  idempotencyKey: string
  lockToken?: string | null
  advance?: boolean
}) {
  if (!input.idempotencyKey) throw new Error('Missing idempotency key')
  const existing = await supabaseServer.from('prospecting_interactions').select('id').eq('idempotency_key', input.idempotencyKey).maybeSingle()
  dbError(existing.error)
  if (existing.data) return input.sessionId ? sessionState(input.sessionId) : { duplicate: true, id: existing.data.id }

  const { data: lead, error: leadError } = await supabaseServer.from('prospecting_leads').select('*').eq('id', input.leadId).single()
  dbError(leadError)
  if (lead.do_not_contact && input.outcome !== 'do_not_contact') throw new Error('This prospect is marked do not contact')

  let session: any = null
  if (input.sessionId) {
    const found = await supabaseServer.from('prospecting_sessions').select('*').eq('id', input.sessionId).single()
    dbError(found.error)
    session = found.data
    if (session.status !== 'active') throw new Error('Resume the session before logging a call')
    await requireLock(session, input.lockToken)
    const item = await supabaseServer.from('prospecting_queue_items').select('status').eq('session_id', session.id).eq('lead_id', input.leadId).maybeSingle()
    if (item.data && item.data.status === 'done') return sessionState(session.id)
  }

  const facts = factsForOutcome(input.outcome, {
    decisionMaker: input.facts?.decisionMaker,
    pitchDelivered: input.facts?.pitchDelivered,
    priceDiscussed: input.facts?.priceDiscussed,
    demoOffered: input.facts?.demoOffered,
    demoAccepted: input.facts?.demoAccepted,
    demoCreated: input.facts?.demoCreated,
    demoSent: input.facts?.demoSent,
    smsSent: input.facts?.smsSent,
    followUpScheduled: input.facts?.followUpScheduled,
    objectionReceived: input.facts?.objectionReceived,
  })

  const { data: interaction, error } = await supabaseServer.from('prospecting_interactions').insert({
    lead_id: input.leadId,
    campaign_id: input.campaignId || session?.campaign_id || null,
    session_id: session?.id || null,
    operator: await operatorName(),
    interaction_type: 'outbound_call',
    channel: 'phone',
    direction: 'outbound',
    outcome: input.outcome,
    attempted: facts.attempted,
    connected_human: facts.connectedHuman,
    decision_maker: facts.decisionMaker,
    conversation_started: facts.conversationStarted,
    pitch_delivered: facts.pitchDelivered,
    product_id: input.productId || null,
    price_discussed: facts.priceDiscussed,
    demo_offered: facts.demoOffered,
    demo_accepted: facts.demoAccepted,
    demo_created: facts.demoCreated,
    demo_sent: facts.demoSent,
    sms_sent: facts.smsSent,
    follow_up_scheduled: facts.followUpScheduled,
    positive_interest: facts.positiveInterest,
    negative_response: facts.negativeResponse,
    objection_received: facts.objectionReceived,
    script_id: input.scriptId || session?.script_id || null,
    script_version: input.scriptVersion || null,
    script_body: input.scriptBody || null,
    duration_seconds: input.durationSeconds || null,
    notes: input.notes || null,
    idempotency_key: input.idempotencyKey,
  }).select('*').single()
  if (error && /duplicate|unique/i.test(error.message)) return session ? sessionState(session.id) : { duplicate: true }
  dbError(error)

  const first = !lead.first_attempt_outcome
  const stage = stageAfterOutcome(input.outcome, lead.lifecycle_stage)
  const leadPatch: Record<string, unknown> = {
    last_contacted_at: new Date().toISOString(),
    last_call_outcome: input.outcome,
    call_attempts: (lead.call_attempts || 0) + 1,
    answered_once: lead.answered_once || facts.connectedHuman,
    pitched_once: lead.pitched_once || facts.pitchDelivered,
    lifecycle_stage: stage,
    updated_at: new Date().toISOString(),
  }
  if (facts.connectedHuman) leadPatch.last_conversation_at = new Date().toISOString()
  if (first) {
    leadPatch.first_attempt_outcome = input.outcome
    leadPatch.first_attempt_at = new Date().toISOString()
  }
  if (input.productId) leadPatch.primary_product_id = input.productId
  if (input.outcome === 'invalid_number' || input.outcome === 'disconnected' || input.outcome === 'wrong_number') leadPatch.invalid_number = true
  if (input.outcome === 'not_interested') leadPatch.lost_reason = lead.lost_reason || 'Not interested'
  if (input.outcome === 'do_not_contact') {
    leadPatch.do_not_contact = true
    if (lead.phone_e164) {
      await supabaseServer.from('prospecting_suppressions').insert({ lead_id: lead.id, phone_e164: lead.phone_e164, reason: input.notes || 'Marked during a call', source: 'call' })
    }
  }
  const before = { lifecycle_stage: lead.lifecycle_stage, last_call_outcome: lead.last_call_outcome, call_attempts: lead.call_attempts, answered_once: lead.answered_once, pitched_once: lead.pitched_once, do_not_contact: lead.do_not_contact, invalid_number: lead.invalid_number, first_attempt_outcome: lead.first_attempt_outcome }
  const updated = await supabaseServer.from('prospecting_leads').update(leadPatch).eq('id', lead.id)
  dbError(updated.error)

  await recordEvent({
    leadId: lead.id, campaignId: input.campaignId || session?.campaign_id, sessionId: session?.id, interactionId: interaction.id,
    productId: input.productId, eventType: 'outbound_call_attempted', channel: 'phone', direction: 'outbound', notes: input.notes,
    idempotencyKey: `event:${input.idempotencyKey}`, metadata: { outcome: input.outcome, facts },
  })

  if (session) {
    await supabaseServer.from('prospecting_sessions').update({
      undo_payload: { interactionId: interaction.id, leadId: lead.id, before, queueStatus: 'current' },
      updated_at: new Date().toISOString(),
    }).eq('id', session.id)
    const settings = await settingsRow()
    if (input.advance !== false && settings?.auto_advance !== false) await advance(session.id, lead.id, 'done')
    else await supabaseServer.from('prospecting_queue_items').update({ status: 'done' }).eq('session_id', session.id).eq('lead_id', lead.id)
    return sessionState(session.id)
  }
  return { interaction }
}

export async function skipLead(sessionId: string, leadId: string, mode: 'skip' | 'skip_today' | 'remove', lockToken?: string | null) {
  const { data: session, error } = await supabaseServer.from('prospecting_sessions').select('*').eq('id', sessionId).single()
  dbError(error)
  await requireLock(session, lockToken)
  await advance(sessionId, leadId, mode === 'skip' ? 'skipped' : mode === 'skip_today' ? 'skipped_today' : 'removed')
  await recordEvent({ leadId, sessionId, campaignId: session.campaign_id, eventType: 'prospect_skipped', idempotencyKey: `skip:${sessionId}:${leadId}:${mode}:${Date.now()}`, metadata: { mode } })
  return sessionState(sessionId)
}

export async function moveSession(sessionId: string, direction: 'next' | 'previous', lockToken?: string | null) {
  const state = await sessionState(sessionId)
  await requireLock(state.session, lockToken)
  const currentIndex = state.queue.findIndex((item) => item.lead_id === state.session.current_lead_id)
  const target = direction === 'next' ? state.queue[currentIndex + 1] : state.queue[currentIndex - 1]
  if (!target) return state
  if (state.session.current_lead_id) {
    await supabaseServer.from('prospecting_queue_items').update({ status: 'pending' }).eq('session_id', sessionId).eq('lead_id', state.session.current_lead_id).eq('status', 'current')
  }
  await supabaseServer.from('prospecting_queue_items').update({ status: 'current' }).eq('session_id', sessionId).eq('lead_id', target.lead_id)
  await supabaseServer.from('prospecting_sessions').update({ current_lead_id: target.lead_id, position: target.position, updated_at: new Date().toISOString() }).eq('id', sessionId)
  return sessionState(sessionId)
}

export async function setSessionStatus(sessionId: string, status: 'active' | 'paused' | 'ended') {
  const { data: session, error } = await supabaseServer.from('prospecting_sessions').select('*').eq('id', sessionId).single()
  dbError(error)
  const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() }
  if (status === 'paused') patch.paused_at = new Date().toISOString()
  if (status === 'active' && session.paused_at) {
    patch.paused_ms = (session.paused_ms || 0) + (Date.now() - Date.parse(session.paused_at))
    patch.paused_at = null
  }
  if (status === 'ended') patch.ended_at = new Date().toISOString()
  const updated = await supabaseServer.from('prospecting_sessions').update(patch).eq('id', sessionId)
  dbError(updated.error)
  return sessionState(sessionId)
}

export async function undoLast(sessionId: string) {
  const { data: session, error } = await supabaseServer.from('prospecting_sessions').select('*').eq('id', sessionId).single()
  dbError(error)
  const undo = session.undo_payload
  if (!undo?.interactionId) throw new Error('There is nothing to undo')
  await supabaseServer.from('prospecting_interactions').update({ voided: true }).eq('id', undo.interactionId)
  if (undo.before) await supabaseServer.from('prospecting_leads').update({ ...undo.before, updated_at: new Date().toISOString() }).eq('id', undo.leadId)
  await recordEvent({ leadId: undo.leadId, sessionId, interactionId: undo.interactionId, eventType: 'record_corrected', idempotencyKey: `undo:${undo.interactionId}`, correctionOf: undo.interactionId })
  if (session.current_lead_id && session.current_lead_id !== undo.leadId) {
    await supabaseServer.from('prospecting_queue_items').update({ status: 'pending' }).eq('session_id', sessionId).eq('lead_id', session.current_lead_id)
  }
  await supabaseServer.from('prospecting_queue_items').update({ status: 'current' }).eq('session_id', sessionId).eq('lead_id', undo.leadId)
  await supabaseServer.from('prospecting_sessions').update({ current_lead_id: undo.leadId, status: 'active', ended_at: null, undo_payload: null, updated_at: new Date().toISOString() }).eq('id', sessionId)
  return sessionState(sessionId)
}

export async function logManual(input: { leadId: string; type: string; notes?: string; campaignId?: string | null; sessionId?: string | null; idempotencyKey: string; facts?: Record<string, boolean> }) {
  const existing = await supabaseServer.from('prospecting_interactions').select('id').eq('idempotency_key', input.idempotencyKey).maybeSingle()
  if (existing.data) return existing.data
  const { data, error } = await supabaseServer.from('prospecting_interactions').insert({
    lead_id: input.leadId,
    campaign_id: input.campaignId || null,
    session_id: input.sessionId || null,
    operator: await operatorName(),
    interaction_type: input.type,
    channel: input.type.includes('sms') ? 'sms' : input.type.includes('email') ? 'email' : 'phone',
    direction: input.type.includes('inbound') || input.type.includes('callback') ? 'inbound' : 'outbound',
    attempted: false,
    connected_human: Boolean(input.facts?.connectedHuman),
    decision_maker: Boolean(input.facts?.decisionMaker),
    conversation_started: Boolean(input.facts?.conversationStarted),
    pitch_delivered: Boolean(input.facts?.pitchDelivered),
    demo_sent: Boolean(input.facts?.demoSent),
    sms_sent: input.type === 'sms_sent',
    positive_interest: Boolean(input.facts?.positiveInterest),
    notes: input.notes || null,
    idempotency_key: input.idempotencyKey,
  }).select('*').single()
  dbError(error)
  await recordEvent({ leadId: input.leadId, campaignId: input.campaignId, sessionId: input.sessionId, interactionId: data.id, eventType: input.type, notes: input.notes, idempotencyKey: `event:${input.idempotencyKey}` })
  return data
}

export async function sessionSummary(sessionId: string) {
  const { data, error } = await supabaseServer.from('prospecting_interactions').select('*').eq('session_id', sessionId).eq('voided', false)
  dbError(error)
  const rows = data || []
  const calls = rows.filter((row) => row.interaction_type === 'outbound_call')
  return {
    attempts: calls.length,
    unique: new Set(calls.map((row) => row.lead_id)).size,
    answered: calls.filter((row) => row.connected_human).length,
    decisionMakers: calls.filter((row) => row.decision_maker).length,
    pitches: rows.filter((row) => row.pitch_delivered).length,
    interested: rows.filter((row) => row.positive_interest).length,
    notInterested: calls.filter((row) => row.outcome === 'not_interested').length,
    demosSent: rows.filter((row) => row.demo_sent).length,
    sms: rows.filter((row) => row.sms_sent).length,
  }
}
