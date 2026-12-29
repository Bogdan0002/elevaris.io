import { demoPath } from '@/lib/ai-chat/store'
import { dbError, supabaseServer } from './db'
import { recordEvent } from './events'
import { websiteDomain } from './urls'

export async function linkedAssets(lead: { id: string; place_id?: string | null; website_domain?: string | null; business_name: string; phone_e164?: string | null }) {
  const previews = await supabaseServer.from('client_previews').select('id,slug,status,config,created_at').order('created_at', { ascending: false }).limit(500)
  const matches = (previews.data || []).filter((row) => {
    const config = row.config || {}
    const place = config.placeId || config.googleBusinessProfile?.placeId
    const phone = String(config.business?.phone || '').replace(/\D/g, '')
    const leadPhone = String(lead.phone_e164 || '').replace(/\D/g, '')
    return (lead.place_id && place === lead.place_id) || (leadPhone && phone && phone.endsWith(leadPhone.slice(-10))) || (config.business?.name && config.business.name === lead.business_name)
  }).map((row) => ({ id: row.id, slug: row.slug, url: `https://www.elevaris.app/p/${row.slug}`, status: row.status }))

  let demos: Array<{ id: string; url: string; status: string }> = []
  if (lead.website_domain) {
    const found = await supabaseServer.from('ai_chat_demos').select('id,slug,token,status,domain').eq('domain', lead.website_domain).order('created_at', { ascending: false }).limit(10)
    if (!found.error) demos = (found.data || []).map((demo) => ({ id: demo.id, url: demoPath(demo), status: demo.status }))
  }
  return { previews: matches, demos }
}

export async function recordAsset(input: { leadId: string; kind: string; url?: string; previewSlug?: string; aiDemoId?: string; campaignId?: string | null; productId?: string | null; status?: string }) {
  const { data, error } = await supabaseServer.from('prospecting_assets').insert({
    lead_id: input.leadId,
    campaign_id: input.campaignId || null,
    product_id: input.productId || null,
    kind: input.kind,
    status: input.status || 'generated',
    preview_slug: input.previewSlug || null,
    ai_demo_id: input.aiDemoId || null,
    url: input.url || null,
  }).select('*').single()
  dbError(error)
  await recordEvent({
    leadId: input.leadId, campaignId: input.campaignId, assetId: data.id, productId: input.productId,
    eventType: input.kind === 'ai_demo' ? 'ai_demo_created' : 'website_preview_created',
    idempotencyKey: `asset:${data.id}`,
  })
  return data
}

export async function markAsset(id: string, status: 'copied' | 'sent' | 'opened') {
  const patch: Record<string, unknown> = { status }
  if (status === 'copied') patch.copied_at = new Date().toISOString()
  if (status === 'sent') patch.sent_at = new Date().toISOString()
  if (status === 'opened') patch.opened_at = new Date().toISOString()
  const { data, error } = await supabaseServer.from('prospecting_assets').update(patch).eq('id', id).select('*').single()
  dbError(error)
  if (status === 'sent') {
    await supabaseServer.from('prospecting_interactions').insert({
      lead_id: data.lead_id, interaction_type: 'demo_sent', channel: 'manual', direction: 'outbound', demo_sent: true, attempted: false,
      idempotency_key: `asset-sent:${id}`, notes: 'Marked manually as sent',
    })
    await recordEvent({ leadId: data.lead_id, assetId: id, eventType: 'demo_sent', idempotencyKey: `asset-sent-event:${id}` })
  }
  return data
}

export function previewPrefillUrl(lead: Record<string, any>) {
  const params = new URLSearchParams()
  if (lead.business_name) params.set('name', lead.business_name)
  if (lead.city) params.set('city', lead.city)
  if (lead.state_code) params.set('state', lead.state_code)
  if (lead.phone_original || lead.phone_e164) params.set('phone', lead.phone_original || lead.phone_e164)
  if (lead.address) params.set('address', lead.address)
  if (lead.place_id) params.set('placeId', lead.place_id)
  if (lead.website_url) params.set('website', lead.website_url)
  if (lead.description) params.set('description', String(lead.description).slice(0, 500))
  if (lead.industry) params.set('industry', lead.industry)
  params.set('prospect', lead.id)
  return `/preview?${params.toString()}`
}

export function demoPrefillUrl(lead: Record<string, any>) {
  const params = new URLSearchParams()
  if (lead.website_url) params.set('url', lead.website_url)
  if (lead.id) params.set('prospect', lead.id)
  return `/preview/ai-chat?${params.toString()}`
}

export { websiteDomain }
