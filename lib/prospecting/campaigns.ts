import { dbError, operatorName, supabaseServer } from './db'
import { recordEvent } from './events'

export async function listCampaigns() {
  const { data, error } = await supabaseServer.from('prospecting_campaigns').select('*').order('updated_at', { ascending: false })
  dbError(error)
  const campaigns = data || []
  const counts: Record<string, number> = {}
  for (const campaign of campaigns) {
    const { count, error: countError } = await supabaseServer.from('prospecting_campaign_leads').select('lead_id', { count: 'exact', head: true }).eq('campaign_id', campaign.id)
    dbError(countError)
    counts[campaign.id] = count || 0
  }
  return campaigns.map((campaign) => ({ ...campaign, lead_count: counts[campaign.id] || 0 }))
}

export async function createCampaign(input: Record<string, unknown>) {
  const name = String(input.name || '').trim()
  if (!name) throw new Error('Campaign name is required')
  const { data, error } = await supabaseServer.from('prospecting_campaigns').insert({
    name,
    description: String(input.description || ''),
    industry: input.industry || null,
    country: input.country || 'US',
    region: input.region || null,
    city: input.city || null,
    strategy: input.strategy || 'mixed',
    lead_source: input.lead_source || null,
    default_opener: input.default_opener || null,
    color: input.color || null,
    daily_call_goal: input.daily_call_goal || null,
    weekly_call_goal: input.weekly_call_goal || null,
    timezone: input.timezone || null,
    status: input.status || 'draft',
    created_by: await operatorName(),
  }).select('*').single()
  dbError(error)
  return data
}

export async function updateCampaign(id: string, input: Record<string, unknown>) {
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
  for (const key of ['name', 'description', 'industry', 'country', 'region', 'city', 'strategy', 'lead_source', 'default_opener', 'default_script_id', 'color', 'daily_call_goal', 'weekly_call_goal', 'timezone', 'status']) {
    if (key in input) patch[key] = input[key]
  }
  const { data, error } = await supabaseServer.from('prospecting_campaigns').update(patch).eq('id', id).select('*').single()
  dbError(error)
  return data
}

export async function duplicateCampaign(id: string) {
  const { data, error } = await supabaseServer.from('prospecting_campaigns').select('*').eq('id', id).single()
  dbError(error)
  const copy = await createCampaign({ ...data, name: `${data.name} copy`, status: 'draft' })
  return copy
}

export async function campaignDetail(id: string) {
  const { data, error } = await supabaseServer.from('prospecting_campaigns').select('*').eq('id', id).maybeSingle()
  dbError(error)
  if (!data) throw new Error('This campaign does not exist')
  const { count } = await supabaseServer.from('prospecting_campaign_leads').select('lead_id', { count: 'exact', head: true }).eq('campaign_id', id)
  const { data: members } = await supabaseServer.from('prospecting_campaign_leads').select('lead_id').eq('campaign_id', id).limit(5000)
  const leadIds = (members || []).map((row) => row.lead_id)
  let contactedElsewhere = 0
  if (leadIds.length) {
    const { data: leads } = await supabaseServer.from('prospecting_leads').select('id,call_attempts').in('id', leadIds.slice(0, 200))
    contactedElsewhere = (leads || []).filter((lead) => lead.call_attempts > 0).length
  }
  return { campaign: data, leadCount: count || 0, contactedElsewhere }
}

export async function removeCampaignLead(campaignId: string, leadId: string) {
  const { error } = await supabaseServer.from('prospecting_campaign_leads').delete().eq('campaign_id', campaignId).eq('lead_id', leadId)
  dbError(error)
  await recordEvent({ leadId, campaignId, eventType: 'removed_from_campaign', idempotencyKey: `remove:${campaignId}:${leadId}:${Date.now()}` })
}
