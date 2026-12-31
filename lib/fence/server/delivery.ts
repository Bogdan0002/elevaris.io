import { requestSentence, requestText, type FenceRequest } from '../request'
import type { FenceSettings } from '../settings'
import type { Estimate } from '../pricing'
import { check, db, isUuid } from './db'
import { recordEvent } from './events'
import type { Channel, Delivery } from './leads'
import { deliveryOn, siteAddress } from './readiness'
import { published, type Company } from './store'
import { linkForJob } from './tokens'

/**
 * Sends saved requests on. The database row is the truth: a job is claimed, sent and written back, and a crash in between
 * only means that it is tried again. Each transport has to find its own earlier work, so trying again never makes a second one.
 */

/** Minutes until the next try. After the last one a person has to look. */
export const WAITS = [1, 5, 30, 120, 720]
const LOCK_MS = 120_000
const TIMEOUT_MS = 10_000

export type Reason = 'timeout' | 'offline' | 'server' | 'limited' | 'refused' | 'not-allowed' | 'setup-missing' | 'bad-answer' | 'delivery-off' | 'not-live'
/** For people. The code in the database never holds an answer from a provider. */
export const REASONS: Record<string, string> = {
  timeout: 'The other side took too long.', offline: 'The other side could not be reached.', server: 'The other side had a problem.', limited: 'The other side asked us to slow down.',
  refused: 'The other side did not accept it. Check the settings.', 'not-allowed': 'The key was not accepted.', 'setup-missing': 'A setting or a key is missing.', 'bad-answer': 'The other side answered something we could not read.',
  'delivery-off': 'Sending is switched off on this server. The request is saved.', 'not-live': 'This company is not live.',
}
const AGAIN: Reason[] = ['timeout', 'offline', 'server', 'limited', 'bad-answer']

class Failed extends Error { constructor(readonly reason: Reason) { super(reason) } }

export interface Job { id: string; configurator_id: string; lead_id: string; channel: Channel; attempts: number; provider_id: string | null; provider_contact: string | null }
export interface Message {
  company: string
  delivery: FenceSettings['office']['delivery']
  request: FenceRequest
  estimate: Estimate | null
  /** Opens the project without a login, for the people at the company. */
  projectUrl: string
}
/** Writes down what the other side already made, right after it was made. */
type Keep = (made: { provider_id?: string; provider_contact?: string }) => Promise<void>
type Send = typeof fetch
type Env = (name: string) => string | undefined
interface Tools { send: Send; keep: Keep; env: Env }
type Transport = (job: Job, message: Message, tools: Tools) => Promise<void>
const serverEnv: Env = (name) => process.env[name]

async function call(send: Send, url: string, init: RequestInit): Promise<Record<string, unknown>> {
  let response: Response
  try { response = await send(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store', redirect: 'error' }) } catch (error) {
    throw new Failed(error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'offline')
  }
  if (!response.ok) throw new Failed(response.status === 429 ? 'limited' : [401, 403].includes(response.status) ? 'not-allowed' : response.status === 408 ? 'timeout' : response.status >= 500 ? 'server' : 'refused')
  return response.json().catch(() => ({})) as Promise<Record<string, unknown>>
}

const secretOf = ({ delivery }: Message, env: Env) => {
  const value = delivery.crmSecretName?.startsWith('FENCE_') ? env(delivery.crmSecretName) : undefined
  if (!value) throw new Failed('setup-missing')
  return value
}
const nameOf = ({ contact }: FenceRequest) => [contact.firstName, contact.lastName].filter(Boolean).join(' ')
const bodyOf = ({ request, projectUrl }: Message) => `${requestText(request)}\n\nOpen the project: ${projectUrl}`

/** Posts the request as JSON. The receiver can tell a repeat by the id, which stays the same for every try. */
const webhook: Transport = async (job, message, { send, env }) => {
  const url = secretOf(message, env)
  if (!url.startsWith('https://')) throw new Failed('setup-missing')
  const { request } = message
  await call(send, url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': job.id },
    body: JSON.stringify({ type: 'fence.request', id: job.id, company: message.company, reference: request.reference, summary: requestSentence(request), contact: request.contact, design: request.design, gates: request.gates, yard: request.yard, plan: request.plan ?? null, projectUrl: message.projectUrl }),
  })
}

