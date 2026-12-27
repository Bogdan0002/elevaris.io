import { applyStripeEvent, billingEnabled, signatureFits } from '@/lib/ai-chat/billing'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Stripe's address for AI Chat only. It answers 404 until billing is switched on. */
export async function POST(request: Request) {
  if (!billingEnabled()) return Response.json({ error: 'Billing is switched off' }, { status: 404 })
  const payload = await request.text()
  if (!signatureFits(payload, request.headers.get('stripe-signature'), process.env.AI_CHAT_STRIPE_WEBHOOK_SECRET || '')) return Response.json({ error: 'Invalid signature' }, { status: 400 })
  try { await applyStripeEvent(JSON.parse(payload)) } catch (error) {
    console.error('[ai-chat] stripe event failed', error instanceof Error ? error.message : 'unknown')
    return Response.json({ error: 'Try again' }, { status: 503 })
  }
  return Response.json({ received: true })
}
