import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import {
  PREVIEW_EVENTS, isLikelyBot, isValidUiVersion, isValidVisitorId, recordPreviewEvent, smartRows, storeSmartRows, type PreviewEventName,
} from '@/lib/previews/events'
import { predefinedId, sanitizeSmartEvent, type SmartEnvelope, type SmartEvent } from '@/lib/previews/smart-events'
import { OFFER_SOURCES, type OfferSource } from '@/lib/constants/offer'
import { consumeRateLimit } from '@/lib/ops/rate-limit'
import { INTERNAL_MARKER_COOKIE, verifyInternalMarker, verifyOpsSession } from '@/lib/ops/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const PUBLIC_EVENTS = new Set<PreviewEventName>([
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
])

/** Our own team, recognised by the ops cookies, and automated tests. */
async function isInternalVisit(request: Request, path: string): Promise<boolean> {
  const jar = cookies()
  if (request.headers.get('x-elevaris-test') === '1' || await verifyInternalMarker(jar.get(INTERNAL_MARKER_COOKIE)?.value)) return true
  return !path.startsWith('/p/') && await verifyOpsSession(jar.get('elevaris_ops')?.value)
}

const MAX_BATCH = 60

/** The detailed Smart Website and tool events. Each has its own id, so the browser may send a batch as often as it needs to. */
async function recordBatch(request: Request, body: SmartEnvelope) {
  const valid = typeof body.attributionId === 'string' && body.attributionId.length >= 8 && body.attributionId.length <= 80 &&
    isValidVisitorId(body.visitorId) && isValidVisitorId(body.sessionId) && Number.isFinite(body.sentAt) && body.batch.length <= MAX_BATCH
  if (!valid) return NextResponse.json({ ok: false }, { status: 400 })

  const path = typeof body.path === 'string' ? body.path.slice(0, 300) : ''
  const skipped = body.test === true || isLikelyBot(request.headers.get('user-agent')) || await isInternalVisit(request, path)
  const events = body.batch.map(sanitizeSmartEvent).filter((event): event is SmartEvent => event !== null)
  if (skipped || !events.length) return NextResponse.json({ ok: true, recorded: false })

  const outcome = await storeSmartRows(smartRows({
    attributionId: body.attributionId,
    visitorId: body.visitorId,
    sessionId: body.sessionId,
    returning: body.returning === true,
    path,
    uiVersion: isValidUiVersion(body.uiVersion) ? body.uiVersion : 'v0',
    industry: predefinedId(body.industry),
    device: body.device === 'mobile' ? 'mobile' : 'desktop',
    viewport: /^\d{2,5}x\d{2,5}$/.test(body.viewport) ? body.viewport : 'unknown',
    sentAt: body.sentAt,
  }, events, Date.now()))
  if (outcome === 'retry') return NextResponse.json({ ok: false }, { status: 503 })
  return NextResponse.json({ ok: true, recorded: outcome === 'stored' })
}

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  const received = await request.json().catch(() => null)
  const detailed = Array.isArray(received?.batch)
  const allowed = await consumeRateLimit(`${detailed ? 'smart' : 'events'}:${ip}`, detailed ? 120 : 60, 60_000)
  if (!allowed) return NextResponse.json({ ok: false }, { status: 429 })
  if (detailed) return recordBatch(request, received as SmartEnvelope)

  const body = received as {
    event?: string
    attributionId?: string
    visitorId?: string
    path?: string
    source?: string
    uiVersion?: string
    depth?: number
  } | null
  if (!body?.event || !body.attributionId || !PREVIEW_EVENTS.includes(body.event as PreviewEventName)) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  if (!PUBLIC_EVENTS.has(body.event as PreviewEventName)) {
    return NextResponse.json({ ok: false }, { status: 403 })
  }
  if (body.attributionId.length < 8 || body.attributionId.length > 80) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  const path = typeof body.path === 'string' ? body.path : ''
  const internal = await isInternalVisit(request, path)

  const source = OFFER_SOURCES.includes(body.source as OfferSource) ? body.source : undefined
  const uiVersion = isValidUiVersion(body.uiVersion) ? body.uiVersion : undefined
  const depth = body.event === 'offer_scroll' && [25, 50, 75, 100].includes(Number(body.depth)) ? Number(body.depth) : undefined
  if (body.event === 'offer_scroll' && !depth) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  await recordPreviewEvent({
    event: body.event as PreviewEventName,
    attributionId: body.attributionId,
    visitorId: body.visitorId,
    path,
    userAgent: request.headers.get('user-agent'),
    internal,
    metadata: source || uiVersion || depth ? { source, offer_ui_version: uiVersion, depth } : undefined,
  })

  const response = NextResponse.json({ ok: true, recorded: !internal })
  response.cookies.set('elevaris_ref', body.attributionId, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 90,
    path: '/',
  })
  return response
}
