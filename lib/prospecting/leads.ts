import { closingWithinHour, inCallingWindow, openState } from './hours'
import { matchLead } from './dedupe'
import { normalizeLeadInput } from './normalize'
import { dbError, supabaseServer } from './db'
import { recordEvent } from './events'
import type { LeadInput, MatchCandidate } from './types'
import { localMinutes } from './timezone'

export interface LeadFilters {
  search?: string
  campaignId?: string
  industry?: string
  country?: string
  state?: string
  city?: string
  timezone?: string
  hasPhone?: string
  hasWebsite?: string
  websiteType?: string
  websiteQuality?: string
  ratingMin?: number
  ratingMax?: number
  reviewsMin?: number
  reviewsMax?: number
  trafficMin?: number
  trafficMax?: number
  aiChatbot?: string
  liveChat?: string
  booking?: string
  productId?: string
  priority?: string
  stage?: string
  lastOutcome?: string
  neverCalled?: boolean
  previouslyCalled?: boolean
  callsMin?: number
  answered?: boolean
  pitched?: boolean
  demoSent?: boolean
  sms?: boolean
  followUpDue?: boolean
  overdue?: boolean
  won?: boolean
  lost?: boolean
  tag?: string
  source?: string
  assigned?: string
  openNow?: boolean
  callingWindow?: boolean
  closingSoon?: boolean
  localFrom?: string
  localTo?: string
  importedFrom?: string
  importedTo?: string
  contactedFrom?: string
  contactedTo?: string
  includeArchived?: boolean
  sort?: string
  direction?: 'asc' | 'desc'
  page?: number
  pageSize?: number
}

const LIST_COLUMNS = 'id,business_name,phone_original,phone_e164,website_url,website_domain,website_type,website_quality,city,state_code,timezone,google_rating,google_review_count,lifecycle_stage,last_call_outcome,last_contacted_at,next_follow_up_at,priority,do_not_contact,invalid_number,call_attempts,primary_product_id,tags,industry,business_hours,created_at,opportunity_status,owner_name'

function applySqlFilters(query: any, filters: LeadFilters) {
  if (!filters.includeArchived) query = query.eq('archived', false)
  if (filters.industry) query = query.ilike('industry', `%${filters.industry}%`)
  if (filters.country) query = query.eq('country', filters.country)
  if (filters.state) query = query.eq('state_code', filters.state.toUpperCase())
  if (filters.city) query = query.ilike('city', `%${filters.city}%`)
  if (filters.timezone) query = query.eq('timezone', filters.timezone)
  if (filters.hasPhone === 'yes') query = query.not('phone_e164', 'is', null)
  if (filters.hasPhone === 'no') query = query.is('phone_e164', null)
  if (filters.hasWebsite === 'yes') query = query.not('website_url', 'is', null)
  if (filters.hasWebsite === 'no') query = query.is('website_url', null)
  if (filters.websiteType) query = query.eq('website_type', filters.websiteType)
  if (filters.websiteQuality) query = query.eq('website_quality', filters.websiteQuality)
  if (filters.ratingMin != null) query = query.gte('google_rating', filters.ratingMin)
  if (filters.ratingMax != null) query = query.lte('google_rating', filters.ratingMax)
  if (filters.reviewsMin != null) query = query.gte('google_review_count', filters.reviewsMin)
  if (filters.reviewsMax != null) query = query.lte('google_review_count', filters.reviewsMax)
  if (filters.trafficMin != null) query = query.gte('estimated_monthly_traffic', filters.trafficMin)
  if (filters.trafficMax != null) query = query.lte('estimated_monthly_traffic', filters.trafficMax)
  if (filters.aiChatbot) query = query.eq('ai_chatbot', filters.aiChatbot)
  if (filters.liveChat) query = query.eq('live_chat', filters.liveChat)
  if (filters.booking) query = query.eq('online_booking', filters.booking)
  if (filters.productId) query = query.eq('primary_product_id', filters.productId)
  if (filters.priority) query = query.eq('priority', filters.priority)
  if (filters.stage) query = query.eq('lifecycle_stage', filters.stage)
  if (filters.lastOutcome) query = query.eq('last_call_outcome', filters.lastOutcome)
  if (filters.neverCalled) query = query.eq('call_attempts', 0)
  if (filters.previouslyCalled) query = query.gt('call_attempts', 0)
  if (filters.callsMin != null) query = query.gte('call_attempts', filters.callsMin)
  if (filters.answered) query = query.eq('answered_once', true)
  if (filters.pitched) query = query.eq('pitched_once', true)
  if (filters.won) query = query.eq('lifecycle_stage', 'won')
  if (filters.lost) query = query.eq('lifecycle_stage', 'lost')
  if (filters.tag) query = query.contains('tags', [filters.tag])
  if (filters.source) query = query.eq('source', filters.source)
  if (filters.assigned) query = query.eq('assigned_operator', filters.assigned)
  if (filters.importedFrom) query = query.gte('created_at', filters.importedFrom)
  if (filters.importedTo) query = query.lt('created_at', filters.importedTo)
  if (filters.contactedFrom) query = query.gte('last_contacted_at', filters.contactedFrom)
  if (filters.contactedTo) query = query.lt('last_contacted_at', filters.contactedTo)
  if (filters.followUpDue) query = query.lte('next_follow_up_at', new Date().toISOString()).not('next_follow_up_at', 'is', null)
  if (filters.overdue) query = query.lt('next_follow_up_at', new Date().toISOString())
  if (filters.search) {
    const term = filters.search.replace(/[%_,]/g, ' ').trim()
    if (term) query = query.or(`business_name.ilike.%${term}%,phone_e164.ilike.%${term}%,phone_original.ilike.%${term}%,city.ilike.%${term}%,website_domain.ilike.%${term}%`)
  }
  return query
}

