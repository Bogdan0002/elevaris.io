import { supabaseServer } from '@/lib/db/supabaseServer'
import { deleteOldChats } from './events'
import type { DemoStatus } from './store'

export interface DemoRow { id: string; slug: string; token: string; name: string; domain: string; status: DemoStatus; test: boolean; created: string; messagesUsed: number; maxMessages: number; readingCost: number; visitors: number; engaged: number; chatCost: number; approvedOnce: boolean }
export interface RequestRow { id: string; demoId: string; demo: string; kind: string; name: string; contact: string; note: string | null; status: string; created: string; internal: boolean }
export interface SubscriptionRow { id: string; demo: string; status: string; domain: string; installed: boolean }
export interface Step { label: string; count: number; hint: string }

export interface Report {
  days: number
  generated: number
  visitors: number
  engaged: number
  sawOwnerView: number
  activated: number
  requests: number
  trials: number
  paying: number
  cancelled: number
  messages: number
  messagesPerChat: number
  medianActive: number
  readingCost: number
  chatCost: number
  /** Reading the website plus every message, own tests included, divided by the demos made. */
  costPerDemo: number
  costPerMessage: number
  firstText: number
  latency: number
  blocked: number
  steps: Step[]
  demos: DemoRow[]
  openRequests: RequestRow[]
  subscriptions: SubscriptionRow[]
  /** Visits from the operator's own browser. Left out of the numbers above, shown so a quiet dashboard can be checked. */
  ownVisits: number
  ownMessages: number
}

interface EventRow { demo_id: string; event: string; visitor_id: string | null; session_id: string | null; internal: boolean; metadata: Record<string, unknown> }
interface UsageRow { demo_id: string; kind: string; cost_usd: number; latency_ms: number | null; first_text_ms: number | null; blocked: number; internal: boolean }
interface SessionRow { id: string; demo_id: string; visitor_id: string | null; messages: number; internal: boolean }

const PAGE = 1000
async function all<T>(table: string, columns: string, since: string): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; from < 60_000; from += PAGE) {
    const { data, error } = await supabaseServer.from(table).select(columns).gte('created_at', since).order('created_at').order('id').range(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...(data as unknown as T[]))
    if (data.length < PAGE) break
  }
  return rows
}
async function events(since: string): Promise<EventRow[]> {
  const rows: EventRow[] = []
  for (let from = 0; from < 100_000; from += PAGE) {
    const { data, error } = await supabaseServer.from('ai_chat_events').select('demo_id,event,visitor_id,session_id,internal,metadata').gte('occurred_at', since).order('occurred_at').order('id').range(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...(data as unknown as EventRow[]))
    if (data.length < PAGE) break
  }
  return rows
}

const median = (list: number[]) => { const sorted = list.slice().sort((a, b) => a - b); return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0 }
const sum = (list: number[]) => list.reduce((total, item) => total + item, 0)

