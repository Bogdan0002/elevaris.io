import { createHash } from 'crypto'
import { absolute, colorsIn, parsePage, type PageLink, type ParsedPage } from './html'
import { industryOf } from './industries'
import { CRAWLER_NAME, parsePublicUrl, safeFetch, UnsafeUrlError } from './safe-fetch'

/** Hard limits for one website. */
const MAX_PAGES = 12
const MAX_PAGE_CHARS = 16_000
const MAX_TOTAL_CHARS = 80_000
const TOTAL_MS = 28_000
const AT_ONCE = 4

export interface SitePage { url: string; title: string; text: string }
export interface SiteBrand { color: string; colors: string[]; logo?: string }
export interface SiteContacts { phones: string[]; emails: string[]; booking: string[] }
export interface Site { domain: string; url: string; pages: SitePage[]; brand: SiteBrand; contacts: SiteContacts; hash: string }

export const domainOf = (url: string | URL) => new URL(url).hostname.toLowerCase().replace(/^www\./, '')

const BOOKING_HOSTS = /(^|\.)(square\.site|squareup\.com|setmore\.com|booksy\.com|calendly\.com|acuityscheduling\.com|as\.me|urable\.com|housecallpro\.com|getjobber\.com|clienthub\.app|vagaro\.com|fresha\.com|orbisx\.com|mobiletechrx\.com|glossgenius\.com|leadconnectorhq\.com|bookedby\.ai|simplybook\.me)$/i
const SKIP = /\.(pdf|jpe?g|png|gif|webp|svg|mp4|zip|docx?|xml|json|ics)$|\/(blog|blogs|news|post|posts|category|tag|author|feed|cart|checkout|account|login|signin|register|wp-[a-z]+|cdn-cgi|search|careers|jobs|privacy[\w-]*|cookie[\w-]*|accessibility[\w-]*|sitemap|sms-[\w-]+|gallery|portfolio|reviews?|testimonials?|collections\/all)(\/|$)/i

/** How useful a page is likely to be. Zero means: leave it. */
export function pageScore(link: PageLink, industryPages: RegExp): number {
  const path = decodeURIComponentSafe(new URL(link.url).pathname).toLowerCase()
  if (SKIP.test(path)) return 0
  const words = `${path} ${link.text}`
  const depth = path.split('/').filter(Boolean).length
  const base = /pric|package|rates|cost|menu/i.test(words) ? 100
    : /\bservices?\b/i.test(words) ? 90
      : /faq|question/i.test(words) ? 85
        : /polic|terms|deposit|cancel/i.test(words) ? 72
          : /book|schedul|appointment|quote/i.test(words) ? 70
            : /contact|location|hours/i.test(words) ? 68
              : industryPages.test(path) ? 60
                : /about|area/i.test(words) ? 45 : 0
  // Shops with a page for every town repeat themselves. Short addresses are the originals.
  return base ? Math.max(1, base - Math.max(0, depth - 1) * 12 - (path.length > 45 ? 15 : 0)) : 0
}

/** "/service-areas/tampa": the same text again for every town. One is enough. */
const isTownPage = (url: string) => /\/(service-)?(areas?|locations?|cities)\/[^/]+/i.test(new URL(url).pathname)

function decodeURIComponentSafe(value: string): string {
  try { return decodeURIComponent(value) } catch { return value }
}

const cleanUrl = (value: string) => { const url = new URL(value); url.hash = ''; url.search = ''; if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/, ''); return url.href }

/** The robots.txt rules that apply to us. A missing or odd file allows everything, as usual. */
export function robotsAllow(robots: string): (path: string) => boolean {
  const groups: Array<{ agents: string[]; rules: Array<[boolean, string]> }> = []
  let open = false
  for (const raw of robots.slice(0, 100_000).split(/\r?\n/)) {
    const match = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(raw)
    if (!match) continue
    const key = match[1].toLowerCase(), value = match[2].trim()
    if (key === 'user-agent') {
      if (!open) groups.push({ agents: [], rules: [] })
      groups[groups.length - 1].agents.push(value.toLowerCase())
      open = true
    } else if (groups.length) { open = false; if (value) groups[groups.length - 1].rules.push([key === 'allow', value]) }
  }
  const own = groups.filter((group) => group.agents.includes(CRAWLER_NAME.toLowerCase()))
  const rules = (own.length ? own : groups.filter((group) => group.agents.includes('*'))).flatMap((group) => group.rules).slice(0, 300)
  const fits = (path: string, rule: string) => {
    const exact = rule.endsWith('$'), parts = (exact ? rule.slice(0, -1) : rule).split('*')
    if (!path.startsWith(parts[0])) return false
    let at = parts[0].length
    for (const part of parts.slice(1)) { const next = path.indexOf(part, at); if (next < 0) return false; at = next + part.length }
    return !exact || at === path.length || parts[parts.length - 1] === ''
  }
  return (path) => {
    const best = rules.filter(([, rule]) => fits(path, rule)).sort((a, b) => b[1].length - a[1].length || Number(b[0]) - Number(a[0]))[0]
    return best ? best[0] : true
  }
}

