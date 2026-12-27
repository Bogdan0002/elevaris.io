import { supabaseServer } from '@/lib/db/supabaseServer'
import type { SmartRow } from './events'
import { listPreviews } from './repo'
import { buildVisitors, filterVisitors, journeys, summarize, type Journey, type PreviewInfo, type SmartAnalytics, type SmartFilters } from './smart-analytics'

const PAGE = 1000
const MAX_ROWS = 60_000
const DAY = 24 * 60 * 60 * 1000

export interface SmartReport {
  /** False until migration 006 has been run in Supabase. */
  ready: boolean
  /** True when the period holds more events than are read at once; the oldest ones are left out then. */
  truncated: boolean
  /** First detailed event ever stored. Nothing before it can be shown. */
  since: string | null
  unlinkedPayments: number
  options: { industries: string[]; previews: Array<{ slug: string; name: string }>; versions: string[]; scenarios: string[] }
  data: SmartAnalytics | null
  journeys: Journey[] | null
}

async function loadRows(from?: string, to?: string, attributionId?: string): Promise<{ rows: SmartRow[]; ready: boolean; truncated: boolean }> {
  const rows: SmartRow[] = []
  for (let start = 0; start < MAX_ROWS; start += PAGE) {
    let query = supabaseServer.from('preview_events')
      .select('attribution_id, event, event_key, visitor_id, session_id, run_id, path, occurred_at, tracking_version, metadata')
      .not('tracking_version', 'is', null)
      .order('occurred_at', { ascending: false })
      .order('id', { ascending: false })
      .range(start, start + PAGE - 1)
    if (from) query = query.gte('occurred_at', `${from}T00:00:00Z`)
    if (to) query = query.lt('occurred_at', new Date(Date.parse(`${to}T00:00:00Z`) + DAY).toISOString())
    if (attributionId) query = query.eq('attribution_id', attributionId)
    const { data, error } = await query
    if (error) {
      if (error.code === '42703' || error.code === 'PGRST204') return { rows: [], ready: false, truncated: false }
      throw new Error(error.message)
    }
    rows.push(...((data || []) as SmartRow[]))
    if (!data || data.length < PAGE) return { rows, ready: true, truncated: false }
  }
  return { rows, ready: true, truncated: true }
}

export async function getSmartReport(filters: SmartFilters & { from?: string; to?: string }): Promise<SmartReport> {
  const previews = (await listPreviews({ order: 'desc' })).flatMap((row): PreviewInfo[] => {
    const config = row.config as { attributionId?: string; business?: { name?: string } }
    return config.attributionId ? [{ attributionId: config.attributionId, slug: row.slug, name: config.business?.name || row.slug, industry: row.niche || 'unknown' }] : []
  })
  const only = filters.preview ? previews.find((item) => item.slug === filters.preview) : undefined
  const [{ rows, ready, truncated }, first] = await Promise.all([
    loadRows(filters.from, filters.to, only?.attributionId),
    supabaseServer.from('preview_events').select('occurred_at').not('tracking_version', 'is', null).order('occurred_at', { ascending: true }).limit(1),
  ])

  const { visitors, unlinkedPayments } = buildVisitors(rows, previews)
  const shown = filterVisitors(visitors, filters)
  const seen = new Map(visitors.map((visitor) => [visitor.preview.slug, visitor.preview]))
  if (only) seen.set(only.slug, only)
  const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean))).sort()

  return {
    ready,
    truncated,
    since: (first.data?.[0] as { occurred_at?: string } | undefined)?.occurred_at || null,
    unlinkedPayments,
    options: {
      industries: unique(visitors.map((visitor) => visitor.preview.industry)),
      previews: Array.from(seen.values()).map(({ slug, name }) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name)),
      versions: unique(visitors.map((visitor) => visitor.ui)),
      scenarios: unique(visitors.flatMap((visitor) => visitor.runs.map((run) => run.scenario))),
    },
    data: ready ? summarize(shown) : null,
    journeys: only ? journeys(shown) : null,
  }
}
