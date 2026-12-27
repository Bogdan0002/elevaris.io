import { supabaseServer } from '@/lib/db/supabaseServer'
import { SMART_TRACKING_VERSION, occurredAt, type SmartEnvelope, type SmartEvent, type SmartServerEventName } from './smart-events'

export const PREVIEW_EVENTS = [
  'preview_generated',
  'preview_sent',
  'preview_viewed',
  'preview_engaged',
  'offer_impression',
  'offer_opened',
  'offer_engaged',
  'offer_scroll',
  'pricing_viewed',
  'contact_clicked',
  'cta_clicked',
  'sales_page_viewed',
  'sales_inquiry',
  'checkout_started',
  'payment_succeeded',
  'onboarding_completed',
] as const

export type PreviewEventName = typeof PREVIEW_EVENTS[number]

export interface PreviewEventMetadata {
  source?: string
  offer_ui_version?: string
  depth?: number
}

// Only block known crawlers / link-unfurl bots — not real in-app browsers.
// Do NOT match the substring "preview" (false-positives) or bare "whatsapp"
// (blocks real prospects who open SMS/WA links in the WhatsApp browser).
const BOT_PATTERN =
  /googlebot|bingbot|slurp|duckduckbot|baiduspider|yandexbot|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|embedly|quora link preview|rogerbot|showyoubot|outbrain|pinterest\/0\.|applebot|semrushbot|ahrefsbot|dotbot|petalbot|bytespider|gptbot|claudebot|headlesschrome|lighthouse|pingdom|uptimerobot|phantomjs|crawl|spider/i
const VISITOR_PATTERN = /^[A-Za-z0-9-]{8,64}$/
const VERSION_PATTERN = /^v\d{1,2}$/

