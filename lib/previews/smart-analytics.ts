import type { SmartRow } from './events'
import { STAGES, STAGE_LABELS, type StageId } from './smart-events'

// Turns stored events into the numbers of the "Smart Website analytics" dashboard. Pure, so the tests can feed it real recordings.

export interface PreviewInfo { attributionId: string; slug: string; name: string; industry: string }

export interface SmartFilters {
  industry?: string
  preview?: string
  device?: string
  ui?: string
  scenario?: string
  visitor?: 'new' | 'returning'
  tool?: 'used' | 'unused'
  pricing?: 'viewed' | 'not_viewed'
  paid?: 'paid' | 'unpaid'
  entry?: string
}

/** Below this many visitors a percentage says very little, and the dashboard marks it. */
export const SMALL_SAMPLE = 20
/** A run without a closing event counts as interrupted once it has been silent for this long. */
const SILENT_MS = 5 * 60 * 1000
/** Stripe creates the session a moment after we redirect, on its own clock. */
const CLOCK_SLACK_MS = 2 * 60 * 1000

type Meta = Record<string, unknown>
const meta = (row: SmartRow) => (row.metadata || {}) as Meta
const num = (value: unknown) => (typeof value === 'number' ? value : 0)
const text = (value: unknown) => (typeof value === 'string' ? value : '')
const time = (row: SmartRow) => Date.parse(row.occurred_at)

interface Visit {
  stage: StageId
  visit: number
  visibleMs: number
  interactions: number
  enteredBy: string
  leftBy?: string
}

export interface Run {
  id: string
  sessionId: string
  startedAt: number
  lastAt: number
  entry: string
  scenario: string
  replay: boolean
  openedAfterMs: number
  visits: Visit[]
  elapsedMs: number
  visibleMs: number
  activeMs: number
  autoplayMs: number
  pausedMs: number
  idleMs: number
  completed: boolean
  closeReason?: string
  priceAfterMs?: number
  checkoutAfterMs?: number
}

export interface Visitor {
  key: string
  preview: PreviewInfo
  visitorId: string
  rows: SmartRow[]
  runs: Run[]
  sessions: string[]
  device: string
  ui: string
  returning: boolean
  opened: boolean
  impression: boolean
  toolSeen: boolean
  toolUsed: boolean
  contact: boolean
  checkoutClick: boolean
  sentToStripe: boolean
  checkoutStarted: boolean
  paid: boolean
  visibleMs: number
}

export function buildVisitors(rows: SmartRow[], previews: PreviewInfo[], now = Date.now()): { visitors: Visitor[]; unlinkedPayments: number } {
  const known = new Map(previews.map((item) => [item.attributionId, item]))
  const ordered = Array.from(new Map(rows.map((row) => [row.event_key, row])).values())
    .filter((row) => known.has(row.attribution_id))
    .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))

  const groups = new Map<string, SmartRow[]>()
  for (const row of ordered) {
    if (!row.visitor_id) continue
    const key = `${row.attribution_id}|${row.visitor_id}`
    const group = groups.get(key)
    if (group) group.push(row)
    else groups.set(key, [row])
  }

  const unlinked = new Set<string>()
  const redirects = ordered.filter((row) => row.event === 'smart_checkout_redirect' && row.visitor_id)
  for (const row of ordered) {
    if (row.visitor_id || (row.event !== 'smart_checkout_started' && row.event !== 'smart_payment_completed')) continue
    // Stripe reports which preview was paid for, not who paid: it belongs to the last visitor of that preview we sent there before.
    const created = Date.parse(text(meta(row).checkoutAt)) || time(row)
    const from = redirects.filter((item) => item.attribution_id === row.attribution_id && time(item) <= created + CLOCK_SLACK_MS).pop()
    if (from) groups.get(`${from.attribution_id}|${from.visitor_id}`)?.push(row)
    else if (row.event === 'smart_payment_completed') unlinked.add(row.event_key)
  }

  const visitors = Array.from(groups, ([key, list]) => {
    list.sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))
    const has = (event: string) => list.some((row) => row.event === event)
    const views = new Map<string, number>()
    list.filter((row) => row.event.startsWith('smart_preview_')).forEach((row) => {
      const view = text(meta(row).view)
      views.set(view, Math.max(views.get(view) || 0, num(meta(row).visibleMs)))
    })
    const sessions = Array.from(new Set(list.flatMap((row) => row.session_id || [])))
    const latest = [...list].reverse().find((row) => meta(row).device)
    return {
      key,
      preview: known.get(list[0].attribution_id) as PreviewInfo,
      visitorId: list[0].visitor_id as string,
      rows: list,
      runs: buildRuns(list, now),
      sessions,
      device: latest ? text(meta(latest).device) : '',
      ui: latest ? text(meta(latest).ui) : '',
      returning: sessions.length > 1 || list.some((row) => meta(row).returning === true),
      opened: list.some((row) => row.event !== 'smart_checkout_started' && row.event !== 'smart_payment_completed'),
      impression: has('smart_card_impression'),
      toolSeen: has('tool_impression') || has('tool_started'),
      toolUsed: has('tool_started'),
      contact: has('smart_contact_click'),
      checkoutClick: has('smart_checkout_click'),
      sentToStripe: has('smart_checkout_redirect'),
      checkoutStarted: has('smart_checkout_started'),
      paid: has('smart_payment_completed'),
      visibleMs: Array.from(views.values()).reduce((sum, value) => sum + value, 0),
    }
  })
  return { visitors, unlinkedPayments: unlinked.size }
}

