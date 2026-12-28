import { cookies } from 'next/headers'
import { supabaseServer } from '@/lib/db/supabaseServer'
import { INTERNAL_MARKER_COOKIE, verifyInternalMarker } from '@/lib/ops/session'
import { isLikelyBot, isValidVisitorId } from '@/lib/previews/events'
import { BROWSER_EVENTS, CLICKS, FROM, INSTALLERS, REASONS, SECTIONS } from './track-list'

export type ServerEvent = 'chat_demo_generated' | 'chat_link_copied' | 'chat_said' | 'chat_request_sent' | 'chat_checkout_started' | 'chat_trial_subscribed' | 'chat_installation_verified' | 'chat_first_payment' | 'chat_cancelled'

/** These can happen again and again in one visit. The others count once. */
const REPEATING = new Set<string>(['chat_suggestion_clicked', 'chat_message', 'chat_active_time', 'chat_activation_clicked', 'chat_clicked', 'chat_installer_chosen', 'chat_start_closed'])

const oneOf = (words: object) => (value: unknown) => typeof value === 'string' && Object.prototype.hasOwnProperty.call(words, value)
/** Only numbers and fixed words get through from a browser. What was said in the chat is written by the server. */
const DETAILS: Record<string, (value: unknown) => boolean> = {
  index: (value) => Number.isInteger(value) && Number(value) >= 0 && Number(value) < 100,
  known: (value) => Number.isInteger(value) && Number(value) >= 0 && Number(value) < 50,
  seconds: (value) => Number.isInteger(value) && Number(value) > 0 && Number(value) <= 900,
  from: oneOf(FROM), section: oneOf(SECTIONS), what: oneOf(CLICKS), installer: oneOf(INSTALLERS), reason: oneOf(REASONS),
  step: (value) => value === 'installer' || value === 'contact',
  how: (value) => value === 'beside' || value === 'notice' || value === 'scroll',
  language: (value) => value === 'en' || value === 'es',
  status: (value) => value === 'new' || value === 'collecting' || value === 'qualified',
  device: (value) => value === 'mobile' || value === 'desktop',
}

export const safeDetails = (raw: unknown): Record<string, string | number> => Object.fromEntries(
  Object.entries(raw && typeof raw === 'object' ? raw : {}).filter(([key, value]) => Object.prototype.hasOwnProperty.call(DETAILS, key) && DETAILS[key](value))) as Record<string, string | number>

/** Our own team (the marker cookie every operator browser carries), automated tests and test deployments. */
export async function isInternal(request: Request, automated = false): Promise<boolean> {
  return automated || request.headers.get('x-elevaris-test') === '1' || Boolean(process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production')
    || await verifyInternalMarker(cookies().get(INTERNAL_MARKER_COOKIE)?.value)
}

export interface BrowserReport { id: string; event: string; session: string; visitor?: string; details?: unknown }

export async function storeBrowserEvent(demoId: string, report: BrowserReport, request: Request, internal: boolean): Promise<boolean> {
  const event = BROWSER_EVENTS.find((name) => name === report.event)
  if (!event || !isValidVisitorId(report.id) || !isValidVisitorId(report.session) || isLikelyBot(request.headers.get('user-agent'))) return false
  const details = safeDetails(report.details)
  const { error } = await supabaseServer.from('ai_chat_events').upsert({
    demo_id: demoId, event, event_key: `${demoId}:${event}:${REPEATING.has(event) ? report.id : report.session}${details.section ? `:${details.section}` : ''}`, visitor_id: isValidVisitorId(report.visitor) ? report.visitor : null, session_id: report.session,
    internal, metadata: details,
  }, { onConflict: 'event_key', ignoreDuplicates: true })
  if (error) console.error('[ai-chat] event failed', error.message)
  return !error
}

interface Extra { visitor?: string | null; session?: string | null; metadata?: Record<string, string | number> }
export async function recordServerEvent(demoId: string, event: ServerEvent, key: string, internal: boolean, { visitor, session, metadata = {} }: Extra = {}): Promise<void> {
  const { error } = await supabaseServer.from('ai_chat_events').upsert({ demo_id: demoId, event, event_key: `${demoId}:${event}:${key}`, visitor_id: visitor || null, session_id: session || null, internal, metadata }, { onConflict: 'event_key', ignoreDuplicates: true })
  if (error) console.error('[ai-chat] event failed', error.message)
}

/** What was written in a demo chat is deleted after this many days. The page says so. */
export const KEEP_CHATS_DAYS = 90
export async function deleteOldChats(): Promise<void> {
  const { error } = await supabaseServer.from('ai_chat_events').delete().eq('event', 'chat_said').lt('occurred_at', new Date(Date.now() - KEEP_CHATS_DAYS * 86_400_000).toISOString())
  if (error) console.error('[ai-chat] old chats not deleted', error.message)
}
