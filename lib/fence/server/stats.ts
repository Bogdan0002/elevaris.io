import { SESSION_MINUTES, type FenceDetails, type FenceEvent } from '../events'
import { db } from './db'
import { STAGES, type Channel, type Delivery, type Outcome, type Stage } from './leads'

export type Traffic = 'live' | 'demo' | 'internal'
export interface EventRow { configurator_id: string; event: FenceEvent; session_id: string | null; visitor_id: string | null; traffic: Traffic; device: string | null; details: FenceDetails; occurred_at: string }
export interface LeadFact { stage: Stage; style: string | null; finish: string | null; heightFt: number | null; gates: string[] }

/** A part of a whole. Percentages are only ever shown together with both numbers. */
export interface Share { part: number; whole: number }
export interface Middle { ms: number | null; count: number }

/** Below this, one visitor more or less changes every percentage. */
export const FEW = 30

const STEPS: { event: FenceEvent; label: string }[] = [
  { event: 'homepage_viewed', label: 'Saw the homepage' },
  { event: 'landing_viewed', label: 'Saw the landing page' },
  { event: 'designer_started', label: 'Opened the designer' },
  { event: 'first_change', label: 'Changed something' },
  { event: 'planner_started', label: 'Opened the yard plan' },
  { event: 'address_search_started', label: 'Started an address search' },
  { event: 'property_confirmed', label: 'Confirmed a property' },
  { event: 'drawing_started', label: 'Started drawing' },
  { event: 'suggestion_accepted', label: 'Accepted a suggested line' },
  { event: 'drawing_completed', label: 'Finished a line' },
  { event: 'map_skipped', label: 'Skipped the map' },
  { event: 'layout_confirmed', label: 'Took the line along' },
  { event: 'layout_skipped', label: 'Left the line out' },
  { event: 'phone_clicked', label: 'Tapped the phone number' },
  { event: 'main_site_clicked', label: 'Went to the main website' },
  { event: 'request_started', label: 'Opened the request' },
  { event: 'submit_failed', label: 'Sending failed' },
  { event: 'submit_succeeded', label: 'Sent a request' },
]
const LABEL = Object.fromEntries(STEPS.map((step) => [step.event, step.label])) as Partial<Record<FenceEvent, string>>
/** What someone did, as opposed to what the page did by itself. */
const ACTIONS: FenceEvent[] = ['first_change', 'material_selected', 'view_changed', 'gate_added', 'planner_started', 'address_search_started', 'map_skipped', 'drawing_started', 'request_started', 'share_created', 'phone_clicked']

/** One row of a comparison. Every number is a count of visits, and every next one is a part of the one before. */
export interface Group { key: string; visits: number; acted: number; changed: number; asked: number; sent: number }

/** What happened to the messages about the requests of these days. Each delivery is in exactly one of these. */
export interface DeliveryFact { channel: Channel; status: Delivery['status']; outcome: Outcome | null }
export function readDeliveries(rows: DeliveryFact[]) {
  const mails = rows.filter((row) => row.channel === 'email')
  const is = (fits: (row: DeliveryFact) => boolean) => mails.filter(fits).length
  return {
    total: mails.length, others: rows.length - mails.length,
    delivered: is((row) => row.status === 'sent' && row.outcome === 'delivered'),
    accepted: is((row) => row.status === 'sent' && (row.outcome === null || row.outcome === 'delayed')),
    bounced: is((row) => row.status === 'sent' && ['bounced', 'complained', 'failed'].includes(row.outcome ?? '')),
    queued: is((row) => row.status === 'pending' || row.status === 'sending'), held: is((row) => row.status === 'held'), failed: is((row) => row.status === 'failed'),
  }
}

interface Visit { id: string; tab: string; from: FenceDetails; events: EventRow[]; has: Set<FenceEvent>; start: number; end: number; device: string }