function buildRuns(rows: SmartRow[], now: number): Run[] {
  const runs = new Map<string, Run>()
  for (const row of rows) {
    if (!row.run_id || (!row.event.startsWith('smart_') || row.event === 'smart_checkout_redirect')) continue
    const data = meta(row)
    const at = time(row)
    let run = runs.get(row.run_id)
    if (!run) {
      run = {
        id: row.run_id, sessionId: row.session_id || '', startedAt: at, lastAt: at, entry: text(data.entry) || 'other', scenario: text(data.scenario),
        replay: false, openedAfterMs: num(data.pageMs), visits: [],
        elapsedMs: 0, visibleMs: 0, activeMs: 0, autoplayMs: 0, pausedMs: 0, idleMs: 0, completed: false,
      }
      runs.set(row.run_id, run)
    }
    run.lastAt = Math.max(run.lastAt, at)
    // Every event repeats the totals so far, so the highest value is the latest one, whatever got lost or arrived late.
    for (const key of ['elapsedMs', 'visibleMs', 'activeMs', 'autoplayMs', 'pausedMs', 'idleMs'] as const) run[key] = Math.max(run[key], num(data[key]))

    if (row.event === 'smart_demo_replay') run.replay = true
    if (row.event === 'smart_demo_complete') run.completed = true
    if (row.event === 'smart_pricing_view') run.priceAfterMs ??= num(data.elapsedMs)
    if (row.event === 'smart_checkout_click') run.checkoutAfterMs ??= num(data.elapsedMs)
    if (row.event === 'smart_demo_close') run.closeReason = text(data.closeReason)
    // Leaving the page is only final when nothing but a last checkpoint follows: browsers can bring a page back.
    else if (run.closeReason === 'page_exit' && row.event !== 'smart_demo_checkpoint' && row.event !== 'smart_demo_stage_exit') run.closeReason = undefined

    const stage = STAGES.find((item) => item === data.stage)
    if (!stage || !data.visit) continue
    let visit = run.visits.find((item) => item.visit === data.visit)
    if (!visit) {
      visit = { stage, visit: num(data.visit), visibleMs: 0, interactions: 0, enteredBy: '' }
      run.visits.push(visit)
    }
    visit.visibleMs = Math.max(visit.visibleMs, num(data.stageVisibleMs))
    visit.interactions = Math.max(visit.interactions, num(data.stageInteractions))
    if (row.event === 'smart_demo_stage_enter') visit.enteredBy = text(data.transition)
    if (row.event === 'smart_demo_stage_exit') visit.leftBy = text(data.transition)
  }
  for (const run of Array.from(runs.values())) {
    run.visits.sort((a, b) => a.visit - b.visit)
    if (!run.closeReason && now - run.lastAt > SILENT_MS) run.closeReason = 'interrupted'
  }
  return Array.from(runs.values())
}

const reachedIn = (runs: Run[], stage: StageId) => runs.some((run) => run.visits.some((visit) => visit.stage === stage))
const reached = (visitor: Visitor, stage: StageId) => reachedIn(visitor.runs, stage)
const sawPrice = (visitor: Visitor) => visitor.runs.some((run) => run.priceAfterMs !== undefined)

