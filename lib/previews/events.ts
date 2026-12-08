import { supabaseServer } from '@/lib/db/supabaseServer'

export const PREVIEW_EVENTS = [
  'preview_generated',
  'preview_sent',
  'preview_viewed',
  'preview_engaged',
  'offer_opened',
  'cta_clicked',
  'sales_page_viewed',
  'sales_inquiry',
  'checkout_started',
  'payment_succeeded',
  'onboarding_completed',
] as const

export type PreviewEventName = typeof PREVIEW_EVENTS[number]

// Only block known crawlers / link-unfurl bots — not real in-app browsers.
// Do NOT match the substring "preview" (false-positives) or bare "whatsapp"
// (blocks real prospects who open SMS/WA links in the WhatsApp browser).
const BOT_PATTERN =
  /googlebot|bingbot|slurp|duckduckbot|baiduspider|yandexbot|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|embedly|quora link preview|rogerbot|showyoubot|outbrain|pinterest\/0\.|applebot|semrushbot|ahrefsbot|dotbot|petalbot|bytespider|gptbot|claudebot|headlesschrome|lighthouse|pingdom|uptimerobot|phantomjs|crawl|spider/i
const VISITOR_PATTERN = /^[A-Za-z0-9-]{8,64}$/

export function isLikelyBot(userAgent: string | null): boolean {
  if (!userAgent) return true
  // WhatsApp/iMessage unfurlers are short UA strings without a normal browser engine.
  if (/^WhatsApp\//i.test(userAgent) && !/AppleWebKit|Chrome|Safari|Mobile/i.test(userAgent)) return true
  return BOT_PATTERN.test(userAgent)
}

export function isValidVisitorId(value: unknown): value is string {
  return typeof value === 'string' && VISITOR_PATTERN.test(value)
}

export async function recordPreviewEvent(input: {
  event: PreviewEventName
  attributionId: string
  path?: string
  eventKey?: string
  visitorId?: string
  userAgent?: string | null
  internal?: boolean
}): Promise<void> {
  if (!input.attributionId || input.attributionId.length < 8 || input.attributionId.length > 80) return
  if (input.internal || input.attributionId.startsWith('test_')) return
  const serverSide = ['preview_generated', 'preview_sent', 'payment_succeeded', 'onboarding_completed'].includes(input.event)
  if (!serverSide && isLikelyBot(input.userAgent || null)) return
  const visitorId = isValidVisitorId(input.visitorId) ? input.visitorId : undefined
  const eventKey = (input.eventKey || [input.attributionId, input.event, visitorId].filter(Boolean).join(':')).slice(0, 180)
  const row = {
    attribution_id: input.attributionId,
    event: input.event,
    event_key: eventKey,
    path: input.path?.slice(0, 300),
  }
  try {
    let { error } = await supabaseServer.from('preview_events')
      .upsert({ ...row, visitor_id: visitorId }, { onConflict: 'event_key', ignoreDuplicates: true })
    if (error?.message.includes('visitor_id')) {
      ({ error } = await supabaseServer.from('preview_events').upsert(row, { onConflict: 'event_key', ignoreDuplicates: true }))
    }
    if (error) console.error('[preview-events]', error.message)
  } catch (error) {
    console.error('[preview-events]', error)
  }
}
