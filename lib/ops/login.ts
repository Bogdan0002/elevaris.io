import { createHash, timingSafeEqual } from 'crypto'

/**
 * One password for the ops pages, kept by Supabase Auth (hashed, never by us). The account has a fixed id that only the
 * service key can create, so anyone else signing up to the Supabase project still can't get in here.
 * scripts/ops-login-link.mjs makes the account and the one-time link for choosing the password.
 */
const ACCOUNT = '5e1e0a15-0b5e-4c0a-9a11-e1e7a2150001'
const EMAIL = 'ops@login.elevaris.app'
export const MIN_PASSWORD = 12

async function auth(path: string, method: string, body?: unknown) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  return fetch(`${process.env.SUPABASE_URL}/auth/v1${path}`, {
    method, cache: 'no-store', signal: AbortSignal.timeout(10_000),
    headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
}

export async function passwordIsRight(password: string): Promise<boolean> {
  const response = await auth('/token?grant_type=password', 'POST', { email: EMAIL, password })
  if (response.status === 400) return false
  if (!response.ok) throw new Error(`Supabase login answered ${response.status}`)
  return (await response.json()).user?.id === ACCOUNT
}

/** Uses up a one-time link. False when the link is wrong, too old or already used. */
export async function setPassword(link: string, password: string): Promise<boolean> {
  const found = await auth(`/admin/users/${ACCOUNT}`, 'GET')
  if (!found.ok) throw new Error(`Supabase login answered ${found.status}`)
  const { setup_hash: hash, setup_until: until } = (await found.json()).app_metadata || {}
  const given = createHash('sha256').update(link).digest('hex')
  if (typeof hash !== 'string' || hash.length !== given.length || !timingSafeEqual(Buffer.from(hash), Buffer.from(given)) || !(Number(until) > Date.now())) return false
  const saved = await auth(`/admin/users/${ACCOUNT}`, 'PUT', { password, app_metadata: { setup_hash: null, setup_until: null } })
  if (!saved.ok) throw new Error(`Supabase login answered ${saved.status}`)
  return true
}