export function filterVisitors(visitors: Visitor[], filters: SmartFilters): Visitor[] {
  return visitors.flatMap((visitor) => {
    if (filters.industry && visitor.preview.industry !== filters.industry) return []
    if (filters.preview && visitor.preview.slug !== filters.preview) return []
    if (filters.device && visitor.device !== filters.device) return []
    if (filters.ui && visitor.ui !== filters.ui) return []
    if (filters.visitor && visitor.returning !== (filters.visitor === 'returning')) return []
    if (filters.tool && visitor.toolUsed !== (filters.tool === 'used')) return []
    if (filters.pricing && sawPrice(visitor) !== (filters.pricing === 'viewed')) return []
    if (filters.paid && visitor.paid !== (filters.paid === 'paid')) return []
    // Entry and story belong to one viewing of the demo, so only the matching viewings stay.
    if (!filters.entry && !filters.scenario) return [visitor]
    const runs = visitor.runs.filter((run) => (!filters.entry || run.entry === filters.entry) && (!filters.scenario || run.scenario === filters.scenario))
    return runs.length ? [{ ...visitor, runs }] : []
  })
}

export function quantile(values: number[], q: number): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const at = (sorted.length - 1) * q
  const low = Math.floor(at)
  return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (at - low)
}
const share = (part: number, whole: number) => (whole ? part / whole : null)

export interface FunnelStep {
  id: string
  label: string
  /** Everyone who did this, whatever they did before. */
  reached: number
  ofVisitors: number | null
  ofDemo: number | null
  /** Only those who also did every earlier step. Null for steps outside the sequence. */
  strict: number | null
  ofPrevious: number | null
}

export interface StageRow {
  stage: StageId
  label: string
  visitors: number
  views: number
  averageMs: number | null
  medianMs: number | null
  p75Ms: number | null
  /** How the stage was left: by itself, by the visitor, or by closing the demo. */
  auto: number | null
  manual: number | null
  exit: number | null
  interaction: number | null
  replay: number | null
  toPricing: number | null
  toCheckout: number | null
  toPurchase: number | null
  lastSeenBy: number
  histogram: number[]
}

export const HISTOGRAM_LABELS = ['0–2 s', '2–5 s', '5–10 s', '10–20 s', '20 s +']
const bucket = (ms: number) => [2000, 5000, 10000, 20000].filter((limit) => ms >= limit).length

export interface ToolGroup { label: string; visitors: number; demo: number; pricing: number; checkout: number; paid: number }
export interface ToolRow { tool: string; seen: number; used: number; added: number; configured: number; sent: number; quote: number; top: Array<[string, number]> }

export interface SmartAnalytics {
  visitors: number
  demoVisitors: number
  runs: number
  completedRuns: number
  replays: number
  funnel: FunnelStep[]
  stages: StageRow[]
  timings: { toDemo: number | null; toPrice: number | null; toCheckout: number | null; demoVisible: number | null; demoActive: number | null; autoplay: number | null; paused: number | null; idle: number | null }
  closes: Array<[string, number]>
  entries: Array<[string, number]>
  tools: { groups: ToolGroup[]; rows: ToolRow[] }
  days: Array<{ date: string; visitors: number; demos: number; pricing: number; checkouts: number; paid: number }>
}