/** LeadConnector (GoHighLevel) API v2, by its public description. One contact per person, one opportunity per request. */
const CRM = 'https://services.leadconnectorhq.com'
const leadconnector: Transport = async (job, message, { send, keep, env }) => {
  const { crmLocation: locationId, crmPipeline: pipelineId, crmStage } = message.delivery
  const { request } = message, { contact, reference } = request
  if (!locationId || !pipelineId) throw new Failed('setup-missing')
  const headers = { Authorization: `Bearer ${secretOf(message, env)}`, Version: '2021-07-28', 'Content-Type': 'application/json', Accept: 'application/json' }
  const post = (path: string, body: object) => call(send, `${CRM}${path}`, { method: 'POST', headers, body: JSON.stringify(body) })
  const idIn = (value: unknown) => { const id = (value as { id?: unknown } | undefined)?.id; if (typeof id !== 'string' || !id) throw new Failed('bad-answer'); return id }

  let contactId = job.provider_contact
  if (!contactId) {
    const digits = contact.phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')
    // Only who they are. An address or a project here would overwrite what an earlier project left on the same person.
    const answer = await post('/contacts/upsert', { locationId, firstName: contact.firstName, lastName: contact.lastName || undefined, email: contact.email || undefined, phone: digits ? `+1${digits}` : undefined, source: 'Fence designer' })
    contactId = idIn(answer.contact)
    await keep({ provider_contact: contactId })
  }
  if (!job.provider_id) {
    // An earlier try may have made it without us hearing back. The reference in the name finds it.
    let opportunity: string | undefined
    if (job.attempts > 1) {
      const query = new URLSearchParams({ location_id: locationId, contact_id: contactId, limit: '100' })
      const found = await call(send, `${CRM}/opportunities/search?${query}`, { headers })
      const list = Array.isArray(found.opportunities) ? found.opportunities as { id?: string; name?: string }[] : []
      opportunity = list.find((item) => item.name?.includes(reference))?.id
    }
    opportunity ??= idIn((await post('/opportunities/', { locationId, pipelineId, ...(crmStage ? { pipelineStageId: crmStage } : {}), contactId, status: 'open', name: `${reference} · ${nameOf(request)} · ${requestSentence(request)}`.slice(0, 200) })).opportunity)
    await keep({ provider_id: opportunity })
  }
  if (job.attempts > 1) {
    const { notes } = await call(send, `${CRM}/contacts/${encodeURIComponent(contactId)}/notes`, { headers })
    if (Array.isArray(notes) && notes.some((note: { body?: string }) => note.body?.includes(reference))) return
  }
  await post(`/contacts/${encodeURIComponent(contactId)}/notes`, { body: bodyOf(message) })
}

/** Any email service with Resend's format: one POST with from, to, subject and text. It ignores a repeated Idempotency-Key. */
async function email(job: Job, { send, keep, env }: Tools, mail: { to: string[]; subject: string; text: string; replyTo?: string }) {
  const [key, from, url] = [env('FENCE_EMAIL_KEY'), env('FENCE_EMAIL_FROM'), env('FENCE_EMAIL_URL') ?? 'https://api.resend.com/emails']
  if (!key || !from || !url.startsWith('https://') || !mail.to.length) throw new Failed('setup-missing')
  const answer = await call(send, url, {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': job.id },
    body: JSON.stringify({ from, to: mail.to, subject: mail.subject, text: mail.text, ...(mail.replyTo ? { reply_to: mail.replyTo } : {}) }),
  })
  if (typeof answer.id === 'string') await keep({ provider_id: answer.id.slice(0, 120) })
}
const toCompany: Transport = (job, message, tools) => email(job, tools, {
  to: message.delivery.emails, subject: `New fence request ${message.request.reference}`, text: bodyOf(message), replyTo: message.request.contact.email || undefined,
})
const dollars = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const toHomeowner: Transport = async (job, message, tools) => {
  const { request, estimate, company } = message
  if (estimate?.status !== 'ready' || !request.contact.email) throw new Failed('setup-missing')
  return email(job, tools, {
    to: [request.contact.email], subject: `Your preliminary fence range from ${company}`,
    text: `Hi ${request.contact.firstName},\n\nThanks for your request ${request.reference}. For ${requestSentence(request).replace(/\.$/, '')}, a first range is ${dollars(estimate.lowCents)} to ${dollars(estimate.highCents)}.\n\nThis is not an offer. ${company} checks the measurements, the ground and the old fence on site, and the price can change with that. You get a written estimate afterwards.\n\n${company}`,
  })
}

