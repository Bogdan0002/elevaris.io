import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { STRIPE_CHECKOUT_URLS } from '@/lib/constants/pricing'
import { previewPrice } from '@/lib/constants/preview-price'
import { OFFER_SOURCES, type OfferSource } from '@/lib/constants/offer'
import { isLikelyBot, isValidUiVersion, isValidVisitorId, recordPreviewEvent, smartServerRow, storeSmartRows } from '@/lib/previews/events'
import { consumeRateLimit } from '@/lib/ops/rate-limit'
import { INTERNAL_MARKER_COOKIE, verifyInternalMarker } from '@/lib/ops/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const PLANS = {
  launch: STRIPE_CHECKOUT_URLS.launch,
  growth: STRIPE_CHECKOUT_URLS.growth,
  accelerator: STRIPE_CHECKOUT_URLS.accelerator,
} as const

export async function GET(request: Request) {
  const url = new URL(request.url)
  const plan = url.searchParams.get('plan') as keyof typeof PLANS | null
  const ref = (url.searchParams.get('ref') || '').slice(0, 80)
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  const allowed = await consumeRateLimit(`checkout:${ip}`, 20, 60_000)
  if (!allowed) return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  if (!plan || !PLANS[plan]) return NextResponse.json({ error: 'Unknown plan' }, { status: 400 })

  if (ref) {
    const source = url.searchParams.get('src')
    const uiVersion = url.searchParams.get('ui')
    const validSource = OFFER_SOURCES.includes(source as OfferSource) ? source as string : undefined
    const validVersion = isValidUiVersion(uiVersion) ? uiVersion : undefined
    const internal = await verifyInternalMarker(cookies().get(INTERNAL_MARKER_COOKIE)?.value)
    await recordPreviewEvent({
      event: 'checkout_started',
      attributionId: ref,
      path: `/api/checkout?plan=${plan}`,
      userAgent: request.headers.get('user-agent'),
      internal,
      metadata: validSource || validVersion ? { source: validSource, offer_ui_version: validVersion } : undefined,
    })
    // Which visit was sent to Stripe. Stripe only reports the preview back, so this is how a payment finds its visitor.
    const id = (name: string) => { const value = url.searchParams.get(name); return isValidVisitorId(value) ? value : undefined }
    const visitorId = id('vid')
    if (visitorId && !internal && ref.length >= 8 && !isLikelyBot(request.headers.get('user-agent'))) {
      await storeSmartRows([smartServerRow({
        event: 'smart_checkout_redirect', attributionId: ref, key: `redirect:${crypto.randomUUID()}`,
        visitorId, sessionId: id('sid'), runId: id('run'), metadata: validVersion ? { ui: validVersion } : undefined,
      })])
    }
  }

  // Previews have their own price. Links from the main website keep the plan they show.
  const fromPreview = plan === 'launch' && OFFER_SOURCES.includes(url.searchParams.get('src') as OfferSource)
  const destination = new URL(fromPreview ? previewPrice().checkoutUrl : PLANS[plan])
  if (ref) destination.searchParams.set('client_reference_id', ref)
  return NextResponse.redirect(destination)
}