export function summarize(visitors: Visitor[]): SmartAnalytics {
  const demo = visitors.filter((visitor) => visitor.runs.length)
  const runs = demo.flatMap((visitor) => visitor.runs)
  const count = (test: (visitor: Visitor) => boolean) => visitors.filter(test).length

  const steps: Array<{ id: string; label: string; test: (visitor: Visitor) => boolean; side?: boolean }> = [
    { id: 'visitors', label: 'Unique visitors', test: (visitor) => visitor.opened },
    { id: 'impression', label: 'Saw the card', test: (visitor) => visitor.impression },
    { id: 'demo', label: 'Opened the demo', test: (visitor) => visitor.runs.length > 0 },
    ...STAGES.slice(0, 6).map((stage, index) => ({ id: stage, label: `${index + 1}. ${STAGE_LABELS[stage]}`, test: (visitor: Visitor) => reached(visitor, stage) })),
    { id: 'pricing', label: 'Price revealed', test: sawPrice },
    { id: 'contact', label: 'Clicked to call', test: (visitor) => visitor.contact, side: true },
    { id: 'checkout_click', label: 'Clicked checkout', test: (visitor) => visitor.checkoutClick || visitor.sentToStripe },
    { id: 'checkout_started', label: 'Checkout started', test: (visitor) => visitor.checkoutStarted },
    { id: 'paid', label: 'Paid', test: (visitor) => visitor.paid },
  ]
  let still = visitors
  let previous: number | null = null
  const funnel = steps.map((step): FunnelStep => {
    const all = count(step.test)
    const base = { id: step.id, label: step.label, reached: all, ofVisitors: share(all, visitors.length), ofDemo: share(count((visitor) => visitor.runs.length > 0 && step.test(visitor)), demo.length) }
    if (step.side) return { ...base, strict: null, ofPrevious: null }
    still = still.filter(step.test)
    const ofPrevious = previous === null ? null : share(still.length, previous)
    previous = still.length
    return { ...base, strict: still.length, ofPrevious }
  })

  const stages = STAGES.map((stage): StageRow => {
    const who = demo.filter((visitor) => reached(visitor, stage))
    const visits = runs.flatMap((run) => run.visits.filter((visit) => visit.stage === stage))
    const times = visits.map((visit) => visit.visibleMs).filter((ms) => ms > 0)
    const left = (test: (by: string) => boolean) => share(visits.filter((visit) => visit.leftBy && test(visit.leftBy)).length, visits.length)
    const histogram = HISTOGRAM_LABELS.map(() => 0)
    times.forEach((ms) => { histogram[bucket(ms)] += 1 })
    return {
      stage, label: STAGE_LABELS[stage], visitors: who.length, views: visits.length,
      averageMs: times.length ? times.reduce((sum, ms) => sum + ms, 0) / times.length : null,
      medianMs: quantile(times, 0.5), p75Ms: quantile(times, 0.75),
      auto: left((by) => by === 'automatic'),
      manual: left((by) => by !== 'automatic' && by !== 'close' && by !== 'replay'),
      exit: share(runs.filter((run) => run.closeReason && run.closeReason !== 'replay' && run.visits[run.visits.length - 1]?.stage === stage).length, visits.length),
      interaction: share(visits.filter((visit) => visit.interactions > 0).length, visits.length),
      replay: share(who.filter((visitor) => visitor.runs.flatMap((run) => run.visits.filter((visit) => visit.stage === stage)).length > 1).length, who.length),
      toPricing: share(who.filter(sawPrice).length, who.length),
      toCheckout: share(who.filter((visitor) => visitor.checkoutClick || visitor.sentToStripe).length, who.length),
      toPurchase: share(who.filter((visitor) => visitor.paid).length, who.length),
      lastSeenBy: demo.filter((visitor) => furthest(visitor) === stage).length,
      histogram,
    }
  })

  const firstRuns = demo.map((visitor) => visitor.runs[0])
  const known = (values: Array<number | undefined>) => values.filter((value): value is number => value !== undefined)
  return {
    visitors: visitors.length,
    demoVisitors: demo.length,
    runs: runs.length,
    completedRuns: runs.filter((run) => run.completed).length,
    replays: runs.filter((run) => run.replay).length,
    funnel,
    stages,
    timings: {
      toDemo: quantile(firstRuns.map((run) => run.openedAfterMs), 0.5),
      toPrice: quantile(known(runs.map((run) => run.priceAfterMs)), 0.5),
      toCheckout: quantile(known(runs.map((run) => run.checkoutAfterMs !== undefined && run.priceAfterMs !== undefined ? run.checkoutAfterMs - run.priceAfterMs : undefined)), 0.5),
      demoVisible: quantile(runs.map((run) => run.visibleMs), 0.5),
      demoActive: quantile(runs.map((run) => run.activeMs), 0.5),
      autoplay: quantile(runs.map((run) => run.autoplayMs), 0.5),
      paused: quantile(runs.map((run) => run.pausedMs), 0.5),
      idle: quantile(runs.map((run) => run.idleMs), 0.5),
    },
    closes: tally(runs.map((run) => run.closeReason || 'still_open')),
    entries: tally(runs.filter((run) => !run.replay).map((run) => run.entry)),
    tools: { groups: toolGroups(visitors), rows: toolRows(visitors) },
    days: byDay(visitors),
  }
}

export function furthest(visitor: Visitor): StageId | null {
  return [...STAGES].reverse().find((stage) => reached(visitor, stage)) || null
}

function tally(values: string[]): Array<[string, number]> {
  const counts = new Map<string, number>()
  values.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1))
  return Array.from(counts).sort((a, b) => b[1] - a[1])
}