const TRANSPORTS: Record<Channel, Transport> = { webhook, leadconnector, email: toCompany, 'estimate-email': toHomeowner }

export const projectAddress = (token: string) => `${siteAddress()}/fence/shared/${token}`

const COLUMNS = 'id, configurator_id, lead_id, channel, attempts, provider_id, provider_contact'

/** Takes a job only if nobody else has moved it since it was read. The number of tries is the ticket. */
async function claim(job: Job): Promise<Job | null> {
  const { data, error } = await db.from('fence_deliveries').update({ status: 'sending', attempts: job.attempts + 1, locked_until: new Date(Date.now() + LOCK_MS).toISOString() })
    .eq('id', job.id).eq('attempts', job.attempts).in('status', ['pending', 'sending']).select(COLUMNS)
  check(error)
  return (data?.[0] as Job | undefined) ?? null
}

async function settle(job: Job, change: Record<string, unknown>) {
  const { error } = await db.from('fence_deliveries').update({ locked_until: null, ...change }).eq('id', job.id).eq('attempts', job.attempts).eq('status', 'sending')
  check(error)
}

async function run(job: Job, send: Send): Promise<'sent' | 'again' | 'failed'> {
  const { data: lead, error } = await db.from('fence_leads').select('id, kind, internal, request, estimate, company:fence_configurators!fence_leads_configurator_id_fkey(slug, name)').eq('configurator_id', job.configurator_id).eq('id', job.lead_id).maybeSingle()
  check(error)
  const company = lead?.company as unknown as Pick<Company, 'slug' | 'name'> | undefined
  const traffic = lead?.internal ? 'internal' : 'live'
  let reason: Reason
  try {
    const site = company ? await published(company.slug) : null
    if (site?.state === 'unavailable') throw new Failed('offline')
    if (!lead || !company || lead.kind !== 'live' || site?.state !== 'open' || site.settings.site.mode !== 'live') throw new Failed('not-live')
    const token = await linkForJob(job.configurator_id, job.lead_id, job.id)
    await TRANSPORTS[job.channel](job, {
      company: site.settings.site.name, delivery: site.settings.office.delivery, request: lead.request as FenceRequest, estimate: lead.estimate as Estimate | null, projectUrl: projectAddress(token),
    }, { send, env: serverEnv, keep: async (made) => { const { error: lost } = await db.from('fence_deliveries').update(made).eq('id', job.id); check(lost) } })
    await settle(job, { status: 'sent', sent_at: new Date().toISOString(), last_error: null })
    if (job.channel === 'leadconnector' || job.channel === 'webhook') await recordEvent(job.configurator_id, 'crm_delivered', job.lead_id, traffic)
    return 'sent'
  } catch (problem) {
    reason = problem instanceof Failed ? problem.reason : 'server'
  }
  const wait = AGAIN.includes(reason) ? WAITS[job.attempts - 1] : undefined
  await settle(job, { status: wait ? 'pending' : 'failed', last_error: reason, ...(wait ? { next_try_at: new Date(Date.now() + wait * 60_000).toISOString() } : {}) })
  if (job.channel === 'leadconnector' || job.channel === 'webhook') await recordEvent(job.configurator_id, 'crm_failed', `${job.id}:${job.attempts}`, traffic, { details: { reason: reason === 'timeout' ? 'timeout' : reason === 'offline' ? 'offline' : reason === 'limited' ? 'limited' : reason === 'refused' || reason === 'not-allowed' ? 'rejected' : 'server' } })
  return wait ? 'again' : 'failed'
}