function needsTimeFilter(filters: LeadFilters) {
  return Boolean(filters.openNow || filters.callingWindow || filters.closingSoon || filters.localFrom || filters.localTo || filters.demoSent || filters.sms || filters.campaignId)
}

async function campaignLeadIds(campaignId: string): Promise<string[]> {
  const ids: string[] = []
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await supabaseServer.from('prospecting_campaign_leads').select('lead_id').eq('campaign_id', campaignId).range(from, from + 999)
    dbError(error)
    ids.push(...(data || []).map((row) => row.lead_id))
    if (!data || data.length < 1000) break
  }
  return ids
}

async function leadIdsWithFlag(column: 'demo_sent' | 'sms_sent'): Promise<Set<string>> {
  const ids = new Set<string>()
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await supabaseServer.from('prospecting_interactions').select('lead_id').eq(column, true).eq('voided', false).range(from, from + 999)
    dbError(error)
    for (const row of data || []) ids.add(row.lead_id)
    if (!data || data.length < 1000) break
  }
  return ids
}

function timeMatch(row: any, filters: LeadFilters, windowStart: string, windowEnd: string, now: Date) {
  if (filters.openNow && openState(row.business_hours, row.timezone, now) !== 'open') return false
  if (filters.closingSoon && !closingWithinHour(row.business_hours, row.timezone, now)) return false
  if (filters.callingWindow && inCallingWindow(row.timezone, windowStart, windowEnd, now) !== true) return false
  if ((filters.localFrom || filters.localTo) && row.timezone) {
    const minutes = localMinutes(now, row.timezone)
    if (filters.localFrom) {
      const [h, m] = filters.localFrom.split(':').map(Number)
      if (minutes < h * 60 + m) return false
    }
    if (filters.localTo) {
      const [h, m] = filters.localTo.split(':').map(Number)
      if (minutes >= h * 60 + m) return false
    }
  } else if (filters.localFrom || filters.localTo) return false
  return true
}