function toolGroups(visitors: Visitor[]): ToolGroup[] {
  const group = (label: string, list: Visitor[]): ToolGroup => ({
    label, visitors: list.length,
    demo: list.filter((visitor) => visitor.runs.length).length,
    pricing: list.filter(sawPrice).length,
    checkout: list.filter((visitor) => visitor.checkoutClick || visitor.sentToStripe).length,
    paid: list.filter((visitor) => visitor.paid).length,
  })
  return [
    group('Used a tool', visitors.filter((visitor) => visitor.toolUsed)),
    group('Saw a tool, did not use it', visitors.filter((visitor) => visitor.toolSeen && !visitor.toolUsed)),
    group('Never got to a tool', visitors.filter((visitor) => !visitor.toolSeen)),
  ]
}

function toolRows(visitors: Visitor[]): ToolRow[] {
  const names = Array.from(new Set(visitors.flatMap((visitor) => visitor.rows.flatMap((row) => text(meta(row).tool) || []))))
  return names.map((tool) => {
    const rows = visitors.map((visitor) => visitor.rows.filter((row) => meta(row).tool === tool))
    const who = (event: string) => rows.filter((list) => list.some((row) => row.event === event)).length
    const chosen = rows.flat().filter((row) => row.event === 'tool_component_selected')
    // Tapping a part only shows it. Where a tool has a request list, what was put on it says more.
    const added = chosen.filter((row) => meta(row).added)
    return {
      tool, seen: who('tool_impression'), used: who('tool_started'),
      added: rows.filter((list) => list.some((row) => row.event === 'tool_component_selected' && meta(row).added)).length,
      configured: who('tool_configuration_completed'), sent: who('tool_quote_opened'), quote: who('tool_quote_completed'),
      top: tally((added.length ? added : chosen).map((row) => text(meta(row).item)).filter(Boolean)).slice(0, 5),
    }
  }).sort((a, b) => b.used - a.used || b.seen - a.seen)
}

function byDay(visitors: Visitor[]) {
  const days = new Map<string, { date: string; visitors: Set<string>; demos: Set<string>; pricing: Set<string>; checkouts: Set<string>; paid: Set<string> }>()
  for (const visitor of visitors) for (const row of visitor.rows) {
    const date = row.occurred_at.slice(0, 10)
    const day = days.get(date) || { date, visitors: new Set(), demos: new Set(), pricing: new Set(), checkouts: new Set(), paid: new Set() }
    days.set(date, day)
    if (row.event === 'smart_payment_completed') day.paid.add(visitor.key)
    else if (row.event !== 'smart_checkout_started') day.visitors.add(visitor.key)
    if (row.event === 'smart_demo_open') day.demos.add(visitor.key)
    if (row.event === 'smart_pricing_view') day.pricing.add(visitor.key)
    if (row.event === 'smart_checkout_click' || row.event === 'smart_checkout_redirect') day.checkouts.add(visitor.key)
  }
  return Array.from(days.values()).sort((a, b) => a.date.localeCompare(b.date))
    .map((day) => ({ date: day.date, visitors: day.visitors.size, demos: day.demos.size, pricing: day.pricing.size, checkouts: day.checkouts.size, paid: day.paid.size }))
}

/* ---------- One preview, visitor by visitor ---------- */

export interface JourneyLine { at: string; offsetMs: number; text: string; run?: number }
export interface Journey {
  /** A made-up label. It never says who the person is, and it may well be you or a friend of the owner. */
  label: string
  device: string
  returning: boolean
  firstAt: string
  visibleMs: number
  demoMs: number
  runs: number
  replays: number
  furthest: string | null
  lastConfirmed: string | null
  price: boolean
  contact: boolean
  checkout: boolean
  paid: boolean
  sessions: Array<{ startedAt: string; lines: JourneyLine[] }>
}

const words = (value: unknown) => text(value).replace(/^(part|symptom|view|vehicle|region|light|choice|problem|detail):/, '$1 ').replace(/[_:-]+/g, ' ')
const HOW: Record<string, string> = {
  automatic: 'by itself', next_button: 'next button', previous: 'went back', progress_bar: 'progress bar', price_button: 'price button', replay: 'watched again', open: '',
}
const CLOSED: Record<string, string> = {
  close_button: 'Closed the demo with the X', outside_click: 'Closed the demo by clicking outside it', escape: 'Closed the demo with Escape', page_exit: 'Left the page with the demo open', replay: '',
}