export function isLikelyBot(userAgent: string | null): boolean {
  if (!userAgent) return true
  // WhatsApp/iMessage unfurlers are short UA strings without a normal browser engine.
  if (/^WhatsApp\//i.test(userAgent) && !/AppleWebKit|Chrome|Safari|Mobile/i.test(userAgent)) return true
  return BOT_PATTERN.test(userAgent)
}

export function isValidVisitorId(value: unknown): value is string {
  return typeof value === 'string' && VISITOR_PATTERN.test(value)
}

export function isValidUiVersion(value: unknown): value is string {
  return typeof value === 'string' && VERSION_PATTERN.test(value)
}

/** Event keys are `attribution:event[:visitor][:version]`; the version suffix lets a v1-era visitor be re-recorded under v2. */
export function baseEventKey(eventKey: string): string {
  return eventKey.replace(/:v\d{1,2}$/, '')
}

export async function recordPreviewEvent(input: {
  event: PreviewEventName
  attributionId: string
  path?: string
  eventKey?: string
  visitorId?: string
  userAgent?: string | null
  internal?: boolean
  metadata?: PreviewEventMetadata
}): Promise<void> {
  if (!input.attributionId || input.attributionId.length < 8 || input.attributionId.length > 80) return
  if (input.internal || input.attributionId.startsWith('test_')) return
  const serverSide = ['preview_generated', 'preview_sent', 'payment_succeeded', 'onboarding_completed'].includes(input.event)
  if (!serverSide && isLikelyBot(input.userAgent || null)) return
  const visitorId = isValidVisitorId(input.visitorId) ? input.visitorId : undefined
  const version = isValidUiVersion(input.metadata?.offer_ui_version) ? input.metadata?.offer_ui_version : undefined
  const depth = input.event === 'offer_scroll' && typeof input.metadata?.depth === 'number' ? String(input.metadata.depth) : undefined
  const eventKey = (
    input.eventKey ||
    [input.attributionId, input.event, visitorId, version, depth].filter(Boolean).join(':')
  ).slice(0, 180)
  const metadata = input.metadata
    ? Object.fromEntries(Object.entries(input.metadata).filter(([, value]) => value !== undefined && value !== ''))
    : undefined
  const storedMetadata = metadata && Object.keys(metadata).length ? metadata : undefined
  const row = {
    attribution_id: input.attributionId,
    event: input.event,
    event_key: eventKey,
    path: input.path?.slice(0, 300),
  }
  try {
    let { error } = await supabaseServer.from('preview_events')
      .upsert({ ...row, visitor_id: visitorId, metadata: storedMetadata }, { onConflict: 'event_key', ignoreDuplicates: true })
    // Tolerate databases where migration 004 (metadata) or 003 (visitor_id) has not run yet.
    if (error?.message.includes('metadata')) {
      ({ error } = await supabaseServer.from('preview_events')
        .upsert({ ...row, visitor_id: visitorId }, { onConflict: 'event_key', ignoreDuplicates: true }))
    }
    if (error?.message.includes('visitor_id')) {
      ({ error } = await supabaseServer.from('preview_events').upsert(row, { onConflict: 'event_key', ignoreDuplicates: true }))
    }
    if (error) console.error('[preview-events]', input.event, error.message)
  } catch (error) {
    console.error('[preview-events]', error)
  }
}

/** One row of the detailed Smart Website analytics, as stored in preview_events. */
export interface SmartRow {
  attribution_id: string
  event: string
  event_key: string
  visitor_id: string | null
  session_id: string | null
  run_id: string | null
  path: string | null
  occurred_at: string
  tracking_version: number
  metadata: Record<string, unknown>
}

/** Turns a checked browser batch into rows. The key comes from the event's own id, so a repeated delivery changes nothing. */
export function smartRows(envelope: Omit<SmartEnvelope, 'batch' | 'test' | 'trackingVersion'>, events: SmartEvent[], receivedAt: number): SmartRow[] {
  return events.map((event) => {
    const { id, at, runId, event: name, ...details } = event
    // A visitor sees the card once per session, whichever size of it was shown and however often the page was reloaded.
    const key = name === 'smart_card_impression' ? `impression:${envelope.attributionId}:${envelope.visitorId}:${envelope.sessionId}` : id
    return {
      attribution_id: envelope.attributionId,
      event: name,
      event_key: `sw:${key}`,
      visitor_id: envelope.visitorId,
      session_id: envelope.sessionId,
      run_id: runId || null,
      path: envelope.path,
      occurred_at: occurredAt(at, envelope.sentAt, receivedAt),
      tracking_version: SMART_TRACKING_VERSION,
      metadata: {
        ...details,
        ui: envelope.uiVersion,
        device: envelope.device,
        viewport: envelope.viewport,
        ...(envelope.industry && { industry: envelope.industry }),
        ...(envelope.returning && { returning: true }),
      },
    }
  })
}

export function smartServerRow(input: {
  event: SmartServerEventName
  attributionId: string
  key: string
  occurredAt?: Date
  visitorId?: string
  sessionId?: string
  runId?: string
  metadata?: Record<string, unknown>
}): SmartRow {
  return {
    attribution_id: input.attributionId,
    event: input.event,
    event_key: `sw:${input.key}`,
    visitor_id: input.visitorId || null,
    session_id: input.sessionId || null,
    run_id: input.runId || null,
    path: null,
    occurred_at: (input.occurredAt || new Date()).toISOString(),
    tracking_version: SMART_TRACKING_VERSION,
    metadata: input.metadata || {},
  }
}

/** 'retry' means the browser should send the batch again; 'not_ready' that migration 006 has not been run. */
export async function storeSmartRows(rows: SmartRow[]): Promise<'stored' | 'not_ready' | 'retry'> {
  const real = rows.filter((row) => !row.attribution_id.startsWith('test_'))
  if (!real.length) return 'stored'
  try {
    const { error } = await supabaseServer.from('preview_events').upsert(real, { onConflict: 'event_key', ignoreDuplicates: true })
    if (!error) return 'stored'
    // A missing column (PGRST204, 42703) or the old list of allowed events (23514) both mean the migration is still to come.
    if (['PGRST204', '42703', '23514'].includes(error.code)) return 'not_ready'
    console.error('[smart-events]', error.code, error.message)
  } catch (error) {
    console.error('[smart-events]', error)
  }
  return 'retry'
}