function visitsOf(rows: EventRow[]): Visit[] {
  const groups = new Map<string, EventRow[]>()
  for (const row of rows) if (row.session_id) groups.set(`${row.configurator_id}:${row.session_id}`, [...(groups.get(`${row.configurator_id}:${row.session_id}`) ?? []), row])
  return Array.from(groups, ([id, events]) => {
    events.sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))
    const times = events.map((event) => Date.parse(event.occurred_at))
    return {
      id, tab: events.find((event) => event.visitor_id)?.visitor_id ?? id, events, has: new Set(events.map((event) => event.event)),
      // Every event of a visit carries where it came from. The first one that says so decides.
      from: events.find((event) => event.details.source)?.details ?? {},
      start: times[0], end: times[times.length - 1], device: events.find((event) => event.device)?.device ?? 'unknown',
    }
  })
}

function middle(values: number[]): Middle {
  if (!values.length) return { ms: null, count: 0 }
  const sorted = [...values].sort((a, b) => a - b), half = sorted.length >> 1
  return { ms: sorted.length % 2 ? sorted[half] : Math.round((sorted[half - 1] + sorted[half]) / 2), count: sorted.length }
}

const count = <T,>(list: T[], fits: (item: T) => boolean) => list.filter(fits).length
const top = (words: (string | undefined | null)[], most = 6) => Object.entries(words.reduce<Record<string, number>>((all, word) => (word ? { ...all, [word]: (all[word] ?? 0) + 1 } : all), {})).sort((a, b) => b[1] - a[1]).slice(0, most).map(([key, total]) => ({ key, total }))