async function many<T, R>(items: T[], run: (item: T) => Promise<R>): Promise<Array<R | undefined>> {
  const results: Array<R | undefined> = []
  let next = 0
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, items.length) }, async () => {
    while (next < items.length) { const index = next++; results[index] = await run(items[index]).catch(() => undefined) }
  }))
  return results
}

/** Every line once: menus and footers repeat on each page and only cost money. */
function joinPages(list: Array<{ url: string; page: ParsedPage }>): SitePage[] {
  const seen = new Set<string>()
  const texts = new Set<string>()
  let left = MAX_TOTAL_CHARS
  return list.flatMap(({ url, page }) => {
    const whole = createHash('sha1').update(page.lines.join('\n')).digest('hex')
    if (texts.has(whole)) return []
    texts.add(whole)
    const lines = page.lines.filter((line) => {
      const key = line.toLowerCase()
      // Short lines like "Sedan" or "$160" mean something different under every heading.
      if (line.length > 24 && seen.has(key)) return false
      seen.add(key)
      return true
    })
    const text = lines.join('\n').slice(0, Math.min(MAX_PAGE_CHARS, left))
    left -= text.length
    return text.length > 40 ? [{ url, title: page.title, text }] : []
  })
}

export const hashOf = (pages: SitePage[]) => createHash('sha256').update(pages.map((page) => page.text).join('\n')).digest('hex')

function pictureType(bytes: Buffer, type: string): string | undefined {
  if (bytes.subarray(0, 4).toString('hex') === '89504e47') return 'image/png'
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'image/jpeg'
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return 'image/webp'
  if (bytes.subarray(0, 4).toString() === 'GIF8') return 'image/gif'
  // Shown only as a picture (<img>), where a browser runs nothing that may be inside.
  if (/svg/.test(type) && /<svg[\s>]/i.test(bytes.subarray(0, 2000).toString())) return 'image/svg+xml'
}

export type SaveLogo = (bytes: Buffer, type: string) => Promise<string | undefined>
/** Small logos travel inside the page. Bigger ones go to storage, or stay inside when storage is not there. */
const INLINE_LOGO = 12_000
const LARGEST_INLINE = 180_000

async function findLogo(candidates: string[], signal: AbortSignal, save?: SaveLogo): Promise<string | undefined> {
  for (const url of candidates.slice(0, 4)) {
    try {
      const file = await safeFetch(url, { accept: 'image/*', maxBytes: 2_500_000, timeoutMs: 6_000, signal })
      const type = file.status === 200 ? pictureType(file.body, file.type) : undefined
      if (!type || file.body.length < 200 || file.body.length >= 2_500_000) continue
      if (file.body.length <= INLINE_LOGO) return `data:${type};base64,${file.body.toString('base64')}`
      const saved = type === 'image/svg+xml' ? undefined : await save?.(file.body, type)
      if (saved) return saved
      if (file.body.length <= LARGEST_INLINE) return `data:${type};base64,${file.body.toString('base64')}`
    } catch { /* the next one may work */ }
  }
}

