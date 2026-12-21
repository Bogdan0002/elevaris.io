import { supabaseServer } from '@/lib/db/supabaseServer'
import { baseEventKey } from './events'

export interface PreviewFunnel {
  visitors: number
  engaged: number
  offerImpressions: number
  offerOpens: number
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
}

const COUNTED: Record<string, keyof Omit<PreviewFunnel, 'lastSeenAt'>> = {
  preview_viewed: 'visitors',
  preview_engaged: 'engaged',
  offer_impression: 'offerImpressions',
  offer_opened: 'offerOpens',
  cta_clicked: 'ctaClicks',
  sales_page_viewed: 'salesPageViews',
  sales_inquiry: 'inquiries',
  checkout_started: 'checkouts',
  payment_succeeded: 'subscriptions',
}

const PAGE = 1000

export function emptyFunnel(): PreviewFunnel {
  return { visitors: 0, engaged: 0, offerImpressions: 0, offerOpens: 0, ctaClicks: 0, salesPageViews: 0, inquiries: 0, checkouts: 0, subscriptions: 0 }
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
        .select('attribution_id, event, event_key, created_at')
        .order('created_at', { ascending: true })
        .range(from, from + PAGE - 1)
      if (group) query = query.in('attribution_id', group)
      const { data, error } = await query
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

export function funnelsFromEvents(rows: PreviewEventRow[]): Record<string, PreviewFunnel> {
  const funnels: Record<string, PreviewFunnel> = {}
  // A visitor seen before and after an offer UI change has one row per version; count them once.
  const seen = new Set<string>()
  for (const row of rows) {
    const funnel = funnels[row.attribution_id] ||= emptyFunnel()
    const field = COUNTED[row.event]
    const unique = `${row.attribution_id}:${baseEventKey(row.event_key || row.event)}`
    if (field && !seen.has(unique)) {
      seen.add(unique)
      funnel[field] += 1
    }
    if (row.event !== 'preview_generated' && row.event !== 'preview_sent' && (!funnel.lastSeenAt || row.created_at > funnel.lastSeenAt)) {
      funnel.lastSeenAt = row.created_at
    }
  }
  return funnels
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
