const BLOCKED = /^(javascript|data|vbscript|file):/i

export function safeHttpUrl(value: unknown): string | null {
  const raw = String(value || '').trim()
  if (!raw || BLOCKED.test(raw)) return null
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname || url.hostname === 'localhost') return null
    return url.toString()
  } catch {
    return null
  }
}

export function websiteDomain(value: unknown): string | null {
  const href = safeHttpUrl(value)
  if (!href) return null
  try {
    return new URL(href).hostname.replace(/^www\./i, '').toLowerCase()
  } catch {
    return null
  }
}

export function mapsSearchUrl(name: string, city?: string | null, state?: string | null): string {
  const query = [name, city, state].filter(Boolean).join(' ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

export function googleSearchUrl(name: string, city?: string | null): string {
  return `https://www.google.com/search?q=${encodeURIComponent([name, city].filter(Boolean).join(' '))}`
}

export function similarwebUrl(domain: string): string {
  return `https://www.similarweb.com/website/${encodeURIComponent(domain)}/`
}

export function extractMapsUrl(value: unknown): string | null {
  const raw = String(value || '').trim()
  if (!raw) return null
  if (/google\.[^/]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/i.test(raw)) return safeHttpUrl(raw)
  return null
}
