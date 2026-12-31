import { createHmac, randomInt, timingSafeEqual } from 'crypto'
import { mailAddress } from '../mail'
import { check, db } from './db'
import { labOpen } from './lab'
import { channelOn, emailReady } from './readiness'
import type { Company } from './store'

/**
 * Who at a company gets the requests. A typo in an address would send a homeowner's details to a stranger, so nothing
 * goes to an address before someone there has read a code from an email back to us.
 */

export interface Recipient { email: string; code_sent_at: string | null; verified_at: string | null }
const HOURS = 48, TRIES = 5
const secret = () => process.env.OPS_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const hashOf = (companyId: string, email: string, code: string) => createHmac('sha256', secret()).update(`fence-recipient:${companyId}:${email}:${code}`).digest('hex')
const clean = (email: string) => { const found = mailAddress(email)?.toLowerCase(); if (!found) throw new Error('This is not a complete email address'); return found }

export async function recipientsOf(companyId: string): Promise<Recipient[]> {
  const { data, error } = await db.from('fence_recipients').select('email, code_sent_at, verified_at').eq('configurator_id', companyId)
  check(error)
  return (data ?? []) as Recipient[]
}

/** Out of the addresses in the settings, those that were checked. The settings alone are never enough. */
export async function verifiedEmails(companyId: string, emails: readonly string[]): Promise<string[]> {
  if (!emails.length) return []
  const checked = new Set((await recipientsOf(companyId)).filter((item) => item.verified_at).map((item) => item.email))
  return Array.from(new Set(emails.map((email) => email.trim().toLowerCase()))).filter((email) => checked.has(email))
}

const mailWith = (company: string, code: string) => ({
  subject: `${code} is your code for fence requests`,
  text: `Hello,\n\nElevaris is setting up the fence designer for ${company}. New requests from homeowners will arrive at this address.\n\nPlease read this code to the person who is setting it up for you: ${code}\n\nIf nobody told you about this, you don’t have to do anything. Without the code nothing is sent here.`,
})

/**
 * Sends the code. On a developer's machine without an email service it comes back instead, so the whole way can be
 * tried. In production there is no such way around.
 */
export async function sendCode(company: Pick<Company, 'id' | 'name'>, given: string, send: typeof fetch = fetch): Promise<{ sent: true } | { sent: false; preview: { subject: string; text: string } }> {
  const email = clean(given), real = channelOn('email') && emailReady()
  if (!real && !labOpen()) throw new Error('Set up the email service and switch sending on first. Then the code can be sent.')
  const before = (await recipientsOf(company.id)).find((item) => item.email === email)
  if (before?.code_sent_at && Date.now() - Date.parse(before.code_sent_at) < 60_000) throw new Error('A code was sent less than a minute ago. Please wait a moment.')
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const { error } = await db.from('fence_recipients').upsert({ configurator_id: company.id, email, code_hash: hashOf(company.id, email, code), code_sent_at: new Date().toISOString(), tries: 0 }, { onConflict: 'configurator_id,email' })
  check(error)
  const mail = mailWith(company.name, code)
  if (!real) return { sent: false, preview: mail }
  const answer = await send(process.env.FENCE_EMAIL_URL ?? 'https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.FENCE_EMAIL_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.FENCE_EMAIL_FROM, to: [email], ...mail }), signal: AbortSignal.timeout(10_000), cache: 'no-store', redirect: 'error',
  }).catch(() => null)
  if (!answer?.ok) throw new Error('The email service did not take the code. Check the key and the sender.')
  return { sent: true }
}

export async function confirmCode(companyId: string, given: string, code: string): Promise<void> {
  const email = clean(given)
  const { data, error } = await db.from('fence_recipients').select('id, code_hash, code_sent_at, tries').eq('configurator_id', companyId).eq('email', email).maybeSingle()
  check(error)
  if (!data?.code_hash || Date.now() - Date.parse(data.code_sent_at) > HOURS * 3_600_000) throw new Error('There is no code for this address, or it is too old. Send a new one.')
  // Counting comes first and only once per number, so many guesses at the same time don't get more than their share.
  const { data: counted, error: lost } = await db.from('fence_recipients').update({ tries: data.tries + 1 }).eq('id', data.id).eq('tries', data.tries).lt('tries', TRIES).select('id')
  check(lost)
  if (!counted?.length) throw new Error('Too many tries. Send a new code.')
  const [one, two] = [Buffer.from(data.code_hash), Buffer.from(hashOf(companyId, email, code.replace(/\D/g, '')))]
  if (one.length !== two.length || !timingSafeEqual(one, two)) throw new Error('This code is not right.')
  const { error: failed } = await db.from('fence_recipients').update({ verified_at: new Date().toISOString(), code_hash: null }).eq('id', data.id)
  check(failed)
}

export async function forgetRecipient(companyId: string, email: string): Promise<void> {
  const { error } = await db.from('fence_recipients').delete().eq('configurator_id', companyId).eq('email', email.trim().toLowerCase())
  check(error)
}
