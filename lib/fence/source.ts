/**
 * Where a visit came from, in a few approved words. The browser runs this before anything is sent and the server runs it
 * again. Search terms, click ids, whole addresses and anything that looks like a person never get through.
 */

export const SOURCES = ['google', 'bing', 'meta', 'nextdoor', 'yelp', 'email', 'text-message', 'print', 'main-site', 'search', 'social', 'direct', 'other'] as const
export type Source = (typeof SOURCES)[number]

export interface CameFrom {
  source: Source
  /** The page's own campaign, like "vinyl-privacy". Taken from its address, never from a parameter. */
  page?: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  utm_content?: string
}
/** `utm_term` is left out on purpose: it holds what people typed into a search. */
const TAGS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const

/** One short word. A phone number, an email address or a click id is refused as a whole and not trimmed into shape. */
export function cleanTag(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || raw.length > 60 || raw.includes('@')) return undefined
  const word = raw.trim().toLowerCase().replace(/\s+/g, '-')
  if (!/^[a-z0-9](?:[a-z0-9_.-]*[a-z0-9])?$/.test(word)) return undefined
  if (/\d{7,}/.test(word) || word.replace(/[-_.]/g, '').replace(/[^0-9]/g, '').length > 8) return undefined
  // A long run of letters and digits without a break is an id.
  return word.split(/[-_.]/).some((part) => part.length > 20 && /\d/.test(part)) ? undefined : word
}

const BY_TAG: [RegExp, Source][] = [
  [/^(google|adwords|googleads|gads)/, 'google'], [/^(bing|microsoft)/, 'bing'], [/^(facebook|fb|instagram|ig|meta)/, 'meta'], [/^nextdoor/, 'nextdoor'], [/^yelp/, 'yelp'],
  [/^(email|newsletter|mail)/, 'email'], [/^(sms|text)/, 'text-message'], [/^(qr|print|flyer|yard-?sign|truck|mailer)/, 'print'], [/^(site|website|main-?site)/, 'main-site'],
]
const BY_HOST: [RegExp, Source][] = [
  [/(^|\.)(google|bing|duckduckgo|yahoo|ecosia)\./, 'search'], [/(^|\.)(facebook|instagram|pinterest|tiktok|youtube|x|t)\.(com|co)$/, 'social'], [/(^|\.)nextdoor\./, 'nextdoor'], [/(^|\.)yelp\./, 'yelp'],
]
const hostOf = (url: string | undefined) => { try { return new URL(url ?? '', 'https://none.invalid').hostname.replace(/^www\./, '') } catch { return '' } }

export function cameFrom(input: { query: string; referrer: string; here: string; mainSite?: string; page?: string }): CameFrom {
  const query = new URLSearchParams(input.query)
  const tags = Object.fromEntries(TAGS.flatMap((name) => { const word = cleanTag(query.get(name)); return word ? [[name, word]] : [] })) as Partial<CameFrom>
  const referrer = hostOf(input.referrer), main = hostOf(input.mainSite)
  const source: Source = tags.utm_source ? BY_TAG.find(([word]) => word.test(tags.utm_source!))?.[1] ?? 'other'
    // Whether a click id is there says which ad it was. The id itself is not read.
    : query.has('gclid') || query.has('gbraid') || query.has('wbraid') ? 'google' : query.has('msclkid') ? 'bing' : query.has('fbclid') ? 'meta'
      : !input.referrer ? 'direct'
        : (main && main !== 'none.invalid' && referrer === main) || referrer === hostOf(input.here) ? 'main-site' : BY_HOST.find(([host]) => host.test(referrer))?.[1] ?? 'other'
  return { source, ...(input.page ? { page: input.page } : {}), ...tags }
}

/** What is left of something the browser sent. Null when there is no known source in it. */
export function readCameFrom(raw: unknown, pages?: readonly string[]): CameFrom | null {
  const given = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const source = SOURCES.find((word) => word === given.source)
  if (!source) return null
  const page = typeof given.page === 'string' && /^[a-z0-9-]{1,40}$/.test(given.page) && (!pages || pages.includes(given.page)) ? given.page : undefined
  return { source, ...(page ? { page } : {}), ...Object.fromEntries(TAGS.flatMap((name) => { const word = cleanTag(given[name]); return word ? [[name, word]] : [] })) }
}

export const SOURCE_LABELS: Record<Source, string> = {
  google: 'Google Ads or tagged Google link', bing: 'Microsoft Ads', meta: 'Facebook or Instagram', nextdoor: 'Nextdoor', yelp: 'Yelp', email: 'Email', 'text-message': 'Text message', print: 'QR code or print',
  'main-site': 'Their own website', search: 'Search without a tag', social: 'Social without a tag', direct: 'Typed in or unknown', other: 'Somewhere else',
}