export async function listLeads(filters: LeadFilters) {
  const page = Math.max(1, filters.page || 1)
  const pageSize = Math.min(100, Math.max(10, filters.pageSize || 50))
  const sort = ['business_name', 'city', 'google_rating', 'google_review_count', 'last_contacted_at', 'next_follow_up_at', 'created_at', 'call_attempts'].includes(filters.sort || '') ? filters.sort! : 'created_at'
  const ascending = filters.direction === 'asc'
  let campaignIds: string[] | null = null
  if (filters.campaignId) {
    campaignIds = await campaignLeadIds(filters.campaignId)
    if (!campaignIds.length) return { rows: [], total: 0, page, pageSize }
  }

  const settings = await supabaseServer.from('prospecting_settings').select('calling_window_start,calling_window_end').eq('id', 'workspace').maybeSingle()
  const windowStart = settings.data?.calling_window_start || '09:00'
  const windowEnd = settings.data?.calling_window_end || '17:00'
  const demoIds = filters.demoSent ? await leadIdsWithFlag('demo_sent') : null
  const smsIds = filters.sms ? await leadIdsWithFlag('sms_sent') : null

  const campaignSet = campaignIds ? new Set(campaignIds) : null
  const scan = needsTimeFilter(filters) || Boolean(demoIds) || Boolean(smsIds) || Boolean(campaignSet && campaignSet.size > 150)

  if (!scan && campaignSet && campaignSet.size <= 150) {
    let query = supabaseServer.from('prospecting_leads').select(LIST_COLUMNS, { count: 'exact' }).in('id', Array.from(campaignSet))
    query = applySqlFilters(query, filters)
    const from = (page - 1) * pageSize
    const { data, error, count } = await query.order(sort, { ascending, nullsFirst: false }).range(from, from + pageSize - 1)
    dbError(error)
    return { rows: data || [], total: count || 0, page, pageSize }
  }

  if (!scan) {
    let query = supabaseServer.from('prospecting_leads').select(LIST_COLUMNS, { count: 'exact' })
    query = applySqlFilters(query, filters)
    const from = (page - 1) * pageSize
    const { data, error, count } = await query.order(sort, { ascending, nullsFirst: false }).range(from, from + pageSize - 1)
    dbError(error)
    return { rows: data || [], total: count || 0, page, pageSize }
  }

  const matched: any[] = []
  for (let from = 0; from < 50000; from += 1000) {
    let query = supabaseServer.from('prospecting_leads').select(LIST_COLUMNS)
    query = applySqlFilters(query, filters)
    const { data, error } = await query.order(sort, { ascending, nullsFirst: false }).range(from, from + 999)
    dbError(error)
    const rows = (data || []).filter((row) => {
      if (campaignSet && !campaignSet.has(row.id)) return false
      if (demoIds && !demoIds.has(row.id)) return false
      if (smsIds && !smsIds.has(row.id)) return false
      return timeMatch(row, filters, windowStart, windowEnd, new Date())
    })
    matched.push(...rows)
    if (!data || data.length < 1000) break
  }
  const start = (page - 1) * pageSize
  return { rows: matched.slice(start, start + pageSize), total: matched.length, page, pageSize }
}

async function candidatesFor(lead: ReturnType<typeof normalizeLeadInput>): Promise<MatchCandidate[]> {
  const found: MatchCandidate[] = []
  const push = (rows: any[] | null) => {
    for (const row of rows || []) {
      if (!found.some((item) => item.id === row.id)) {
        found.push({
          id: row.id, businessName: row.business_name, placeId: row.place_id, phoneE164: row.phone_e164,
          websiteDomain: row.website_domain, city: row.city, stateCode: row.state_code, address: row.address,
          source: row.source, externalIds: row.external_ids,
        })
      }
    }
  }
  if (lead.placeId) {
    const { data, error } = await supabaseServer.from('prospecting_leads').select('id,business_name,place_id,phone_e164,website_domain,city,state_code,address,source,external_ids').eq('place_id', lead.placeId).limit(5)
    dbError(error)
    push(data)
  }
  if (lead.phoneE164) {
    const { data, error } = await supabaseServer.from('prospecting_leads').select('id,business_name,place_id,phone_e164,website_domain,city,state_code,address,source,external_ids').eq('phone_e164', lead.phoneE164).limit(10)
    dbError(error)
    push(data)
  }
  if (lead.websiteDomain) {
    const { data, error } = await supabaseServer.from('prospecting_leads').select('id,business_name,place_id,phone_e164,website_domain,city,state_code,address,source,external_ids').eq('website_domain', lead.websiteDomain).limit(10)
    dbError(error)
    push(data)
  }
  if (lead.businessName && lead.address) {
    const { data, error } = await supabaseServer.from('prospecting_leads').select('id,business_name,place_id,phone_e164,website_domain,city,state_code,address,source,external_ids').ilike('business_name', lead.businessName).eq('address', lead.address).limit(5)
    dbError(error)
    push(data)
  }
  return found
}

export async function findDuplicate(input: LeadInput) {
  const lead = normalizeLeadInput(input)
  const match = matchLead(lead, await candidatesFor(lead))
  return { lead, match }
}

