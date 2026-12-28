const encoder = new TextEncoder()

export const INTERNAL_MARKER_COOKIE = 'elevaris_internal'

export const OPS_COOKIE = 'elevaris_session'
export const OPS_DAYS = 60
export const MARKER_DAYS = 180

/** Signs our cookies. Only the server knows it; the old ops key was readable in the public page code. */
const opsSecret = () => process.env.OPS_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || ''

/** A copy of the project without any settings, on someone's own computer. */
export const opsUnlocked = () => process.env.NODE_ENV !== 'production' && !opsSecret()

/** Cookies for our own team work on every elevaris.app address. */
export const opsCookie = (host: string, days: number) => ({
  httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * days,
  domain: /(^|\.)elevaris\.app$/.test(host.split(':')[0]) ? '.elevaris.app' : undefined,
})

async function hmac(payload: string, secret = opsSecret()): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload))
  return Buffer.from(signature).toString('base64url')
}

async function signToken(scope: string, ttlMs: number): Promise<string> {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + ttlMs })).toString('base64url')
  return `${payload}.${await hmac(scope + payload)}`
}

async function verifyToken(scope: string, token?: string | null, secret = opsSecret()): Promise<boolean> {
  if (!token || !secret) return false
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return false
  const expected = await hmac(scope + payload, secret)
  if (expected.length !== signature.length) return false
  let mismatch = 0
  for (let i = 0; i < expected.length; i += 1) mismatch |= expected.charCodeAt(i) ^ signature.charCodeAt(i)
  if (mismatch !== 0) return false
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { exp?: number }
    return typeof data.exp === 'number' && data.exp > Date.now()
  } catch {
    return false
  }
}

export function signOpsSession(): Promise<string> {
  return signToken('session:', 1000 * 60 * 60 * 24 * OPS_DAYS)
}

export function verifyOpsSession(token?: string | null): Promise<boolean> {
  return verifyToken('session:', token)
}

// Marks an operator's browser as internal on every elevaris.app path so QA visits and checkout
// tests are excluded from funnel analytics. It never grants ops access (separate signing scope).
export function signInternalMarker(): Promise<string> {
  return signToken('internal:', 1000 * 60 * 60 * 24 * MARKER_DAYS)
}

export async function verifyInternalMarker(token?: string | null): Promise<boolean> {
  // Phones and browsers marked before the login existed stay out of the numbers. This opens nothing.
  return await verifyToken('internal:', token) || await verifyToken('internal:', token, process.env.OPS_ACCESS_KEY || process.env.NEXT_PUBLIC_OPS_KEY || '')
}
