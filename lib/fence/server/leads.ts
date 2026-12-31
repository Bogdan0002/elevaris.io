import { lookProblem } from '../business'
import { designImage, plainDesign, type Look } from '../design'
import { estimateRequest, type Estimate } from '../pricing'
import { lookOf, projectReducer, startProject, type ProjectAction } from '../project'
import { buildRequest, emptyYard, newReference, type FenceRequest } from '../request'
import type { FenceSettings } from '../settings'
import { check, db, isUuid } from './db'
import type { CameFrom } from '../source'
import { waitsFor, type Channel } from './readiness'
import { verifiedEmails } from './recipients'
import type { Company } from './store'

export type { Channel }

export const STAGES = { new: 'New', reviewed: 'Reviewed', contacted: 'Contacted', site_visit: 'Site visit', quoted: 'Quoted', won: 'Won', lost: 'Lost' } as const
export type Stage = keyof typeof STAGES
/** What the email provider said afterwards. Null means that it took the email and nothing more is known. */
export type Outcome = 'delayed' | 'delivered' | 'bounced' | 'complained' | 'failed'
export interface Delivery { id: string; channel: Channel; status: 'pending' | 'sending' | 'sent' | 'failed' | 'held'; attempts: number; next_try_at: string; last_error: string | null; provider_id: string | null; sent_at: string | null; outcome: Outcome | null; outcome_at: string | null }
export interface LeadRow {
  id: string
  reference: string
  kind: 'live' | 'walkthrough'
  internal: boolean
  stage: Stage
  owner: string
  created_at: string
  request: FenceRequest
  deliveries: Delivery[]
}
export interface Lead extends LeadRow { visit: CameFrom | null; notes: string; picture: FenceRequest['picture']; estimate: Estimate | null; warnings: string[]; updated_at: string }

const JOBS = 'deliveries:fence_deliveries(id, channel, status, attempts, next_try_at, last_error, provider_id, sent_at, outcome, outcome_at)'
const ROW = `id, reference, kind, internal, stage, owner, created_at, request, ${JOBS}`
export const PAGE = 25

export async function leadsOf(companyId: string, options: { kind?: 'live' | 'walkthrough'; search?: string; stage?: string; page?: number } = {}): Promise<{ leads: LeadRow[]; total: number }> {
  let query = db.from('fence_leads').select(ROW, { count: 'exact' }).eq('configurator_id', companyId).eq('kind', options.kind ?? 'live')
  // % and _ mean "anything" to the database, so they are taken out of what was typed.
  const words = (options.search ?? '').toLowerCase().replace(/[%_\\*]/g, ' ').trim().slice(0, 80)
  if (words) query = query.ilike('search', `%${words}%`)
  if (options.stage && options.stage in STAGES) query = query.eq('stage', options.stage)
  const from = Math.max(0, (options.page ?? 1) - 1) * PAGE
  const { data, error, count } = await query.order('created_at', { ascending: false }).range(from, from + PAGE - 1)
  // Asking for a page behind the last one is not a fault.
  if (error?.code === 'PGRST103') return { leads: [], total: count ?? 0 }
  check(error)
  return { leads: (data ?? []) as unknown as LeadRow[], total: count ?? 0 }
}

export async function leadOf(companyId: string, id: string): Promise<Lead | null> {
  if (!isUuid(id)) return null
  const { data, error } = await db.from('fence_leads').select(`${ROW}, visit, notes, picture, estimate, warnings, updated_at`).eq('configurator_id', companyId).eq('id', id).maybeSingle()
  check(error)
  return data as unknown as Lead | null
}

export async function updateLead(companyId: string, id: string, patch: { stage?: Stage; notes?: string; owner?: string }): Promise<void> {
  if (!isUuid(id)) throw new Error('This request does not exist')
  const { data, error } = await db.from('fence_leads').update(patch).eq('configurator_id', companyId).eq('id', id).select('id')
  check(error)
  if (!data?.length) throw new Error('This request does not exist')
}

export interface LeadCount { total: number; last: string | null }
export async function leadCounts(companyIds: string[]): Promise<Record<string, LeadCount>> {
  const counts = await Promise.all(companyIds.map(async (id) => {
    const { data, count, error } = await db.from('fence_leads').select('created_at', { count: 'exact' }).eq('configurator_id', id).eq('kind', 'live').order('created_at', { ascending: false }).limit(1)
    check(error)
    return [id, { total: count ?? 0, last: data?.[0]?.created_at ?? null }] as const
  }))
  return Object.fromEntries(counts)
}

/** Where a request goes. A price by email is only a job when there is a price and an address to send it to. */
export function channelsFor({ site, office }: FenceSettings, request: FenceRequest, estimate: Estimate | null): Channel[] {
  return [
    ...(office.delivery.emails.length ? ['email' as const] : []),
    ...(office.delivery.crm !== 'none' ? [office.delivery.crm] : []),
    ...(site.pricing === 'email-range' && estimate?.status === 'ready' && request.contact.email ? ['estimate-email' as const] : []),
  ]
}