/** All numbers come from visits, never from clicks. Pure, so a list with known counts can check it. */
export function readStats(rows: EventRow[], leads: LeadFact[], now = Date.now()) {
  const visits = visitsOf(rows)
  const sent = (visit: Visit) => visit.has.has('submit_succeeded')
  const sentTabs = new Map<string, number>()
  for (const visit of visits) if (sent(visit)) sentTabs.set(visit.tab, Math.max(sentTabs.get(visit.tab) ?? 0, visit.end))
  const rate = (list: Visit[]): Share => ({ part: count(list, sent), whole: list.length })
  const has = (event: FenceEvent) => (visit: Visit) => visit.has.has(event)
  const pathOf = (visit: Visit) => visit.events.find((event) => event.event === 'request_started')?.details.path

  // Each step counts visits that got at least this far, so a step can never be bigger than the one before.
  const reached = (from: Visit[], steps: { label: string; fits: (visit: Visit) => boolean }[]) => steps.map((step, i) => ({ label: step.label, count: count(from, (visit) => steps.slice(i).some((later) => later.fits(visit))) }))
  const designing = visits.filter((visit) => ['designer_started', 'first_change'].some((event) => visit.has.has(event as FenceEvent)))
  const direct = visits.filter((visit) => !designing.includes(visit) && (pathOf(visit) === 'quick' || visit.has.has('request_started')))

  const groups = (keyOf: (visit: Visit) => string | undefined, most = 12): Group[] => {
    const found = new Map<string, Visit[]>()
    for (const visit of visits) { const key = keyOf(visit); if (key) found.set(key, [...(found.get(key) ?? []), visit]) }
    return Array.from(found, ([key, list]) => {
      const [all, acted, changed, asked, done] = reached(list, [{ label: '', fits: () => true }, { label: '', fits: (visit) => ACTIONS.some((event) => visit.has.has(event)) }, { label: '', fits: has('first_change') }, { label: '', fits: has('request_started') }, { label: '', fits: sent }]).map((step) => step.count)
      return { key, visits: all, acted, changed, asked, sent: done }
    }).sort((a, b) => b.visits - a.visits || a.key.localeCompare(b.key)).slice(0, most)
  }
  const landed = visits.filter(has('landing_viewed'))
  const planned = visits.filter((visit) => visit.has.has('layout_confirmed') || visit.has.has('layout_skipped'))
  const last = (visit: Visit, ...events: FenceEvent[]) => [...visit.events].reverse().find((event) => events.includes(event.event))?.event

  // Someone is only gone when the visit is over, nothing was sent in it, and nothing was sent later from the same tab.
  const unsent = visits.filter((visit) => !sent(visit))
  const active = unsent.filter((visit) => now - visit.end < SESSION_MINUTES * 60_000)
  const cameBack = unsent.filter((visit) => !active.includes(visit) && (sentTabs.get(visit.tab) ?? 0) > visit.end)
  // A visit that went on in the same tab after a break is one person. Only the last part says where they stopped.
  const continued = unsent.filter((visit) => !active.includes(visit) && !cameBack.includes(visit) && visits.some((other) => other.tab === visit.tab && other.start > visit.end))
  const left = unsent.filter((visit) => !active.includes(visit) && !cameBack.includes(visit) && !continued.includes(visit))
  const lastStep = (visit: Visit) => { const known = visit.events.filter((event) => LABEL[event.event]); return known.length ? LABEL[known[known.length - 1].event]! : 'Only looked' }

  const totals = (event: FenceEvent) => count(rows, (row) => row.event === event)
  const failures = (bad: FenceEvent, good: FenceEvent): Share => ({ part: count(visits, has(bad)), whole: count(visits, (visit) => visit.has.has(bad) || visit.has.has(good)) })
  const mapped = visits.filter((visit) => visit.has.has('property_confirmed'))
  const skipped = visits.filter((visit) => visit.has.has('map_skipped') && !visit.has.has('property_confirmed'))
  const picks = visits.map((visit) => [...visit.events].reverse().find((event) => event.event === 'material_selected')?.details)

  return {
    visits: visits.length, sent: count(visits, sent), few: visits.length < FEW,
    funnel: reached(visits, [
      { label: 'Visited', fits: () => true },
      { label: 'Did something', fits: (visit) => ACTIONS.some((event) => visit.has.has(event)) },
      { label: 'Opened the request', fits: has('request_started') },
      { label: 'Sent it', fits: sent },
    ]),
    designer: reached(designing, [
      { label: 'Opened the designer', fits: () => true },
      { label: 'Changed something', fits: has('first_change') },
      { label: 'Opened the request', fits: has('request_started') },
      { label: 'Sent it', fits: sent },
    ]),
    direct: reached(direct, [{ label: 'Opened the request without designing', fits: () => true }, { label: 'Sent it', fits: sent }]),
    landing: reached(landed, [
      { label: 'Saw the landing page', fits: () => true },
      { label: 'Changed something', fits: has('first_change') },
      { label: 'Opened the request', fits: has('request_started') },
      { label: 'Sent it', fits: sent },
    ]),
    sources: groups((visit) => visit.from.source ?? 'unknown', 20), pages: groups((visit) => visit.from.page), campaigns: groups((visit) => visit.from.utm_campaign), byDevice: groups((visit) => visit.device),
    phone: { part: count(visits, has('phone_clicked')), whole: visits.length } as Share,
    planner: { part: count(visits, has('planner_started')), whole: visits.length } as Share,
    // Someone can answer twice. What they said last is what counted.
    layout: { part: count(planned, (visit) => last(visit, 'layout_confirmed', 'layout_skipped') === 'layout_confirmed'), whole: planned.length } as Share,
    over: { active: active.length, cameBack: cameBack.length + continued.length, left: left.length, last: top(left.map(lastStep), 12) },
    toFirstAction: middle(visits.flatMap((visit) => { const first = visit.events.find((event) => ACTIONS.includes(event.event)); return first ? [Date.parse(first.occurred_at) - visit.start] : [] })),
    toSent: middle(visits.flatMap((visit) => { const done = visit.events.find((event) => event.event === 'submit_succeeded'); return done && visit.events.length > 1 ? [Date.parse(done.occurred_at) - visit.start] : [] })),
    devices: (['phone', 'tablet', 'desktop', 'unknown'] as const).map((device) => ({ device, ...rate(visits.filter((visit) => visit.device === device)) })).filter((item) => item.whole),
    map: { used: rate(mapped), skipped: rate(skipped) },
    failures: {
      scene: failures('scene_fallback', 'scene_ready'), lot: failures('lot_unavailable', 'lot_found'), send: failures('submit_failed', 'submit_succeeded'),
      crm: { part: totals('crm_failed'), whole: totals('crm_failed') + totals('crm_delivered') },
      issues: top(rows.filter((row) => row.event === 'validation_issue').map((row) => row.details.issue)),
      reasons: top(rows.filter((row) => ['scene_fallback', 'lot_unavailable', 'submit_failed'].includes(row.event)).map((row) => row.details.reason)),
    },
    lookups: middle(rows.flatMap((row) => (row.event === 'lookup_timed' && row.details.ms !== undefined ? [row.details.ms] : []))),
    scenes: middle(rows.flatMap((row) => (row.event === 'scene_ready' && row.details.ms !== undefined ? [row.details.ms] : []))),
    picked: { styles: top(picks.map((pick) => pick?.style)), finishes: top(picks.map((pick) => pick?.finish)) },
    asked: { styles: top(leads.map((lead) => lead.style)), heights: top(leads.map((lead) => (lead.heightFt ? `${lead.heightFt} ft` : null))), gates: top(leads.flatMap((lead) => lead.gates)) },
    outcomes: (Object.keys(STAGES) as Stage[]).map((stage) => ({ stage, total: count(leads, (lead) => lead.stage === stage) })),
    leads: leads.length,
  }
}
export type Stats = ReturnType<typeof readStats>

