import { NextResponse } from 'next/server'
import { recordPreviewEvent, storeSmartRows } from '@/lib/previews/events'
import { smartRowsFromStripe, type StripeCheckoutEvent } from '@/lib/previews/smart-stripe'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

async function verifyStripeSignature(payload: string, header: string | null, secret: string): Promise<boolean> {
  if (!header) return false
  const parts = Object.fromEntries(header.split(',').map((part) => {
    const [key, value] = part.split('=')
    return [key, value]
  }))
  const timestamp = parts.t
  const signature = parts.v1
  if (!timestamp || !signature) return false
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signed = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`))
  const expected = Array.from(new Uint8Array(signed)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return expected === signature
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  const payload = await request.text()
  if (!secret || !(await verifyStripeSignature(payload, request.headers.get('stripe-signature'), secret))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  const event = JSON.parse(payload) as StripeCheckoutEvent
  // Test-mode payments (shared endpoint or Stripe CLI) must never count as real subscriptions.
  if (event.type === 'checkout.session.completed' && event.livemode === true) {
    const session = event.data?.object
    const attributionId = session?.client_reference_id || session?.metadata?.attributionId
    if (attributionId) {
      // Keyed by checkout session so Stripe retries and duplicate deliveries record one payment.
      await recordPreviewEvent({
        event: 'payment_succeeded',
        attributionId,
        eventKey: `${attributionId}:payment_succeeded:${session?.id || event.id || 'stripe'}`,
      })
    }
  }

  await storeSmartRows(smartRowsFromStripe(event))

  return NextResponse.json({ received: true })
}
