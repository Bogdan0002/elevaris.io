import { dbError, operatorName, supabaseServer } from './db'

export async function recordEvent(input: {
  leadId?: string | null
  campaignId?: string | null
  sessionId?: string | null
  opportunityId?: string | null
  interactionId?: string | null
  assetId?: string | null
  productId?: string | null
  eventType: string
  channel?: string | null
  direction?: string | null
  notes?: string | null
  idempotencyKey: string
  correctionOf?: string | null
  metadata?: Record<string, unknown>
}) {
  const { error } = await supabaseServer.from('prospecting_events').insert({
    lead_id: input.leadId || null,
    campaign_id: input.campaignId || null,
    session_id: input.sessionId || null,
    opportunity_id: input.opportunityId || null,
    interaction_id: input.interactionId || null,
    asset_id: input.assetId || null,
    product_id: input.productId || null,
    operator: await operatorName(),
    event_type: input.eventType,
    channel: input.channel || null,
    direction: input.direction || null,
    notes: input.notes || null,
    idempotency_key: input.idempotencyKey,
    correction_of: input.correctionOf || null,
    metadata: input.metadata || {},
  })
  if (error && !/duplicate|unique/i.test(error.message)) dbError(error)
}
