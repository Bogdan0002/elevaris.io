/** Runs in the middleware, so it only uses fetch. */

const HOST = /^(https:\/\/[a-z0-9.-]+(:\d+)?|http:\/\/localhost:\d+)$/i
const known = new Map<string, { hosts: string[]; until: number }>()

/** Websites that may show this company's designer in a frame. None when the database can't say. */
async function hostsOf(slug: string): Promise<string[]> {
  const kept = known.get(slug)
  if (kept && kept.until > Date.now()) return kept.hosts
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
  if (!url || !key || !/^[a-z0-9-]{3,80}$/.test(slug)) return []
  try {
    const response = await fetch(`${url}/rest/v1/fence_configurators?slug=eq.${slug}&status=eq.live&select=version:fence_versions!fence_configurators_published_fk(hosts:settings->office->embedHosts)`, {
      headers: { apikey: key, authorization: `Bearer ${key}` }, cache: 'no-store', signal: AbortSignal.timeout(2500),
    })
    const rows = response.ok ? await response.json() as { version: { hosts: unknown } | null }[] : []
    const hosts = rows[0]?.version?.hosts
    const clean = Array.isArray(hosts) ? hosts.filter((host): host is string => typeof host === 'string' && HOST.test(host)) : []
    if (known.size > 500) known.clear()
    known.set(slug, { hosts: clean, until: Date.now() + 30_000 })
    return clean
  } catch { return kept?.hosts ?? [] }
}

const GOOGLE = 'https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.ggpht.com https://*.googleusercontent.com'
/** Only while ad measurement is switched on for this server. Lists from Google's and Meta's own guides. */
const ADS = process.env.FENCE_ADS === 'on' ? ' https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com https://connect.facebook.net' : ''
const own = `'self' 'unsafe-inline' blob:${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`

/**
 * Headers for the pages a contractor's customers see. Scripts are limited to ours and Google Maps, which also keeps
 * the Elevaris chat of the main website off them. Null for every other page.
 */
export async function fenceHeaders(pathname: string): Promise<Record<string, string> | null> {
  if (pathname.startsWith('/fence/shared/')) return {
    'Content-Security-Policy': `script-src ${own}; connect-src 'self'${process.env.NODE_ENV === 'development' ? ' ws:' : ''}; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
    'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Cache-Control': 'private, no-store',
  }
  const embed = /^\/embed\/fence\/([^/]+)\/?$/.exec(pathname)
  if (embed) return { 'Content-Security-Policy': `script-src ${own} 'wasm-unsafe-eval' ${GOOGLE}; object-src 'none'; frame-ancestors ${["'self'", ...(await hostsOf(embed[1]))].join(' ')}`, 'X-Robots-Tag': 'noindex' }
  if (/^\/(f\/[^/]+(\/plan)?|design\/[^/]+(\/[^/]+)?)\/?$/.test(pathname)) return { 'Content-Security-Policy': `script-src ${own} 'wasm-unsafe-eval' ${GOOGLE}${ADS}; object-src 'none'; frame-ancestors 'self'` }
  return null
}