const MOST_ROWS = 60_000
/** Reads page by page, because the database hands out at most 1,000 rows at a time. */
async function everything<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>): Promise<{ rows: T[]; cut: boolean }> {
  const rows: T[] = []
  while (rows.length < MOST_ROWS) {
    const { data, error } = await page(rows.length, rows.length + 999)
    if (error) throw new Error(error.message)
    const got = (data ?? []) as T[]
    rows.push(...got)
    if (got.length < 1000) return { rows, cut: false }
  }
  return { rows, cut: true }
}

/** From the start of one day to the end of another, in UTC. A visit belongs to the day of each of its events. */
export async function statsFor(companyId: string, options: { from: string; to: string; traffic: Traffic }): Promise<Stats & { cut: boolean; deliveries: ReturnType<typeof readDeliveries> | null }> {
  const [start, end] = [`${options.from}T00:00:00Z`, `${options.to}T23:59:59.999Z`]
  const events = await everything<EventRow>((from, to) => db.from('fence_events').select('configurator_id, event, session_id, visitor_id, traffic, device, details, occurred_at')
    .eq('configurator_id', companyId).eq('traffic', options.traffic).gte('occurred_at', start).lte('occurred_at', end).order('occurred_at').order('id').range(from, to))
  // Requests of a demo stay in the visitor's browser, so there is nothing to read for it.
  const leads = options.traffic === 'demo' ? { rows: [], cut: false } : await everything<{ stage: Stage; design: { style: { id: string }; finish: { id: string }; heightFt: number } | null; gates: { kind: string }[] }>((from, to) => db.from('fence_leads')
    .select('stage, design:request->design, gates:request->gates').eq('configurator_id', companyId).eq('kind', 'live').eq('internal', options.traffic === 'internal').gte('created_at', start).lte('created_at', end).order('created_at').order('id').range(from, to))
  const facts = leads.rows.map((lead): LeadFact => ({ stage: lead.stage, style: lead.design?.style.id ?? null, finish: lead.design?.finish.id ?? null, heightFt: lead.design?.heightFt ?? null, gates: Array.from(new Set((lead.gates ?? []).map((gate) => gate.kind))) }))
  const jobs = options.traffic === 'demo' ? null : await everything<DeliveryFact>((from, to) => db.from('fence_deliveries').select('channel, status, outcome, fence_leads!inner(kind, internal, created_at)')
    .eq('configurator_id', companyId).eq('fence_leads.kind', 'live').eq('fence_leads.internal', options.traffic === 'internal').gte('fence_leads.created_at', start).lte('fence_leads.created_at', end).order('id').range(from, to))
  return { ...readStats(events.rows, facts), cut: events.cut || leads.cut || Boolean(jobs?.cut), deliveries: jobs && readDeliveries(jobs.rows) }
}
