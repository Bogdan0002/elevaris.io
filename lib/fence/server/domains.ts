import { createHash, randomBytes } from 'crypto'
import { Resolver } from 'dns/promises'
import { hostOf, isOwnHost } from '../hosts'
import { check, db, isUuid } from './db'

/**
 * A company's own address for its landing page, like design.example.com. An address is only served after three things were
 * seen: a word in its DNS that only its owner could put there, a pointer to our hosting, and an answer from us over https.
 * Adding the address to the hosting project stays a step by hand, see docs/fence-domains.md.
 */

export type DomainStatus = 'pending' | 'verified' | 'tls-ready' | 'active' | 'failed' | 'disabled'
export interface Domain { id: string; host: string; status: DomainStatus; token: string; target: string | null; last_error: string | null; checked_at: string | null; verified_at: string | null; tls_at: string | null; activated_at: string | null }
const COLUMNS = 'id, host, status, token, target, last_error, checked_at, verified_at, tls_at, activated_at'

export const PROOF_NAME = '_elevaris-fence'
export const proofOf = (token: string) => `fence-verify=${token}`
/** What our own server says at this address. A fingerprint, so the answer gives nothing away. */
export const fingerprint = (token: string) => createHash('sha256').update(`fence-domain:${token}`).digest('hex')
export const PROBE_PATH = '/.well-known/fence-domain'

export const DOMAIN_ERRORS: Record<string, string> = {
  'no-target': 'Copy the CNAME value from the hosting panel first.', 'proof-missing': 'The TXT record is not there yet. DNS can take a few hours.', 'proof-wrong': 'There is a TXT record, but with another value.',
  'not-pointing': 'The CNAME record is missing or points somewhere else.', 'dns-down': 'The DNS servers did not answer. Please try again.',
  'no-tls': 'https does not work at this address yet. Is it added to the hosting project?', 'not-ours': 'Something else answers at this address.',
}

export interface Outside {
  txt: (name: string) => Promise<string[][]>
  cname: (name: string) => Promise<string[]>
  /** Asks the address itself over https, without following it anywhere. */
  probe: (host: string) => Promise<string | null>
}
const resolver = () => new Resolver({ timeout: 4000, tries: 2 })
const real: Outside = {
  txt: (name) => resolver().resolveTxt(name), cname: (name) => resolver().resolveCname(name),
  probe: async (host) => {
    const answer = await fetch(`https://${host}${PROBE_PATH}`, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(6000) })
    return answer.ok ? (await answer.text()).slice(0, 200).trim() : ''
  },
}

/** Only a name below a company's domain. The bare domain and www carry their website, and mail names carry their email. */
export function domainProblem(raw: string): { host: string } | { problem: string } {
  const host = hostOf(raw.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, ''))
  if (!host || !host.includes('.') || /^\d+(\.\d+)*$/.test(host) || !/\.[a-z][a-z0-9-]*[a-z0-9]$/.test(host)) return { problem: 'Enter an address like design.example.com' }
  if (isOwnHost(host) || /\.(local|localhost|internal|test|invalid|example|onion)$/.test(host)) return { problem: 'This address can not be used' }
  const [first, ...rest] = host.split('.')
  // "example.co.uk" has three parts too. Two short ones at the end are one ending.
  const base = rest.length > 1 && rest[rest.length - 1].length === 2 && /^(co|com|net|org|gov|edu|ac)$/.test(rest[rest.length - 2]) ? 3 : 2
  if (host.split('.').length <= base) return { problem: 'Use a new name in front, like design.example.com. The main address stays with their website.' }
  if (/^(www\d*|mail|webmail|smtp|imap|pop3?|mx\d*|ftp|ns\d*|autodiscover|autoconfig|cpanel|admin|remote|vpn)$/.test(first)) return { problem: 'This name usually belongs to their website or email. Use a new one, like design.' }
  return { host }
}

export async function domainsOf(companyId: string): Promise<Domain[]> {
  const { data, error } = await db.from('fence_domains').select(COLUMNS).eq('configurator_id', companyId).order('created_at')
  check(error)
  return (data ?? []) as Domain[]
}

async function change(companyId: string, id: string, patch: object, from?: DomainStatus[]): Promise<Domain> {
  if (!isUuid(id)) throw new Error('This address does not exist')
  let query = db.from('fence_domains').update(patch).eq('configurator_id', companyId).eq('id', id)
  if (from) query = query.in('status', from)
  const { data, error } = await query.select(COLUMNS)
  check(error)
  if (!data?.length) throw new Error(from ? 'This is not possible in its current state. Reload the page.' : 'This address does not exist')
  return data[0] as Domain
}