export function leadInsert(lead: ReturnType<typeof normalizeLeadInput>) {
  return {
    business_name: lead.businessName,
    alternative_name: lead.alternativeName || null,
    industry: lead.industry || null,
    category: lead.category || null,
    additional_categories: lead.additionalCategories || [],
    description: lead.description || null,
    place_id: lead.placeId || null,
    google_maps_url: lead.googleMapsUrl || null,
    google_profile_url: lead.googleProfileUrl || null,
    external_ids: lead.externalIds || {},
    source: lead.source || null,
    import_reference: lead.importReference || null,
    phone_original: lead.phoneOriginal || null,
    phone_e164: lead.phoneE164,
    phone_valid: lead.phoneValid,
    email: lead.email || null,
    website_url: lead.websiteUrl || null,
    website_domain: lead.websiteDomain,
    website_type: lead.websiteType,
    facebook_url: lead.facebookUrl || null,
    instagram_url: lead.instagramUrl || null,
    linkedin_url: lead.linkedinUrl || null,
    address: lead.address || null,
    city: lead.city || null,
    state: lead.state || null,
    state_code: lead.stateCode || null,
    postal_code: lead.postalCode || null,
    country: lead.country || 'US',
    latitude: lead.latitude ?? null,
    longitude: lead.longitude ?? null,
    timezone: lead.timezone,
    timezone_source: lead.timezoneSource,
    timezone_confidence: lead.timezoneConfidence,
    google_rating: lead.googleRating ?? null,
    google_review_count: lead.googleReviewCount ?? null,
    operating_status: lead.operatingStatus || null,
    business_hours: lead.businessHours || null,
    owner_name: lead.ownerName || null,
    sales_notes: lead.notes || null,
    invalid_number: lead.invalidNumber,
    metadata: lead.metadata || {},
    ai_chatbot: null,
    live_chat: null,
    online_booking: null,
    quote_form: null,
    contact_form: null,
  }
}

export async function isSuppressed(phoneE164: string | null): Promise<boolean> {
  if (!phoneE164) return false
  const { data, error } = await supabaseServer.from('prospecting_suppressions').select('id').eq('phone_e164', phoneE164).limit(1)
  dbError(error)
  return Boolean(data?.length)
}

export async function createLead(input: LeadInput, campaignId?: string | null) {
  const { lead, match } = await findDuplicate(input)
  if (!lead.businessName) throw new Error('Business name is required')
  if (await isSuppressed(lead.phoneE164)) throw new Error('This phone number is on the do-not-contact list')
  if (match.kind !== 'none' && match.kind !== 'ambiguous' && match.leadId) {
    if (campaignId) await addToCampaign(campaignId, [match.leadId])
    return { id: match.leadId, duplicate: true, match }
  }
  if (match.kind === 'ambiguous') return { id: match.leadId || null, duplicate: true, match, ambiguous: true }
  const { data, error } = await supabaseServer.from('prospecting_leads').insert(leadInsert(lead)).select('id').single()
  dbError(error)
  if (!data) throw new Error('The lead could not be saved')
  if (campaignId) await addToCampaign(campaignId, [data.id])
  await recordEvent({ leadId: data.id, campaignId, eventType: 'prospect_created', idempotencyKey: `created:${data.id}` })
  return { id: data.id as string, duplicate: false, match }
}

export async function addToCampaign(campaignId: string, leadIds: string[]) {
  if (!leadIds.length) return 0
  const rows = leadIds.map((leadId) => ({ campaign_id: campaignId, lead_id: leadId }))
  const { error } = await supabaseServer.from('prospecting_campaign_leads').upsert(rows, { onConflict: 'campaign_id,lead_id', ignoreDuplicates: true })
  dbError(error)
  return leadIds.length
}

export async function getLead(id: string) {
  const { data, error } = await supabaseServer.from('prospecting_leads').select('*').eq('id', id).maybeSingle()
  dbError(error)
  if (!data) throw new Error('This lead does not exist')
  const [memberships, interactions, followups, opportunities, assets, events] = await Promise.all([
    supabaseServer.from('prospecting_campaign_leads').select('campaign_id,added_at,prospecting_campaigns(id,name,status)').eq('lead_id', id),
    supabaseServer.from('prospecting_interactions').select('*').eq('lead_id', id).order('occurred_at', { ascending: false }).limit(100),
    supabaseServer.from('prospecting_followups').select('*').eq('lead_id', id).order('due_at', { ascending: true }),
    supabaseServer.from('prospecting_opportunities').select('*').eq('lead_id', id).order('created_at', { ascending: false }),
    supabaseServer.from('prospecting_assets').select('*').eq('lead_id', id).order('generated_at', { ascending: false }),
    supabaseServer.from('prospecting_events').select('*').eq('lead_id', id).order('occurred_at', { ascending: false }).limit(100),
  ])
  dbError(memberships.error)
  dbError(interactions.error)
  dbError(followups.error)
  dbError(opportunities.error)
  dbError(assets.error)
  dbError(events.error)
  return { lead: data, campaigns: memberships.data || [], interactions: interactions.data || [], followups: followups.data || [], opportunities: opportunities.data || [], assets: assets.data || [], events: events.data || [] }
}