function describe(row: SmartRow): string {
  const data = meta(row)
  const stage = STAGE_LABELS[data.stage as StageId]
  const item = words(data.item)
  const tool = words(data.tool)
  if (item === 'typed') return 'Typed something of their own into the request'
  switch (row.event) {
    case 'smart_preview_open': return 'Preview opened'
    case 'smart_card_impression': return 'Smart Website card seen'
    case 'smart_demo_open': return `Smart Website demo opened (${words(data.entry)})`
    case 'smart_demo_replay': return 'Watched the demo again'
    case 'smart_demo_stage_enter': {
      const how = HOW[text(data.transition)]
      return data.stage === 'pricing_revealed' || data.transition === 'open' ? '' : `${stage}${how ? ` (${how})` : ''}`
    }
    case 'smart_demo_pause': return `Paused on ${stage}`
    case 'smart_demo_resume': return 'Pressed play'
    case 'smart_demo_interaction': return data.interaction === 'decline_call' ? 'Pressed “I can’t answer right now”' : 'Tapped the picture in the demo'
    case 'smart_demo_complete': return 'Watched every stage of the demo'
    case 'smart_demo_close': return CLOSED[text(data.closeReason)] || ''
    case 'smart_pricing_click': return 'Pressed “See what it costs”'
    case 'smart_pricing_view': return 'Saw the price'
    case 'smart_inclusions_expand': return 'Opened the list of what’s included'
    case 'smart_contact_click': return 'Pressed the phone number'
    case 'smart_checkout_click': return 'Pressed the checkout button'
    case 'smart_checkout_redirect': return 'Sent to Stripe'
    case 'smart_checkout_started': return 'Stripe checkout started'
    case 'smart_payment_completed': return 'Paid'
    case 'tool_started': return `Started using the ${tool}`
    case 'tool_component_selected': return data.added ? `Added ${item || 'a choice'} to the request` : `Chose ${item}`
    case 'tool_selection_removed': return `Removed ${item || 'a choice'}`
    case 'tool_view_changed': return `Looked at ${item || 'another view'}`
    case 'tool_quote_opened': return `Sent the ${tool} to the quote form${data.count ? ` (${data.count} chosen)` : ''}`
    case 'tool_quote_completed': return 'Sent the website’s quote form'
    default: return ''
  }
}

const MAX_LINES = 150

export function journeys(visitors: Visitor[], limit = 60): Journey[] {
  const newest = [...visitors].sort((a, b) => b.rows[b.rows.length - 1].occurred_at.localeCompare(a.rows[a.rows.length - 1].occurred_at)).slice(0, limit)
  return newest.map((visitor, index) => {
    const runIds = visitor.runs.map((run) => run.id)
    const sessions = new Map<string, SmartRow[]>()
    let current = visitor.sessions[0] || 'only'
    for (const row of visitor.rows) {
      current = row.session_id || current
      sessions.set(current, [...(sessions.get(current) || []), row])
    }
    const far = furthest(visitor)
    const lastRun = visitor.runs[visitor.runs.length - 1]
    const last = lastRun?.visits[lastRun.visits.length - 1]
    return {
      label: `Visitor ${visitors.length - index}`,
      device: visitor.device,
      returning: visitor.returning,
      firstAt: visitor.rows[0].occurred_at,
      visibleMs: visitor.visibleMs,
      demoMs: visitor.runs.reduce((sum, run) => sum + run.visibleMs, 0),
      runs: visitor.runs.length,
      replays: visitor.runs.filter((run) => run.replay).length,
      furthest: far && STAGE_LABELS[far],
      lastConfirmed: last ? STAGE_LABELS[last.stage] : null,
      price: sawPrice(visitor),
      contact: visitor.contact,
      checkout: visitor.checkoutClick || visitor.sentToStripe,
      paid: visitor.paid,
      sessions: Array.from(sessions.values()).map((rows) => {
        const start = time(rows[0])
        const lines = rows.flatMap((row): JourneyLine[] => {
          const line = describe(row)
          const run = row.run_id ? runIds.indexOf(row.run_id) + 1 : 0
          return line ? [{ at: row.occurred_at, offsetMs: time(row) - start, text: line, run: run || undefined }] : []
        })
        return { startedAt: rows[0].occurred_at, lines: lines.slice(0, MAX_LINES) }
      }),
    }
  })
}
