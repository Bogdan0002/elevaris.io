import { followupBucket } from './followups'
import { dbError, operatorName, settingsRow, supabaseServer } from './db'
import { recordEvent } from './events'

export async function listFollowups() {
  const settings = await settingsRow()
  const zone = settings?.operator_timezone || 'Europe/Copenhagen'
  const { data, error } = await supabaseServer.from('prospecting_followups').select('*, prospecting_leads(id,business_name,phone_e164,city,state_code,timezone)').order('due_at', { ascending: true }).limit(500)
  dbError(error)
  const rows = (data || []).map((row) => ({ ...row, bucket: followupBucket(row.status, row.due_at, zone) }))
  return {
    overdue: rows.filter((row) => row.bucket === 'overdue'),
    today: rows.filter((row) => row.bucket === 'today'),
    upcoming: rows.filter((row) => row.bucket === 'upcoming'),
    completed: rows.filter((row) => row.bucket === 'completed'),
    snoozed: rows.filter((row) => row.bucket === 'snoozed'),
    cancelled: rows.filter((row) => row.bucket === 'cancelled'),
    badge: rows.filter((row) => row.bucket === 'overdue' || row.bucket === 'today').length,
  }
}

export async function createFollowup(input: { leadId: string; dueAt: string; timezone?: string; type?: string; notes?: string; campaignId?: string | null; interactionId?: string | null; productId?: string | null; priority?: string }) {
  if (!input.leadId || !input.dueAt) throw new Error('Lead and due time are required')
  const { data, error } = await supabaseServer.from('prospecting_followups').insert({
    lead_id: input.leadId,
    campaign_id: input.campaignId || null,
    interaction_id: input.interactionId || null,
    product_id: input.productId || null,
    operator: await operatorName(),
    due_at: input.dueAt,
    timezone: input.timezone || 'Europe/Copenhagen',
    followup_type: input.type || 'call_back',
    priority: input.priority || 'normal',
    notes: input.notes || null,
  }).select('*').single()
  dbError(error)
  await supabaseServer.from('prospecting_leads').update({ next_follow_up_at: input.dueAt, lifecycle_stage: 'follow_up_scheduled', updated_at: new Date().toISOString() }).eq('id', input.leadId)
  await recordEvent({ leadId: input.leadId, campaignId: input.campaignId, interactionId: input.interactionId, eventType: 'follow_up_scheduled', idempotencyKey: `followup:${data.id}`, notes: input.notes })
  return data
}

export async function updateFollowup(id: string, patch: { status?: string; dueAt?: string; notes?: string; completionOutcome?: string }) {
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (patch.status) update.status = patch.status
  if (patch.dueAt) update.due_at = patch.dueAt
  if (patch.notes != null) update.notes = patch.notes
  if (patch.completionOutcome) update.completion_outcome = patch.completionOutcome
  if (patch.status === 'completed') update.completed_at = new Date().toISOString()
  if (patch.status === 'snoozed' && patch.dueAt) update.status = 'open'
  const { data, error } = await supabaseServer.from('prospecting_followups').update(update).eq('id', id).select('*').single()
  dbError(error)
  if (patch.status === 'completed') {
    await recordEvent({ leadId: data.lead_id, campaignId: data.campaign_id, eventType: 'follow_up_completed', idempotencyKey: `followup-done:${id}`, notes: patch.completionOutcome })
  }
  return data
}