/** Sends what is due. Safe to call from a timer, after a request and from a button, even at the same time. */
export async function runDeliveries(options: { leadId?: string; most?: number; send?: Send } = {}): Promise<{ sent: number; again: number; failed: number; held: number }> {
  const result = { sent: 0, again: 0, failed: 0, held: 0 }
  if (options.leadId && !isUuid(options.leadId)) return result
  if (!deliveryOn()) {
    let waiting = db.from('fence_deliveries').update({ status: 'held', last_error: 'delivery-off' }).eq('status', 'pending')
    if (options.leadId) waiting = waiting.eq('lead_id', options.leadId)
    const { data, error } = await waiting.select('id')
    check(error)
    return { ...result, held: data?.length ?? 0 }
  }
  const now = new Date().toISOString()
  let due = db.from('fence_deliveries').select(COLUMNS).or(`and(status.eq.pending,next_try_at.lte.${now}),and(status.eq.sending,locked_until.lt.${now})`).order('next_try_at').limit(options.most ?? 20)
  if (options.leadId) due = due.eq('lead_id', options.leadId)
  const { data, error } = await due
  check(error)
  for (const found of (data ?? []) as Job[]) {
    const job = await claim(found)
    if (job) result[await run(job, options.send ?? fetch)] += 1
  }
  return result
}

/** The button in the inbox. A sent job stays sent. */
export async function retryDelivery(companyId: string, leadId: string, jobId: string, send?: Send): Promise<Pick<Delivery, 'status' | 'last_error'>> {
  if (!isUuid(jobId) || !isUuid(leadId)) throw new Error('This delivery does not exist')
  const mine = () => db.from('fence_deliveries')
  // `attempts` keeps counting, so the transports know that an earlier try may have left something behind.
  const { data, error } = await mine().update({ status: 'pending', next_try_at: new Date().toISOString() }).eq('configurator_id', companyId).eq('lead_id', leadId).eq('id', jobId).in('status', ['failed', 'held', 'pending']).select('id')
  check(error)
  if (!data?.length) throw new Error('This delivery is already done or does not exist')
  await runDeliveries({ leadId, send })
  const { data: after, error: lost } = await mine().select('status, last_error').eq('configurator_id', companyId).eq('id', jobId).single()
  check(lost)
  return after as Pick<Delivery, 'status' | 'last_error'>
}

/** Shows in Ops what would be sent. Uses a made-up request and a stand-in for the other side that fails once on purpose. */
export async function tryInSandbox(settings: FenceSettings, request: FenceRequest): Promise<{ channel: Channel; steps: { text: string; body?: string }[] }[]> {
  const { delivery } = settings.office
  const channels: Channel[] = [...(delivery.emails.length ? ['email' as const] : []), ...(delivery.crm === 'none' ? [] : [delivery.crm])]
  const message: Message = { company: settings.site.name, delivery, request, estimate: null, projectUrl: `${siteAddress()}/fence/shared/example-link` }
  return Promise.all(channels.map(async (channel) => {
    const steps: { text: string; body?: string }[] = []
    let calls = 0
    const send = (async (url: string, init: RequestInit) => {
      const path = `${init.method ?? 'GET'} ${new URL(url).pathname}`
      calls += 1
      if (calls === 1) { steps.push({ text: `${path}: answered with a made-up fault` }); return new Response('{}', { status: 503 }) }
      steps.push({ text: `${path}: accepted by the stand-in`, body: typeof init.body === 'string' ? JSON.stringify(JSON.parse(init.body), null, 2) : undefined })
      return Response.json({ id: 'made-up', contact: { id: 'made-up-contact' }, opportunity: { id: 'made-up-opportunity' }, opportunities: [], notes: [] })
    }) as unknown as Send
    const job: Job = { id: '00000000-0000-4000-8000-000000000000', configurator_id: '', lead_id: '', channel, attempts: 1, provider_id: null, provider_contact: null }
    const keep: Keep = async (made) => { Object.assign(job, made) }
    // Made-up values, so this works before any key exists and never touches one that does.
    const env: Env = (name) => (name === 'FENCE_EMAIL_FROM' ? 'requests@example.com' : name === 'FENCE_EMAIL_URL' ? undefined : channel === 'webhook' ? 'https://crm.example.com/hook' : 'made-up')
    for (; job.attempts <= 2; job.attempts += 1) {
      try { await TRANSPORTS[channel](job, message, { send, keep, env }); steps.push({ text: 'Done' }); break } catch (problem) {
        const reason = problem instanceof Failed ? problem.reason : 'server'
        steps.push({ text: `${REASONS[reason]}${AGAIN.includes(reason) ? ` A real one would try again after ${WAITS[0]} minute.` : ''}` })
        if (!AGAIN.includes(reason)) break
      }
    }
    return { channel, steps }
  }))
}