/** Null when the company has no price mode, or when the line was drawn on the invented yard. */
export function estimateFor({ site, office }: FenceSettings, request: FenceRequest): Estimate | null {
  if (site.pricing === 'request-only' || request.plan?.origin === 'sample') return null
  return estimateRequest(request, office.rates)
}

export interface Saved { state: 'saved' | 'known' | 'limited' | 'closed'; id?: string; reference?: string }
async function save(company: Company, input: { versionId: string | null; kind: LeadRow['kind']; internal: boolean; key: string; request: FenceRequest; picture: FenceRequest['picture']; estimate: Estimate | null; warnings: string[]; jobs: { channel: Channel; status: 'pending' | 'held'; error: string | null }[]; visit?: CameFrom | null; dayLimit: number }): Promise<Saved> {
  const { data, error } = await db.rpc('fence_submit_jobs', {
    p_configurator: company.id, p_version: input.versionId, p_kind: input.kind, p_internal: input.internal, p_key: input.key, p_reference: input.request.reference,
    p_request: { ...input.request, picture: null }, p_picture: input.picture, p_estimate: input.estimate, p_warnings: input.warnings,
    p_jobs: input.jobs, p_visit: input.visit ?? null, p_day_limit: input.dayLimit,
  })
  check(error)
  return data as Saved
}

/** The request, its snapshot and its delivery jobs are written in one step. Nothing has been sent when this returns. */
export async function saveRequest(company: Company, versionId: string | null, settings: FenceSettings, input: { key: string; request: FenceRequest; picture: FenceRequest['picture']; internal: boolean; visit?: CameFrom | null }): Promise<Saved & { estimate: Estimate | null; queued: boolean }> {
  const estimate = estimateFor(settings, input.request)
  const verified = await verifiedEmails(company.id, settings.office.delivery.emails)
  const jobs = channelsFor(settings, input.request, estimate).map((channel) => { const error = waitsFor(channel, settings, verified); return { channel, status: error ? 'held' as const : 'pending' as const, error } })
  const look = input.request.design && { design: input.request.design.choice, gates: input.request.gates.map(({ kind, widthFt }) => ({ kind, widthFt })) }
  const warnings = [look && lookProblem(settings.site, look) && 'Part of this design was taken off the list shortly before it was sent.'].filter((item): item is string => Boolean(item))
  return { ...(await save(company, { ...input, versionId, kind: 'live', estimate, jobs, warnings, dayLimit: settings.office.limits.requests })), estimate, queued: jobs.some((job) => job.status === 'pending') }
}

/** A complete, made-up request: the sample line around the invented yard with a gate 15 ft from corner A. */
export function walkthroughRequest(settings: FenceSettings): { request: FenceRequest; picture: FenceRequest['picture'] } {
  const site = { ...settings.site, mode: 'demo' as const }
  const reduce = projectReducer(site)
  let project = startProject(site)
  const act = (action: ProjectAction) => { project = reduce(project, action) }
  act({ type: 'design', action: { type: 'confirm' } })
  act({ type: 'load-sample' })
  if (site.gates.includes('walk')) act({ type: 'gate-add', kind: 'walk', widthFt: 4 })
  const [gate] = project.sketch.gates, [a, b] = project.sketch.points
  if (gate) act({ type: 'gate-place', id: gate.id, run: `${a.id}>${b.id}`, centerFt: 15 })
  act({ type: 'accept' })
  const look: Look = lookOf(project)
  const request = buildRequest({
    business: site, design: project.design, sketch: project.sketch, accepted: true, picture: null, reference: newReference('DEMO'),
    form: { ...emptyYard, removal: 'yes', timing: 'few-months', comments: 'The old fence leans near the back corner. We have a dog, so the gate should close by itself.' },
  })
  return { request, picture: { src: designImage(look).src, kind: 'matching-render' } }
}

export async function saveWalkthrough(company: Company, settings: FenceSettings): Promise<Saved> {
  return save(company, { ...walkthroughRequest(settings), versionId: null, kind: 'walkthrough', internal: true, key: crypto.randomUUID(), estimate: null, warnings: [], jobs: [], dayLimit: 0 })
}

/** Deletes requests after the time the company set. The links and delivery records go with them. */
export async function deleteOldRequests(company: Company, days: number): Promise<number> {
  const { data, error } = await db.from('fence_leads').delete().eq('configurator_id', company.id).lt('created_at', new Date(Date.now() - days * 86_400_000).toISOString()).select('id')
  check(error)
  return data?.length ?? 0
}

export const exampleLook = (settings: FenceSettings): Look => ({ design: settings.site.example ?? plainDesign(settings.site.styles[0]), gates: [] })
