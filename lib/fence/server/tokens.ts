import { createHash, createHmac, randomBytes } from 'crypto'
import { check, db, isUuid } from './db'

/** A private link to one project. We only keep the hash, so a copy of the database opens nothing. */
const hashOf = (token: string) => createHash('sha256').update(token).digest('hex')
export const LINK_DAYS = [7, 30, 90] as const
/** The links in the email to the company. */
export const JOB_LINK_DAYS = 30

export interface PrivateLink { id: string; audience: 'staff' | 'customer'; expires_at: string; revoked_at: string | null; created_at: string }

async function store(companyId: string, leadId: string, audience: PrivateLink['audience'], days: number, token: string): Promise<string> {
  const { error } = await db.from('fence_tokens').upsert({
    configurator_id: companyId, lead_id: leadId, audience, token_hash: hashOf(token), expires_at: new Date(Date.now() + days * 86_400_000).toISOString(),
  }, { onConflict: 'token_hash', ignoreDuplicates: true })
  check(error)
  return token
}

export const createLink = (companyId: string, leadId: string, audience: PrivateLink['audience'], days: number) => store(companyId, leadId, audience, days, randomBytes(32).toString('base64url'))

/** The link inside a notification. Worked out from the job, so sending the same job again carries the same link. */
export function linkForJob(companyId: string, leadId: string, jobId: string): Promise<string> {
  const secret = process.env.OPS_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  return store(companyId, leadId, 'staff', JOB_LINK_DAYS, createHmac('sha256', secret).update(`fence-project:${jobId}`).digest('base64url'))
}

export async function openLink(token: string): Promise<{ companyId: string; leadId: string; audience: PrivateLink['audience'] } | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null
  const { data, error } = await db.from('fence_tokens').select('configurator_id, lead_id, audience, lead:fence_leads!inner(company:fence_configurators!fence_leads_configurator_id_fkey!inner(status))')
    .eq('token_hash', hashOf(token)).is('revoked_at', null).gt('expires_at', new Date().toISOString()).neq('lead.company.status', 'disabled').maybeSingle()
  if (error || !data) return null
  return { companyId: data.configurator_id, leadId: data.lead_id, audience: data.audience }
}

export async function linksOf(companyId: string, leadId: string): Promise<PrivateLink[]> {
  const { data, error } = await db.from('fence_tokens').select('id, audience, expires_at, revoked_at, created_at').eq('configurator_id', companyId).eq('lead_id', leadId).order('created_at', { ascending: false }).limit(20)
  check(error)
  return (data ?? []) as PrivateLink[]
}

export async function revokeLink(companyId: string, id: string): Promise<void> {
  if (!isUuid(id)) throw new Error('This link does not exist')
  const { data, error } = await db.from('fence_tokens').update({ revoked_at: new Date().toISOString() }).eq('configurator_id', companyId).eq('id', id).is('revoked_at', null).select('id')
  check(error)
  if (!data?.length) throw new Error('This link does not exist or is already switched off')
}