export async function addDomain(companyId: string, raw: string): Promise<Domain> {
  const read = domainProblem(raw)
  if ('problem' in read) throw new Error(read.problem)
  const { data, error } = await db.from('fence_domains').insert({ configurator_id: companyId, host: read.host, token: randomBytes(18).toString('base64url') }).select(COLUMNS).single()
  // Says nothing about who has it.
  if (error?.code === '23505') throw new Error('This address is already set up. Remove it there first.')
  check(error)
  return data as Domain
}

/** The value comes from the hosting panel. Every project has its own, so it is asked for and never filled in. */
export async function setTarget(companyId: string, id: string, raw: string): Promise<Domain> {
  const target = hostOf(raw.replace(/\.$/, ''))
  if (!target?.includes('.')) throw new Error('Enter the CNAME value exactly as the hosting panel shows it')
  return change(companyId, id, { target, status: 'pending', verified_at: null, tls_at: null, activated_at: null, last_error: null })
}

const missing = (error: unknown) => ['ENOTFOUND', 'ENODATA'].includes((error as { code?: string })?.code ?? '')

/** Looks at the real world and writes down exactly how far it got. Never skips a step and never switches anything on. */
export async function checkDomain(companyId: string, id: string, outside: Outside = real): Promise<Domain> {
  const domain = (await domainsOf(companyId)).find((item) => item.id === id)
  if (!domain) throw new Error('This address does not exist')
  if (domain.status === 'disabled') throw new Error('This address is switched off. Switch it on first.')
  const now = new Date().toISOString()
  const failed = (last_error: string) => change(companyId, id, { status: 'failed', last_error, checked_at: now, ...(['no-tls', 'not-ours'].includes(last_error) ? {} : { verified_at: null }), tls_at: null })
  if (!domain.target) return change(companyId, id, { last_error: 'no-target', checked_at: now })
  try {
    const found = (await outside.txt(`${PROOF_NAME}.${domain.host}`)).map((parts) => parts.join(''))
    if (!found.includes(proofOf(domain.token))) return failed('proof-wrong')
  } catch (error) { return failed(missing(error) ? 'proof-missing' : 'dns-down') }
  try {
    const found = (await outside.cname(domain.host)).map((name) => name.toLowerCase().replace(/\.$/, ''))
    if (!found.includes(domain.target)) return failed('not-pointing')
  } catch (error) { return failed(missing(error) ? 'not-pointing' : 'dns-down') }
  const verified_at = domain.verified_at ?? now
  const answer = await outside.probe(domain.host).catch(() => null)
  // The pointer is right, so the address counts as checked even while the certificate is still on its way.
  if (answer === null) return domain.status === 'active' ? failed('no-tls') : change(companyId, id, { status: 'verified', verified_at, tls_at: null, last_error: 'no-tls', checked_at: now })
  if (answer !== fingerprint(domain.token)) return failed('not-ours')
  return change(companyId, id, { status: domain.status === 'active' ? 'active' : 'tls-ready', verified_at, tls_at: domain.tls_at ?? now, last_error: null, checked_at: now })
}

export const activateDomain = (companyId: string, id: string) => change(companyId, id, { status: 'active', activated_at: new Date().toISOString() }, ['tls-ready'])
/** Off at once for new visits, within half a minute for the rest. The hosted page keeps working. */
export const disableDomain = (companyId: string, id: string) => change(companyId, id, { status: 'disabled', activated_at: null, tls_at: null, verified_at: null })
/** Back to the start: the owner may have changed in the meantime. */
export const reopenDomain = (companyId: string, id: string) => change(companyId, id, { status: 'pending', last_error: null }, ['disabled'])
export async function removeDomain(companyId: string, id: string): Promise<void> {
  if (!isUuid(id)) throw new Error('This address does not exist')
  const { error } = await db.from('fence_domains').delete().eq('configurator_id', companyId).eq('id', id)
  check(error)
}

/** For canonical links. Without a database or an active address the hosted one is used. */
export async function activeHost(companyId: string | undefined): Promise<string | null> {
  if (!companyId) return null
  const { data } = await db.from('fence_domains').select('host').eq('configurator_id', companyId).eq('status', 'active').order('activated_at').limit(1).abortSignal(AbortSignal.timeout(2500))
  return data?.[0]?.host ?? null
}
