import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { PREVIEW_EVENTS, isValidUiVersion, recordPreviewEvent, type PreviewEventName } from '@/lib/previews/events'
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

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  const allowed = await consumeRateLimit(`events:${ip}`, 60, 60_000)
  if (!allowed) return NextResponse.json({ ok: false }, { status: 429 })

  const body = await request.json().catch(() => null) as {
    event?: string
    attributionId?: string
    visitorId?: string
    path?: string
    source?: string
    uiVersion?: string
    variant?: string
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

  const jar = cookies()
  const isOperator = await verifyOpsSession(jar.get('elevaris_ops')?.value)
  const isInternalBrowser = await verifyInternalMarker(jar.get(INTERNAL_MARKER_COOKIE)?.value)
  const path = typeof body.path === 'string' ? body.path : ''
  const onProspectPreview = path.startsWith('/p/')
  const internal =
    request.headers.get('x-elevaris-test') === '1' ||
    isInternalBrowser ||
    (isOperator && !onProspectPreview)

  const source = OFFER_SOURCES.includes(body.source as OfferSource) ? body.source : undefined
  const uiVersion = isValidUiVersion(body.uiVersion) ? body.uiVersion : undefined
  const variant = body.variant === 'a' || body.variant === 'b' ? body.variant : undefined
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
    metadata: source || uiVersion || variant || depth ? { source, offer_ui_version: uiVersion, variant, depth } : undefined,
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
