import { listPreviews } from './repo'
import { emptyFunnel, funnelsFromEvents, loadPreviewEvents, offerImpressionsReady, variantFunnelsFromEvents, type PreviewFunnel, type VariantFunnel } from './funnel'
import { offerVariantFor, type OfferVariant } from './offer-variant'

export interface StatsFilters {
  from?: string
  to?: string
  niche?: string
  template?: string
  status?: string
  search?: string
  stage?: string
}

export interface StatsRow {
  id: string
  slug: string
  name: string
  city: string
  state: string
  niche: string
  templateId: string
  status: string
  createdAt: string
  funnel: PreviewFunnel
  variant: OfferVariant
}

export interface PreviewStats {
  impressionsReady: boolean
  filters: StatsFilters
  options: { niches: string[]; templates: string[]; statuses: string[] }
  totals: {
    generated: number
    sent: number
    visited: number
    visitors: number
    engaged: number
    seen: number
    offerOpens: number
    ctaClicks: number
    inquiries: number
    checkouts: number
    converted: number
  }
  byDay: { date: string; generated: number; visited: number; converted: number }[]
  byTemplate: { templateId: string; generated: number; visited: number; seen: number; converted: number }[]
  byVariant: VariantFunnel[]
  rows: StatsRow[]
}

const STAGES: Record<string, (funnel: PreviewFunnel) => boolean> = {
  visited: (funnel) => funnel.visitors > 0,
  engaged: (funnel) => funnel.engaged > 0,
  seen: (funnel) => funnel.offerImpressions > 0,
  offer: (funnel) => funnel.offerOpens > 0,
  cta: (funnel) => funnel.ctaClicks > 0,
  checkout: (funnel) => funnel.checkouts > 0,
  converted: (funnel) => funnel.subscriptions > 0,
}

export async function getPreviewStats(filters: StatsFilters): Promise<PreviewStats> {
  const [previews, impressionsReady] = await Promise.all([
    listPreviews({ search: filters.search || undefined, order: 'desc' }),
    offerImpressionsReady(),
  ])

  const prepared = previews.map((preview) => {
    const config = preview.config as { attributionId?: string; offerVariant?: OfferVariant; templateId?: string; business?: { name?: string; city?: string; state?: string } }
    return {
      id: preview.id,
      slug: preview.slug,
      name: config.business?.name || preview.slug,
      city: config.business?.city || '',
      state: config.business?.state || '',
      niche: preview.niche || '',
      templateId: config.templateId || 'unknown',
      status: preview.status,
      createdAt: preview.created_at,
      attributionId: config.attributionId || '',
      offerVariant: config.offerVariant,
    }
  })

  const options = {
    niches: unique(prepared.map((row) => row.niche)),
    templates: unique(prepared.map((row) => row.templateId)),
    statuses: unique(prepared.map((row) => row.status)),
  }

  const dated = prepared.filter((row) => inRange(row.createdAt, filters.from, filters.to))
  const scoped = dated.filter((row) => {
    if (filters.niche && row.niche !== filters.niche) return false
    if (filters.template && row.templateId !== filters.template) return false
    if (filters.status && row.status !== filters.status) return false
    return true
  })

  const events = await loadPreviewEvents(scoped.map((row) => row.attributionId))
  const funnels = funnelsFromEvents(events)
  const sentIds = new Set(events.filter((event) => event.event === 'preview_sent').map((event) => event.attribution_id))

  const attributionById = new Map(scoped.map((row) => [row.id, row.attributionId]))
  let rows: StatsRow[] = scoped.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    city: row.city,
    state: row.state,
    niche: row.niche,
    templateId: row.templateId,
    status: row.status,
    createdAt: row.createdAt,
    funnel: funnels[row.attributionId] || emptyFunnel(),
    variant: offerVariantFor(row.attributionId, null, row.offerVariant),
  }))

  const stage = filters.stage && STAGES[filters.stage]
  if (stage) rows = rows.filter((row) => stage(row.funnel))

  const totals = {
    generated: rows.length,
    sent: rows.filter((row) => sentIds.has(attributionById.get(row.id) || '')).length,
    visited: rows.filter((row) => row.funnel.visitors > 0).length,
    visitors: sum(rows, (row) => row.funnel.visitors),
    engaged: sum(rows, (row) => row.funnel.engaged),
    seen: sum(rows, (row) => row.funnel.offerImpressions),
    offerOpens: sum(rows, (row) => row.funnel.offerOpens),
    ctaClicks: sum(rows, (row) => row.funnel.ctaClicks),
    inquiries: sum(rows, (row) => row.funnel.inquiries),
    checkouts: sum(rows, (row) => row.funnel.checkouts),
    converted: sum(rows, (row) => row.funnel.subscriptions),
  }

  const days = new Map<string, { date: string; generated: number; visited: number; converted: number }>()
  for (const row of rows) {
    const date = row.createdAt.slice(0, 10)
    const day = days.get(date) || { date, generated: 0, visited: 0, converted: 0 }
    day.generated += 1
    if (row.funnel.visitors > 0) day.visited += 1
    if (row.funnel.subscriptions > 0) day.converted += 1
    days.set(date, day)
  }

  const templates = new Map<string, { templateId: string; generated: number; visited: number; seen: number; converted: number }>()
  for (const row of rows) {
    const item = templates.get(row.templateId) || { templateId: row.templateId, generated: 0, visited: 0, seen: 0, converted: 0 }
    item.generated += 1
    if (row.funnel.visitors > 0) item.visited += 1
    item.seen += row.funnel.offerImpressions
    item.converted += row.funnel.subscriptions
    templates.set(row.templateId, item)
  }

  const scopedIds = new Set(rows.map((row) => attributionById.get(row.id) || '').filter(Boolean))
  const variantEvents = events.filter((event) => scopedIds.has(event.attribution_id))
  const assignedVariants = Object.fromEntries(
    rows.flatMap((row) => {
      const attributionId = attributionById.get(row.id)
      return attributionId ? [[attributionId, row.variant] as const] : []
    })
  )
  const variants = variantFunnelsFromEvents(variantEvents, Array.from(scopedIds), assignedVariants)

  return {
    impressionsReady,
    filters,
    options,
    totals,
    byDay: Array.from(days.values()).sort((a, b) => b.date.localeCompare(a.date)),
    byTemplate: Array.from(templates.values()).sort((a, b) => b.generated - a.generated),
    byVariant: [variants.a, variants.b],
    rows,
  }
}

function inRange(value: string, from?: string, to?: string) {
  const day = value.slice(0, 10)
  if (from && day < from) return false
  if (to && day > to) return false
  return true
}

function unique(values: string[]) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b))
}

function sum<T>(rows: T[], pick: (row: T) => number) {
  return rows.reduce((total, row) => total + pick(row), 0)
}