export async function crawlSite(input: string, industryKey: string, save?: SaveLogo): Promise<Site> {
  const start = parsePublicUrl(input)
  const industry = industryOf(industryKey)
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(new Error('The website took too long')), TOTAL_MS)
  const { signal } = stop
  try {
    const robots = await safeFetch(new URL('/robots.txt', start), { accept: 'text/plain', maxBytes: 100_000, timeoutMs: 5_000, signal }).catch((error) => {
      if (error instanceof UnsafeUrlError) throw error
      return undefined
    })
    const allowed = robotsAllow(robots?.status === 200 && !/html/.test(robots.type) ? robots.body.toString('utf8') : '')
    if (!allowed(start.pathname)) throw new Error('This website asks not to be read by programs. Paste its text instead.')

    const home = await safeFetch(start, { signal, timeoutMs: 12_000 })
    if (home.status >= 400) throw new Error(`The website answered with an error (${home.status}). It may block programs. Paste its text instead.`)
    if (!/html/.test(home.type)) throw new Error('That address is not a web page')
    const domain = domainOf(home.url)
    const first = parsePage(home.body.toString('utf8'), home.url)

    const links = new Map<string, PageLink>()
    const add = (link: PageLink) => { if (domainOf(link.url) === domain) { const url = cleanUrl(link.url); if (!links.has(url)) links.set(url, { url, text: link.text }) } }
    first.links.forEach(add)
    // The sitemap finds price and question pages the menu doesn't show.
    const readMap = async (url: string) => {
      const map = await safeFetch(url, { accept: 'application/xml,text/xml', maxBytes: 600_000, timeoutMs: 5_000, signal })
      return map.status === 200 ? Array.from(map.body.toString('utf8').matchAll(/<loc>\s*([^<\s]{5,500})\s*<\/loc>/gi)).slice(0, 400).map((item) => item[1].replace(/&amp;/g, '&')) : []
    }
    const listed = await readMap(new URL('/sitemap.xml', home.url).href).catch(() => [] as string[])
    const nested = listed.filter((url) => /\.xml($|\?)/i.test(url) && /page|sitemap/i.test(url)).slice(0, 2)
    const inner = (await many(nested, readMap)).flatMap((item) => item || [])
    ;[...listed, ...inner].filter((url) => !/\.xml($|\?)/i.test(url)).slice(0, 400).forEach((url) => { const target = absolute(url, home.url); if (target) add({ url: target, text: '' }) })

    const homeUrl = cleanUrl(home.url)
    const wanted = Array.from(links.values())
      .filter((link) => link.url !== homeUrl && allowed(new URL(link.url).pathname))
      .map((link) => ({ link, score: pageScore(link, industry.pages) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.link.url.length - b.link.url.length)
      .filter(({ link }, index, list) => !isTownPage(link.url) || !list.slice(0, index).some((other) => isTownPage(other.link.url)))
      .slice(0, MAX_PAGES - 1)
    const read = await many(wanted, async ({ link }) => {
      const page = await safeFetch(link.url, { signal })
      if (page.status !== 200 || !/html/.test(page.type) || domainOf(page.url) !== domain) return undefined
      return { url: cleanUrl(page.url), page: parsePage(page.body.toString('utf8'), page.url) }
    })
    const all = [{ url: homeUrl, page: first }, ...read.flatMap((item) => item || [])].filter((item, index, list) => list.findIndex((other) => other.url === item.url) === index)

    const pages = joinPages(all)
    if (pages.reduce((sum, page) => sum + page.text.length, 0) < 300) throw new Error('There is almost no readable text on this website. Paste its text instead.')

    const [sheets, logo] = await Promise.all([
      many(first.stylesheets.slice(0, 4), async (url) => (await safeFetch(url, { accept: 'text/css', maxBytes: 600_000, timeoutMs: 6_000, signal })).body.toString('utf8')),
      findLogo(Array.from(new Set(all.slice(0, 3).flatMap((item) => item.page.logos))), signal, save),
    ])
    const colors = colorsIn(first.css + sheets.join(''), first.themeColor)
    const unique = (list: string[]) => Array.from(new Set(list.map((item) => item.trim()).filter(Boolean))).slice(0, 8)
    return {
      domain, url: homeUrl, pages,
      brand: { color: colors[0] || '#2563eb', colors, logo },
      contacts: {
        phones: unique(all.flatMap((item) => item.page.phones)),
        emails: unique(all.flatMap((item) => item.page.emails)).filter((item) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(item)),
        booking: unique(all.flatMap((item) => item.page.links).filter((link) => BOOKING_HOSTS.test(new URL(link.url).hostname) || (domainOf(link.url) === domain && /\/(book|booking|book-now|book-online|schedule|appointment)/i.test(new URL(link.url).pathname))).map((link) => (domainOf(link.url) === domain ? cleanUrl(link.url) : link.url).slice(0, 400))),
      },
      hash: hashOf(pages),
    }
  } finally {
    clearTimeout(timer)
  }
}
