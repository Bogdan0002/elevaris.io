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

function emptyFunnel(): PreviewFunnel {
  return { visitors: 0, engaged: 0, offerImpressions: 0, offerOpens: 0, ctaClicks: 0, salesPageViews: 0, inquiries: 0, checkouts: 0, subscriptions: 0 }
}

export async function getFunnels(attributionIds: string[]): Promise<Record<string, PreviewFunnel>> {
  const ids = Array.from(new Set(attributionIds.filter(Boolean)))
  if (!ids.length) return {}
  const { data, error } = await supabaseServer
    .from('preview_events')
    .select('attribution_id, event, event_key, created_at')
    .in('attribution_id', ids)
    .limit(20000)
  if (error) {
    console.error('[preview-funnel]', error.message)
    return {}
  }

  const funnels: Record<string, PreviewFunnel> = {}
  // A visitor seen before and after an offer UI change has one row per version; count them once.
  const seen = new Set<string>()
  for (const row of data || []) {
    const funnel = funnels[row.attribution_id] ||= emptyFunnel()
    const field = COUNTED[row.event]
    const unique = baseEventKey(row.event_key || '')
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
