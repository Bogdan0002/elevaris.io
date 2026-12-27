import { smartServerRow, type SmartRow } from './events'

export interface StripeCheckoutEvent {
  id?: string
  type?: string
  livemode?: boolean
  data?: {
    object?: {
      id?: string
      created?: number
      payment_status?: string
      client_reference_id?: string
      metadata?: { attributionId?: string }
    }
  }
}

/**
 * Checkout facts from a verified Stripe webhook. A click on our button is never a checkout: "started" needs a session Stripe created
 * and "paid" needs one Stripe calls paid. Test payments are left out, and the session id in the key keeps repeats from counting twice.
 */
export function smartRowsFromStripe(event: StripeCheckoutEvent): SmartRow[] {
  const session = event.data?.object
  const attributionId = session?.client_reference_id || session?.metadata?.attributionId
  if (event.livemode !== true || !session?.id || !attributionId || attributionId.length < 8 || attributionId.length > 80) return []
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.expired') return []

  const created = session.created ? new Date(session.created * 1000) : new Date()
  // The session's creation time links the payment to the visit that opened it, however long the visitor took to pay.
  const rows = [smartServerRow({ event: 'smart_checkout_started', attributionId, key: `session:${session.id}`, occurredAt: created })]
  if (event.type === 'checkout.session.completed' && session.payment_status !== 'unpaid') {
    rows.push(smartServerRow({
      event: 'smart_payment_completed', attributionId, key: `paid:${session.id}`, metadata: { checkoutAt: created.toISOString() },
    }))
  }
  return rows
}