const PATCHABLE = new Set([
  'business_name', 'alternative_name', 'industry', 'category', 'description', 'phone_original', 'email', 'website_url',
  'facebook_url', 'instagram_url', 'linkedin_url', 'address', 'city', 'state', 'state_code', 'postal_code', 'country',
  'timezone', 'owner_name', 'contact_person', 'contact_role', 'direct_phone', 'direct_email', 'website_type', 'website_quality',
  'website_status', 'website_platform', 'ai_chatbot', 'live_chat', 'online_booking', 'quote_form', 'contact_form', 'clear_cta',
  'mobile_friendly', 'modern_design', 'online_payments', 'website_mobile_quality', 'estimated_monthly_traffic', 'traffic_source',
  'traffic_period', 'traffic_estimated_at', 'traffic_confidence', 'technical_notes', 'visual_notes', 'improvement_opportunity',
  'observation', 'opportunity_tags', 'lifecycle_stage', 'priority', 'assigned_operator', 'primary_product_id', 'sales_notes',
  'tags', 'lost_reason', 'ghl_contact_id', 'ghl_contact_url', 'quoted_monthly_price', 'quoted_setup_fee', 'potential_monthly_revenue',
])

export async function updateLead(id: string, patch: Record<string, unknown>) {
  const clean: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(patch)) if (PATCHABLE.has(key)) clean[key] = value
  if (typeof clean.phone_original === 'string') {
    const normalized = normalizeLeadInput({ businessName: 'x', phoneOriginal: clean.phone_original })
    clean.phone_e164 = normalized.phoneE164
    clean.phone_valid = normalized.phoneValid
    clean.invalid_number = normalized.invalidNumber
  }
  if (typeof clean.website_url === 'string') {
    const normalized = normalizeLeadInput({ businessName: 'x', websiteUrl: clean.website_url })
    clean.website_url = normalized.websiteUrl
    clean.website_domain = normalized.websiteDomain
    if (!clean.website_type) clean.website_type = normalized.websiteType
  }
  if (clean.timezone) {
    clean.timezone_source = 'manual'
    clean.timezone_confidence = 'high'
  }
  clean.updated_at = new Date().toISOString()
  const { data, error } = await supabaseServer.from('prospecting_leads').update(clean).eq('id', id).select('*').single()
  dbError(error)
  return data
}

export async function bulkLeads(ids: string[], action: string, payload: Record<string, unknown>) {
  if (!ids.length) throw new Error('Select at least one lead')
  if (ids.length > 500) throw new Error('Select 500 leads or fewer')
  if (action === 'archive') {
    const { error } = await supabaseServer.from('prospecting_leads').update({ archived: true, updated_at: new Date().toISOString() }).in('id', ids)
    dbError(error)
    return { updated: ids.length }
  }
  if (action === 'campaign_add' && typeof payload.campaignId === 'string') {
    await addToCampaign(payload.campaignId, ids)
    return { updated: ids.length }
  }
  if (action === 'campaign_remove' && typeof payload.campaignId === 'string') {
    const { error } = await supabaseServer.from('prospecting_campaign_leads').delete().eq('campaign_id', payload.campaignId).in('lead_id', ids)
    dbError(error)
    return { updated: ids.length }
  }
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (action === 'priority' && typeof payload.priority === 'string') patch.priority = payload.priority
  if (action === 'stage' && typeof payload.stage === 'string') patch.lifecycle_stage = payload.stage
  if (action === 'assign' && typeof payload.operator === 'string') patch.assigned_operator = payload.operator
  if (action === 'tags' && Array.isArray(payload.tags)) patch.tags = payload.tags
  if (action === 'followup' && typeof payload.dueAt === 'string') patch.next_follow_up_at = payload.dueAt
  if (Object.keys(patch).length === 1) throw new Error('That bulk action is not supported')
  const { error } = await supabaseServer.from('prospecting_leads').update(patch).in('id', ids)
  dbError(error)
  if (action === 'followup' && typeof payload.dueAt === 'string') {
    const rows = ids.map((leadId) => ({ lead_id: leadId, due_at: payload.dueAt, followup_type: 'call_back', timezone: 'Europe/Copenhagen' }))
    const inserted = await supabaseServer.from('prospecting_followups').insert(rows)
    dbError(inserted.error)
  }
  return { updated: ids.length }
}
