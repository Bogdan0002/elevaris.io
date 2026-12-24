import { supabaseServer } from '@/lib/db/supabaseServer'
import { baseEventKey } from './events'
import { offerVariantFor, variantFromUiVersion, type OfferVariant } from './offer-variant'

export interface PreviewFunnel {
  visitors: number
  engaged: number
  offerImpressions: number
  offerOpens: number
  offerEngaged: number
  scroll25: number
  scroll50: number
  scroll75: number
  scroll100: number
  pricingViews: number
  contactClicks: number
  ctaClicks: number
  salesPageViews: number
  inquiries: number
  checkouts: number
  subscriptions: number
  lastSeenAt?: string
}

export interface PreviewEventRow {
  attribution_id: string
  event: string
  event_key: string | null
  created_at: string
  metadata?: { offer_ui_version?: string; variant?: string; depth?: number } | null
}

export interface VariantFunnel {
  variant: OfferVariant
  previews: number
  visitors: number
  engaged: number
  offerImpressions: number
  offerOpens: number
  offerEngaged: number
  scroll25: number
  scroll50: number
  scroll75: number
  scroll100: number
  pricingViews: number
  contactClicks: number
  ctaClicks: number
  inquiries: number
  checkouts: number
  subscriptions: number
}

const COUNTED: Record<string, keyof Omit<PreviewFunnel, 'lastSeenAt' | 'scroll25' | 'scroll50' | 'scroll75' | 'scroll100'>> = {
  preview_viewed: 'visitors',
  preview_engaged: 'engaged',
  offer_impression: 'offerImpressions',
  offer_opened: 'offerOpens',
  offer_engaged: 'offerEngaged',
  pricing_viewed: 'pricingViews',
  contact_clicked: 'contactClicks',
  cta_clicked: 'ctaClicks',
  sales_page_viewed: 'salesPageViews',
  sales_inquiry: 'inquiries',
  checkout_started: 'checkouts',
  payment_succeeded: 'subscriptions',
}

const PAGE = 1000

export function emptyFunnel(): PreviewFunnel {
  return {
    visitors: 0, engaged: 0, offerImpressions: 0, offerOpens: 0, offerEngaged: 0,
    scroll25: 0, scroll50: 0, scroll75: 0, scroll100: 0, pricingViews: 0, contactClicks: 0,
    ctaClicks: 0, salesPageViews: 0, inquiries: 0, checkouts: 0, subscriptions: 0,
  }
}

export function emptyVariantFunnel(variant: OfferVariant): VariantFunnel {
  return {
    variant, previews: 0, visitors: 0, engaged: 0, offerImpressions: 0, offerOpens: 0, offerEngaged: 0,
    scroll25: 0, scroll50: 0, scroll75: 0, scroll100: 0, pricingViews: 0, contactClicks: 0,
    ctaClicks: 0, inquiries: 0, checkouts: 0, subscriptions: 0,
  }
}

export async function loadPreviewEvents(attributionIds?: string[]): Promise<PreviewEventRow[]> {
  const ids = attributionIds ? Array.from(new Set(attributionIds.filter(Boolean))) : null
  if (ids && !ids.length) return []
  const rows: PreviewEventRow[] = []
  const chunks = ids ? chunk(ids, 80) : [null]

  for (const group of chunks) {
    for (let from = 0; from < 20000; from += PAGE) {
      let query = supabaseServer
        .from('preview_events')
        .select('attribution_id, event, event_key, created_at, metadata')
        .order('created_at', { ascending: true })
        .range(from, from + PAGE - 1)
      if (group) query = query.in('attribution_id', group)
      let { data, error } = await query
      if (error?.message.includes('metadata')) {
        let fallback = supabaseServer
          .from('preview_events')
          .select('attribution_id, event, event_key, created_at')
          .order('created_at', { ascending: true })
          .range(from, from + PAGE - 1)
        if (group) fallback = fallback.in('attribution_id', group)
        const retry = await fallback
        data = retry.data as typeof data
        error = retry.error
      }
      if (error) {
        console.error('[preview-funnel]', error.message)
        break
      }
      rows.push(...((data || []) as PreviewEventRow[]))
      if (!data || data.length < PAGE) break
    }
  }
  return rows
}

function scrollField(depth: number | undefined, eventKey: string | null): keyof PreviewFunnel | null {
  const fromKey = eventKey?.match(/:(25|50|75|100)$/)?.[1]
  const value = depth || (fromKey ? Number(fromKey) : 0)
  if (value === 25) return 'scroll25'
  if (value === 50) return 'scroll50'
  if (value === 75) return 'scroll75'
  if (value === 100) return 'scroll100'
  return null
}

export function funnelsFromEvents(rows: PreviewEventRow[]): Record<string, PreviewFunnel> {
  const funnels: Record<string, PreviewFunnel> = {}
  // A visitor seen before and after an offer UI change has one row per version; count them once.
  const seen = new Set<string>()
  for (const row of rows) {
    const funnel = funnels[row.attribution_id] ||= emptyFunnel()
    const field = row.event === 'offer_scroll' ? scrollField(row.metadata?.depth, row.event_key) : COUNTED[row.event]
    const unique = `${row.attribution_id}:${baseEventKey(row.event_key || row.event)}`
    if (field && !seen.has(unique)) {
      seen.add(unique)
      if (field !== 'lastSeenAt') funnel[field] += 1
    }
    if (row.event !== 'preview_generated' && row.event !== 'preview_sent' && (!funnel.lastSeenAt || row.created_at > funnel.lastSeenAt)) {
      funnel.lastSeenAt = row.created_at
    }
  }
  return funnels
}

export function eventVariant(row: PreviewEventRow): OfferVariant {
  if (row.metadata?.variant === 'a' || row.metadata?.variant === 'b') return row.metadata.variant
  return variantFromUiVersion(row.metadata?.offer_ui_version) || offerVariantFor(row.attribution_id)
}

export function variantFunnelsFromEvents(rows: PreviewEventRow[], attributionIds: string[], assignedVariants?: Record<string, OfferVariant>): Record<OfferVariant, VariantFunnel> {
  const assigned = new Map(attributionIds.map((id) => [id, assignedVariants?.[id] || offerVariantFor(id)]))
  const result = { a: emptyVariantFunnel('a'), b: emptyVariantFunnel('b') }
  for (const variant of ['a', 'b'] as OfferVariant[]) {
    result[variant].previews = attributionIds.filter((id) => assigned.get(id) === variant).length
  }

  const seen = new Set<string>()
  for (const row of rows) {
    const variant = eventVariant(row)
    const funnel = result[variant]
    const field = row.event === 'offer_scroll' ? scrollField(row.metadata?.depth, row.event_key) : COUNTED[row.event]
    const unique = `${variant}:${row.attribution_id}:${baseEventKey(row.event_key || row.event)}`
    if (!field || field === 'salesPageViews' || seen.has(unique)) continue
    seen.add(unique)
    if (field in funnel) (funnel[field as keyof VariantFunnel] as number) += 1
  }
  return result
}

export async function getFunnels(attributionIds: string[]): Promise<Record<string, PreviewFunnel>> {
  return funnelsFromEvents(await loadPreviewEvents(attributionIds))
}

export async function offerImpressionsReady(): Promise<boolean> {
  const { error } = await supabaseServer.from('preview_events').select('metadata').limit(1)
  return !error
}

function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = []
  for (let index = 0; index < items.length; index += size) groups.push(items.slice(index, index + size))
  return groups
}
