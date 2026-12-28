'use server'

import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { MIN_PASSWORD, passwordIsRight, setPassword } from '@/lib/ops/login'
import { consumeRateLimit } from '@/lib/ops/rate-limit'
import { INTERNAL_MARKER_COOKIE, MARKER_DAYS, OPS_COOKIE, OPS_DAYS, opsCookie, signInternalMarker, signOpsSession } from '@/lib/ops/session'

type Result = { ok: true } | { ok: false; error: string }

/** Checks the password, or saves a new one when it comes with a one-time link, and logs this browser in. */
export async function logIn(password: string, link?: string): Promise<Result> {
  if (typeof password !== 'string' || !password || password.length > 72 || (link !== undefined && typeof link !== 'string')) return { ok: false, error: 'Please check the password' }
  const ip = headers().get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  if (!(await consumeRateLimit(`ops-login:${ip}`, 10, 15 * 60_000))) return { ok: false, error: 'Too many tries. Wait 15 minutes, then try again.' }
  try {
    if (link !== undefined) {
      if (password.length < MIN_PASSWORD) return { ok: false, error: `Use at least ${MIN_PASSWORD} characters` }
      if (!(await setPassword(link, password))) return { ok: false, error: 'This link was already used or is too old. Ask for a new one.' }
    } else if (!(await passwordIsRight(password))) return { ok: false, error: 'That password isn’t right' }
  } catch (error) {
    console.error('Ops login failed:', error instanceof Error ? error.message : error)
    return { ok: false, error: 'The login can’t be reached right now. Try again in a minute.' }
  }
  const host = headers().get('host') || ''
  cookies().set(OPS_COOKIE, await signOpsSession(), opsCookie(host, OPS_DAYS))
  cookies().set(INTERNAL_MARKER_COOKIE, await signInternalMarker(), opsCookie(host, MARKER_DAYS))
  return { ok: true }
}

export async function logOut() {
  cookies().set(OPS_COOKIE, '', opsCookie(headers().get('host') || '', 0))
  redirect('/preview/login')
}
