import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { STRIPE_CHECKOUT_URLS } from '@/lib/constants/pricing'
import { previewPrice } from '@/lib/constants/preview-price'
import { OFFER_SOURCES, type OfferSource } from '@/lib/constants/offer'
import { isValidUiVersion, recordPreviewEvent } from '@/lib/previews/events'
import { variantFromUiVersion } from '@/lib/previews/offer-variant'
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
    const variant = variantFromUiVersion(validVersion) || undefined
    await recordPreviewEvent({
      event: 'checkout_started',
      attributionId: ref,
      path: `/api/checkout?plan=${plan}`,
      userAgent: request.headers.get('user-agent'),
      internal: await verifyInternalMarker(cookies().get(INTERNAL_MARKER_COOKIE)?.value),
      metadata: validSource || validVersion ? { source: validSource, offer_ui_version: validVersion, variant } : undefined,
    })
  }

  // Previews have their own price. Links from the main website keep the plan they show.
  const fromPreview = plan === 'launch' && OFFER_SOURCES.includes(url.searchParams.get('src') as OfferSource)
  const destination = new URL(fromPreview ? previewPrice().checkoutUrl : PLANS[plan])
  if (ref) destination.searchParams.set('client_reference_id', ref)
  return NextResponse.redirect(destination)
}
