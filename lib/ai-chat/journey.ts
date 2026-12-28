import { supabaseServer } from '@/lib/db/supabaseServer'
import { CLICKS, FROM, INSTALLERS, REASONS, SECTIONS } from './track-list'

export interface Visit {
  id: string
  started: string
  device: string
  internal: boolean
  seconds: number
  messages: number
  steps: string[]
  clicks: string[]
  talk: Array<{ asked: string; answered: string }>
  installer?: string
  reason?: string
  closed?: string
}

export interface Journey {
  visits: Visit[]
  outside: number
  own: number
  opened: boolean
  wrote: boolean
  seconds: number
  messages: number
}

interface EventRow { event: string; visitor_id: string | null; session_id: string | null; internal: boolean; metadata: Record<string, unknown>; occurred_at: string }

const words = (table: object, key: unknown) => (typeof key === 'string' && key in table ? String((table as Record<string, string>)[key]) : '')

/** Everything one demo did, visit by visit. Own tests stay in, marked, so a quiet dashboard can be checked here. */
export async function demoJourney(demoId: string): Promise<Journey> {
  const rows: EventRow[] = []
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await supabaseServer.from('ai_chat_events').select('event,visitor_id,session_id,internal,metadata,occurred_at').eq('demo_id', demoId).order('occurred_at').range(from, from + 999)
    if (error) throw new Error(error.message)
    rows.push(...(data as EventRow[]))
    if (data.length < 1000) break
  }
  const visits = new Map<string, Visit>()
  const visit = (row: EventRow) => {
    const id = row.session_id || row.visitor_id || 'unknown'
    const found = visits.get(id) || { id, started: row.occurred_at, device: '', internal: row.internal, seconds: 0, messages: 0, steps: [], clicks: [], talk: [] }
    found.internal = found.internal && row.internal
    if (typeof row.metadata.device === 'string') found.device = row.metadata.device === 'mobile' ? 'Phone' : 'Computer'
    visits.set(id, found)
    return found
  }
  const once = (list: string[], text: string) => { if (text && !list.includes(text)) list.push(text) }

  for (const row of rows) {
    if (row.event === 'chat_demo_generated' || row.event === 'chat_link_copied') continue
    const item = visit(row)
    if (row.event === 'chat_demo_opened') once(item.steps, 'Opened the link')
    if (row.event === 'chat_first_interaction') once(item.steps, 'Started the chat')
    if (row.event === 'chat_business_view_opened') once(item.steps, 'Looked at what the owner receives')
    if (row.event === 'chat_lead_populated') once(item.steps, 'The lead sheet filled in')
    if (row.event === 'chat_pricing_viewed') once(item.steps, 'Saw the offer')
    if (row.event === 'chat_section_seen') once(item.steps, words(SECTIONS, row.metadata.section))
    if (row.event === 'chat_activation_clicked') once(item.steps, `Tapped start${words(FROM, row.metadata.from) ? `, from ${words(FROM, row.metadata.from)}` : ''}`)
    if (row.event === 'chat_assistance_clicked') once(item.steps, 'Asked for installation help')
    if (row.event === 'chat_request_sent') once(item.steps, 'Sent the request')
    if (row.event === 'chat_declined') { item.reason = words(REASONS, row.metadata.reason); once(item.steps, 'Said no') }
    if (row.event === 'chat_active_time') item.seconds += Number(row.metadata.seconds || 0)
    if (row.event === 'chat_message') item.messages += 1
    if (row.event === 'chat_suggestion_clicked') once(item.clicks, row.metadata.from === 'start' ? 'Tapped a first question' : 'Tapped a suggested answer')
    if (row.event === 'chat_clicked') once(item.clicks, words(CLICKS, row.metadata.what) || 'Tapped something')
    if (row.event === 'chat_installer_chosen') item.installer = words(INSTALLERS, row.metadata.installer)
    if (row.event === 'chat_start_closed') item.closed = row.metadata.step === 'contact' ? 'Closed after choosing who installs' : 'Closed before choosing who installs'
    if (row.event === 'chat_said') item.talk.push({ asked: String(row.metadata.asked || ''), answered: String(row.metadata.answered || '') })
  }

  const list = Array.from(visits.values()).sort((a, b) => b.started.localeCompare(a.started))
  const outside = list.filter((item) => !item.internal)
  const counted = outside.length ? outside : list
  return {
    visits: list,
    outside: outside.length,
    own: list.length - outside.length,
    opened: counted.some((item) => item.steps.includes('Opened the link')),
    wrote: counted.some((item) => item.messages > 0),
    seconds: counted.reduce((sum, item) => sum + item.seconds, 0),
    messages: counted.reduce((sum, item) => sum + item.messages, 0),
  }
}
