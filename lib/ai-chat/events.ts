import { cookies } from 'next/headers'
import { supabaseServer } from '@/lib/db/supabaseServer'
import { INTERNAL_MARKER_COOKIE, verifyInternalMarker } from '@/lib/ops/session'
import { isLikelyBot, isValidVisitorId } from '@/lib/previews/events'

/** What the visitor's browser may report. Everything else is written by the server itself. */
export const BROWSER_EVENTS = [
  'chat_demo_opened', 'chat_first_interaction', 'chat_suggestion_clicked', 'chat_message', 'chat_business_view_opened', 'chat_lead_populated',
  'chat_active_time', 'chat_pricing_viewed', 'chat_activation_clicked', 'chat_assistance_clicked',
] as const
export type BrowserEvent = typeof BROWSER_EVENTS[number]
export type ServerEvent = 'chat_demo_generated' | 'chat_request_sent' | 'chat_checkout_started' | 'chat_trial_subscribed' | 'chat_installation_verified' | 'chat_first_payment' | 'chat_cancelled'

/** These can happen again and again in one visit. The others count once. */
const REPEATING = new Set<string>(['chat_suggestion_clicked', 'chat_message', 'chat_active_time'])

/** Only numbers and fixed words get through, so nothing a visitor wrote can end up here. */
const DETAILS: Record<string, (value: unknown) => boolean> = {
  index: (value) => Number.isInteger(value) && Number(value) >= 0 && Number(value) < 100,
  known: (value) => Number.isInteger(value) && Number(value) >= 0 && Number(value) < 50,
  seconds: (value) => Number.isInteger(value) && Number(value) > 0 && Number(value) <= 900,
  from: (value) => value === 'start' || value === 'followup' || value === 'bar' || value === 'offer' || value === 'limit',
  how: (value) => value === 'tab' || value === 'beside' || value === 'notice',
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
  const { error } = await supabaseServer.from('ai_chat_events').upsert({
    demo_id: demoId, event, event_key: `${demoId}:${event}:${REPEATING.has(event) ? report.id : report.session}`, visitor_id: isValidVisitorId(report.visitor) ? report.visitor : null, session_id: report.session,
    internal, metadata: safeDetails(report.details),
  }, { onConflict: 'event_key', ignoreDuplicates: true })
  if (error) console.error('[ai-chat] event failed', error.message)
  return !error
}

export async function recordServerEvent(demoId: string, event: ServerEvent, key: string, internal: boolean, visitor?: string | null): Promise<void> {
  const { error } = await supabaseServer.from('ai_chat_events').upsert({ demo_id: demoId, event, event_key: `${demoId}:${event}:${key}`, visitor_id: visitor || null, internal, metadata: {} }, { onConflict: 'event_key', ignoreDuplicates: true })
  if (error) console.error('[ai-chat] event failed', error.message)
}
