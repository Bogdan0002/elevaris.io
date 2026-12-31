import { createHmac, timingSafeEqual } from 'crypto'
import { check, db, isUuid } from './db'

/**
 * What the email provider tells us after it took an email. Resend signs its messages the way Svix describes:
 * HMAC-SHA256 over "id.time.body" with the secret after "whsec_". https://docs.svix.com/receiving/verifying-payloads/how-manual
 */

const OUTCOMES: Record<string, 'delayed' | 'delivered' | 'bounced' | 'complained' | 'failed'> = {
  'email.delivery_delayed': 'delayed', 'email.delivered': 'delivered', 'email.bounced': 'bounced', 'email.complained': 'complained', 'email.failed': 'failed', 'email.suppressed': 'bounced',
}
/** An old message with a good signature is still refused, so a copied one is worthless after five minutes. */
const TOLERANCE_S = 300

export function signedByProvider(body: string, headers: { get(name: string): string | null }, secret: string | undefined, now = Date.now()): boolean {
  const [id, time, signatures] = ['svix-id', 'svix-timestamp', 'svix-signature'].map((name) => headers.get(name) ?? '')
  if (!secret || !id || !/^\d{9,11}$/.test(time) || Math.abs(now / 1000 - Number(time)) > TOLERANCE_S) return false
  const wanted = createHmac('sha256', Buffer.from(secret.replace(/^whsec_/, ''), 'base64')).update(`${id}.${time}.${body}`).digest()
  return signatures.split(' ').some((item) => {
    const [version, value] = item.split(',')
    const given = Buffer.from(value ?? '', 'base64')
    return version === 'v1' && given.length === wanted.length && timingSafeEqual(given, wanted)
  })
}

export async function noteMailEvent(id: string, raw: unknown): Promise<'noted' | 'repeat' | 'unknown' | 'ignored'> {
  const event = (raw ?? {}) as { type?: string; created_at?: string; data?: { email_id?: unknown; tags?: unknown } }
  const outcome = OUTCOMES[event.type ?? ''], provider = event.data?.email_id
  if (!outcome || typeof provider !== 'string' || provider.length > 120 || id.length > 120) return 'ignored'
  // Tags come as an object. Older messages had a list.
  const tags = event.data?.tags as Record<string, unknown> | { name: string; value: string }[] | undefined
  const job = Array.isArray(tags) ? tags.find((tag) => tag.name === 'job')?.value : tags?.job
  const at = Date.parse(event.created_at ?? '')
  const { data, error } = await db.rpc('fence_mail_event', { p_event: id, p_job: isUuid(job) ? job : null, p_provider: provider, p_outcome: outcome, p_at: new Date(Number.isNaN(at) ? Date.now() : at).toISOString() })
  check(error)
  return data as 'noted' | 'repeat' | 'unknown'
}
