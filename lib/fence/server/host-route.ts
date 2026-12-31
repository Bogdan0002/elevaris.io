import { hostOf, isOwnHost } from '../hosts'

/**
 * Runs in the middleware for every address that isn't ours, so it only uses fetch and Web Crypto. Whatever is not on the
 * list of active addresses gets nothing: no Elevaris page, no other company and no hint that there is one.
 */

interface Row { status: string; token: string; company: { slug: string; status: string } | null }
const known = new Map<string, { row: Row | null; until: number }>()

async function rowOf(host: string): Promise<Row | null> {
  const kept = known.get(host)
  if (kept && kept.until > Date.now()) return kept.row
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
  if (!url || !key) return null
  try {
    const response = await fetch(`${url}/rest/v1/fence_domains?host=eq.${encodeURIComponent(host)}&select=status,token,company:fence_configurators(slug,status)`, {
      headers: { apikey: key, authorization: `Bearer ${key}` }, cache: 'no-store', signal: AbortSignal.timeout(2500),
    })
    if (!response.ok) return null
    const row = ((await response.json()) as Row[])[0] ?? null
    if (known.size > 500) known.clear()
    known.set(host, { row, until: Date.now() + 30_000 })
    return row
  } catch { return null }
}

/** The only parts of the API that the page needs. Everything for Ops stays on our own addresses. */
const API = /^\/api\/fence\/(submit|event|share|address|lot|surroundings)\/?$/

export type HostRoute =
  /** One of our own addresses. Carry on as always. */
  | { type: 'own' }
  | { type: 'none' }
  | { type: 'text'; text: string }
  | { type: 'pass' }
  | { type: 'page'; pathname: string }

export async function hostRoute(header: string | null, pathname: string): Promise<HostRoute> {
  const host = hostOf(header)
  if (!host) return { type: 'none' }
  if (isOwnHost(host)) return { type: 'own' }
  const row = await rowOf(host)
  if (!row) return { type: 'none' }
  // Answers before the address is switched on, because this is how we see that https works.
  if (pathname === '/.well-known/fence-domain' && row.status !== 'disabled') {
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`fence-domain:${row.token}`)))
    return { type: 'text', text: Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('') }
  }
  if (row.status !== 'active' || row.company?.status !== 'live') return { type: 'none' }
  if (pathname.startsWith('/api/')) return API.test(pathname) ? { type: 'pass' } : { type: 'none' }
  const page = /^\/([a-z0-9-]{1,40})?\/?$/.exec(pathname)
  return page ? { type: 'page', pathname: `/design/${row.company.slug}${page[1] ? `/${page[1]}` : ''}` } : { type: 'none' }
}
