import { supabaseServer } from '@/lib/db/supabaseServer'
import type { PreviewFunnel } from './funnel'

export const VISIT_STAGES = ['visited', 'seen', 'unseen', 'offer', 'cta', 'paid'] as const
export type VisitStage = typeof VISIT_STAGES[number]

const PAGE = 1000
const VISIT_EVENTS = ['preview_viewed', 'smart_preview_open']

export interface VisitRow {
  attribution_id: string
  event: string
  created_at: string
  occurred_at?: string | null
}

/** A look is the first counted view, or a later open recorded for that visit. */
export function visitTime(row: VisitRow): string {
  return row.occurred_at || row.created_at
}

export function visitsByAttribution(rows: VisitRow[]): Record<string, string[]> {
  const visits: Record<string, string[]> = {}
  for (const row of rows) {
    if (!VISIT_EVENTS.includes(row.event as typeof VISIT_EVENTS[number])) continue
    const at = visitTime(row)
    if (!at) continue
    const list = visits[row.attribution_id] ||= []
    list.push(at)
  }
  for (const list of Object.values(visits)) list.sort()
  return visits
}

export function looksInWindow(times: string[] | undefined, from?: string, to?: string): string[] {
  if (!times?.length) return []
  const start = from ? Date.parse(from) : Number.NEGATIVE_INFINITY
  const end = to ? Date.parse(to) : Number.POSITIVE_INFINITY
  if (Number.isNaN(start) || Number.isNaN(end)) return []
  return times.filter((at) => {
    const time = Date.parse(at)
    return !Number.isNaN(time) && time >= start && time < end
  })
}

export function reachedStage(funnel: PreviewFunnel | null | undefined, stage: string): boolean {
  if (!stage) return true
  if (!funnel) return false
  if (stage === 'visited') return funnel.visitors > 0
  if (stage === 'seen') return funnel.offerImpressions > 0
  if (stage === 'unseen') return funnel.visitors > 0 && funnel.offerImpressions === 0
  if (stage === 'offer') return funnel.offerOpens > 0
  if (stage === 'cta') return funnel.ctaClicks > 0
  if (stage === 'paid') return funnel.subscriptions > 0
  return true
}

export async function loadVisitTimes(attributionIds: string[]): Promise<Record<string, string[]>> {
  const ids = Array.from(new Set(attributionIds.filter(Boolean)))
  if (!ids.length) return {}
  const rows: VisitRow[] = []
  for (let index = 0; index < ids.length; index += 80) {
    const group = ids.slice(index, index + 80)
    for (let from = 0; from < 20000; from += PAGE) {
      let query = supabaseServer
        .from('preview_events')
        .select('attribution_id, event, created_at, occurred_at')
        .in('event', VISIT_EVENTS)
        .in('attribution_id', group)
        .order('created_at', { ascending: true })
        .range(from, from + PAGE - 1)
      let { data, error } = await query
      if (error?.message.includes('occurred_at')) {
        const retry = await supabaseServer
          .from('preview_events')
          .select('attribution_id, event, created_at')
          .in('event', ['preview_viewed'])
          .in('attribution_id', group)
          .order('created_at', { ascending: true })
          .range(from, from + PAGE - 1)
        data = retry.data as typeof data
        error = retry.error
      }
      if (error) {
        console.error('[preview-visits]', error.message)
        break
      }
      rows.push(...((data || []) as VisitRow[]))
      if (!data || data.length < PAGE) break
    }
  }
  return visitsByAttribution(rows)
}