export async function aiChatReport(days: number): Promise<Report> {
  await deleteOldChats()
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  const start = '2026-01-01T00:00:00Z'
  type RawDemo = { id: string; slug: string; token: string; domain: string; status: DemoStatus; is_test: boolean; created_at: string; messages_used: number; max_messages: number; generation_cost_usd: number; approved_at: string | null; name: string | null }
  type RawRequest = { id: string; demo_id: string; kind: string; name: string; contact: string; note: string | null; status: string; created_at: string; internal: boolean }
  type RawSubscription = { id: string; demo_id: string; status: string; install_domain: string; installed_at: string | null }
  const [demos, sessions, usage, log, requests, subscriptions] = await Promise.all([
    all<RawDemo>('ai_chat_demos', "id,slug,token,domain,status,is_test,created_at,messages_used,max_messages,generation_cost_usd,approved_at,name:knowledge->business->>name", start),
    all<SessionRow>('ai_chat_sessions', 'id,demo_id,visitor_id,messages,internal', since),
    all<UsageRow>('ai_chat_usage', 'demo_id,kind,cost_usd,latency_ms,first_text_ms,blocked,internal', since),
    events(since),
    all<RawRequest>('ai_chat_activations', '*', start),
    all<RawSubscription>('ai_chat_subscriptions', '*', start),
  ])
  const tests = new Set(demos.filter((demo) => demo.is_test).map((demo) => demo.id))
  const nameOf = (id: string) => { const demo = demos.find((item) => item.id === id); return demo?.name || demo?.domain || 'Deleted demo' }

  const real = log.filter((row) => !row.internal && !tests.has(row.demo_id))
  const chats = sessions.filter((row) => !row.internal && !tests.has(row.demo_id) && row.messages > 0)
  /** One person who opens two demos is counted once for each. Browsers that hide their id count per visit. */
  const who = (row: { demo_id: string; visitor_id: string | null; session_id?: string | null; id?: string }) => `${row.demo_id}:${row.visitor_id || row.session_id || row.id}`
  const people = (names: string[], demo?: string) => new Set(real.filter((row) => names.includes(row.event) && (!demo || row.demo_id === demo)).map(who)).size
  const engagedIn = (demo?: string) => new Set(chats.filter((row) => !demo || row.demo_id === demo).map(who)).size

  const chat = usage.filter((row) => row.kind === 'chat'), reading = usage.filter((row) => row.kind === 'extract')
  const cost = (rows: UsageRow[]) => sum(rows.map((row) => Number(row.cost_usd)))
  const made = demos.filter((demo) => !demo.is_test && demo.created_at >= since && !['failed', 'extracting'].includes(demo.status)).length
  const read = new Set(reading.map((row) => row.demo_id)).size
  const active = new Map<string, number>()
  real.filter((row) => row.event === 'chat_active_time' && row.session_id).forEach((row) => active.set(row.session_id!, (active.get(row.session_id!) || 0) + Number(row.metadata.seconds || 0)))
  const paying = subscriptions.filter((row) => row.status === 'active' && !tests.has(row.demo_id)).length
  /** Browsers that report nothing still count once they write, so nobody can be engaged without being a visitor. */
  const visited = (demo?: string) => new Set([...real.filter((row) => row.event === 'chat_demo_opened'), ...chats].filter((row) => !demo || row.demo_id === demo).map(who)).size
  const visitors = visited(), engaged = engagedIn(), activated = people(['chat_activation_clicked'])
  const sent = people(['chat_request_sent']), trials = real.filter((row) => row.event === 'chat_trial_subscribed').length
  const paid = real.filter((row) => row.event === 'chat_first_payment').length

  return {
    days, generated: made, visitors, engaged, sawOwnerView: people(['chat_business_view_opened']), activated, requests: sent, trials, paying,
    cancelled: real.filter((row) => row.event === 'chat_cancelled').length,
    messages: sum(chats.map((row) => row.messages)), messagesPerChat: chats.length ? sum(chats.map((row) => row.messages)) / chats.length : 0, medianActive: median(Array.from(active.values())),
    readingCost: cost(reading), chatCost: cost(chat), costPerDemo: read ? (cost(reading) + cost(chat)) / read : 0, costPerMessage: chat.length ? cost(chat) / chat.length : 0,
    firstText: median(chat.flatMap((row) => (row.first_text_ms ? [row.first_text_ms] : []))), latency: median(chat.flatMap((row) => (row.latency_ms ? [row.latency_ms] : []))), blocked: sum(chat.map((row) => row.blocked)),
    steps: [
      { label: 'Opened a demo', count: visitors, hint: 'different people' },
      { label: 'Wrote a message', count: engaged, hint: 'at least one' },
      { label: 'Lead filled in', count: people(['chat_lead_populated']), hint: 'the owner view got a first entry' },
      { label: 'Saw the owner view', count: people(['chat_business_view_opened']), hint: 'opened on a phone, or watched it change on a computer' },
      { label: 'Saw the price', count: people(['chat_pricing_viewed']), hint: 'the offer was on screen' },
      { label: 'Tapped activate', count: activated, hint: '' },
      { label: 'Sent a request', count: sent, hint: 'activation or installation help' },
      { label: 'Trial started', count: trials, hint: 'needs billing' },
      { label: 'First payment', count: paid, hint: 'needs billing' },
    ],
    demos: demos.slice().reverse().map((demo) => ({
      id: demo.id, slug: demo.slug, token: demo.token, name: demo.name || demo.domain, domain: demo.domain, status: demo.status, test: demo.is_test, created: demo.created_at, messagesUsed: demo.messages_used, maxMessages: demo.max_messages,
      readingCost: Number(demo.generation_cost_usd), chatCost: cost(chat.filter((row) => row.demo_id === demo.id)), visitors: visited(demo.id), engaged: engagedIn(demo.id), approvedOnce: Boolean(demo.approved_at),
    })),
    openRequests: requests.filter((row) => row.status === 'new').reverse().map((row) => ({ id: row.id, demoId: row.demo_id, demo: nameOf(row.demo_id), kind: row.kind, name: row.name, contact: row.contact, note: row.note, status: row.status, created: row.created_at, internal: row.internal || tests.has(row.demo_id) })),
    subscriptions: subscriptions.map((row) => ({ id: row.id, demo: nameOf(row.demo_id), status: row.status, domain: row.install_domain, installed: Boolean(row.installed_at) })),
    ownVisits: new Set(log.filter((row) => row.internal && row.event === 'chat_demo_opened').map((row) => row.session_id || row.visitor_id || row.demo_id)).size,
    ownMessages: sessions.filter((row) => row.internal).reduce((total, row) => total + row.messages, 0),
  }
}
