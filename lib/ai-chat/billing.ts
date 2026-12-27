import { createHmac, randomBytes, timingSafeEqual } from 'crypto'
import { supabaseServer } from '@/lib/db/supabaseServer'
import { recordServerEvent } from './events'
import { safeFetch } from './safe-fetch'
import { demoById, demoPath, type Demo } from './store'

// Ready for Stripe, switched off. Nothing here runs until AI_CHAT_BILLING is "on" and the three keys below are set.
// AI Chat uses its own keys and its own webhook address. Its checkouts carry only aiChatDemoId, never the ids of the
// Smart Website, so the existing Stripe handler and its numbers don't notice them.

const settings = () => ({ secret: process.env.AI_CHAT_STRIPE_SECRET_KEY || '', price: process.env.AI_CHAT_STRIPE_PRICE_ID || '', webhook: process.env.AI_CHAT_STRIPE_WEBHOOK_SECRET || '' })
export const billingEnabled = () => { const { secret, price, webhook } = settings(); return process.env.AI_CHAT_BILLING === 'on' && Boolean(secret && price && webhook) }

export const TRIAL_DAYS = 30

export async function createTrialCheckout(demo: Demo, origin: string, internal: boolean): Promise<string> {
  if (!billingEnabled()) throw new Error('Billing is switched off')
  const { secret, price } = settings()
  const back = `${origin}${demoPath(demo)}`
  const form = new URLSearchParams({
    mode: 'subscription', 'line_items[0][price]': price, 'line_items[0][quantity]': '1', 'subscription_data[trial_period_days]': String(TRIAL_DAYS),
    'metadata[aiChatDemoId]': demo.id, 'subscription_data[metadata][aiChatDemoId]': demo.id, success_url: `${back}?started=1`, cancel_url: back,
  })
  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form, cache: 'no-store' })
  const session = await response.json() as { id?: string; url?: string; error?: { message?: string } }
  if (!response.ok || !session.url) throw new Error(session.error?.message || 'Stripe did not open the checkout')
  await recordServerEvent(demo.id, 'chat_checkout_started', session.id || 'checkout', internal)
  return session.url
}

export function signatureFits(payload: string, header: string | null, secret: string, now = Date.now()): boolean {
  if (!header || !secret) return false
  const parts = header.split(',').map((part) => part.trim().split('='))
  const time = parts.find(([key]) => key === 't')?.[1]
  if (!time || Math.abs(now / 1000 - Number(time)) > 300 || !Number.isFinite(Number(time))) return false
  const expected = Buffer.from(createHmac('sha256', secret).update(`${time}.${payload}`).digest('hex'))
  return parts.some(([key, value]) => key === 'v1' && value?.length === expected.length && timingSafeEqual(Buffer.from(value), expected))
}

interface StripeEvent { type: string; livemode?: boolean; data: { object: Record<string, unknown> & { metadata?: Record<string, string> } } }
const table = () => supabaseServer.from('ai_chat_subscriptions')
const idOf = (value: unknown) => (typeof value === 'string' ? value : (value as { id?: string } | null)?.id)

/** Throws when the database is not reachable, so that Stripe sends the event again. */
export async function applyStripeEvent(event: StripeEvent): Promise<void> {
  const item = event.data.object
  const internal = event.livemode !== true
  const check = ({ error }: { error: { message: string } | null }) => { if (error) throw new Error(error.message) }

  if (event.type === 'checkout.session.completed') {
    const demo = item.metadata?.aiChatDemoId ? await demoById(item.metadata.aiChatDemoId) : undefined
    const subscription = idOf(item.subscription)
    if (!demo || !subscription) return
    check(await table().upsert({
      demo_id: demo.id, stripe_customer: idOf(item.customer) || null, stripe_subscription: subscription, status: 'trial', install_key: `evc_${randomBytes(16).toString('hex')}`, install_domain: demo.domain,
    }, { onConflict: 'stripe_subscription', ignoreDuplicates: true }))
    await recordServerEvent(demo.id, 'chat_trial_subscribed', subscription, internal)
    return
  }
  // Newer Stripe versions keep the subscription of an invoice one level deeper.
  const parent = item.parent as { subscription_details?: { subscription?: unknown } } | undefined
  const subscription = event.type.startsWith('customer.subscription.') ? idOf(item.id) : idOf(item.subscription) || idOf(parent?.subscription_details?.subscription)
  if (!subscription) return
  const { data, error } = await table().select('*').eq('stripe_subscription', subscription).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return
  if (event.type === 'invoice.paid' && Number(item.amount_paid) > 0) {
    check(await table().update({ status: 'active', first_paid_at: data.first_paid_at || new Date().toISOString() }).eq('id', data.id))
    await recordServerEvent(data.demo_id, 'chat_first_payment', subscription, internal)
  } else if (event.type === 'customer.subscription.deleted') {
    check(await table().update({ status: 'cancelled', cancelled_at: new Date().toISOString() }).eq('id', data.id))
    await recordServerEvent(data.demo_id, 'chat_cancelled', subscription, internal)
  }
}

/** The line a customer's website will carry. Is it there, with this customer's key? */
export const hasInstallKey = (html: string, key: string) => /^evc_[0-9a-f]{32}$/.test(key) && new RegExp(`data-elevaris-chat\\s*=\\s*["']?${key}(?![0-9a-f])`).test(html.replace(/<!--[\s\S]*?-->/g, ''))

export async function verifyInstallation(subscriptionId: string): Promise<boolean> {
  const { data, error } = await table().select('*').eq('id', subscriptionId).maybeSingle()
  if (error || !data) throw new Error(error?.message || 'Unknown subscription')
  const page = await safeFetch(`https://${data.install_domain}/`)
  if (page.status !== 200 || !hasInstallKey(page.body.toString('utf8'), data.install_key)) return false
  if (!data.installed_at) {
    const { error: failed } = await table().update({ installed_at: new Date().toISOString() }).eq('id', data.id)
    if (failed) throw new Error(failed.message)
    await recordServerEvent(data.demo_id, 'chat_installation_verified', data.id, false)
  }
  return true
}
