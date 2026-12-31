/**
 * Which addresses are ours. Everything else is either a contractor's own address, checked against the list of active
 * domains, or nobody's. Used by the middleware and in the browser, so it has no imports.
 */
const OURS = ['elevaris.app', 'elevaris.io', 'localhost', '127.0.0.1', '[::1]']
/** Whole families of addresses: our own subdomains and the test addresses of our hosting. */
const FAMILIES = ['.elevaris.app', '.elevaris.io', '.vercel.app']

/** "Design.Example.com:3000" becomes "design.example.com". Null when it isn't a plain host name. */
export function hostOf(header: string | null | undefined): string | null {
  const host = (header ?? '').trim().toLowerCase().replace(/:\d{1,5}$/, '').replace(/\.$/, '')
  if (host === '[::1]') return host
  return /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/.test(host) ? host : null
}

export const isOwnHost = (host: string) => OURS.includes(host) || FAMILIES.some((end) => host.endsWith(end)) || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
