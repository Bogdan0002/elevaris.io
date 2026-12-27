// Turns a web page into plain lines, links and brand hints. It walks through the text once from start to end, so even a
// page built to be slow to read can't hold it up, and nothing on the page is ever run.

export interface PageLink { url: string; text: string }
export interface ParsedPage {
  title: string
  description: string
  lines: string[]
  links: PageLink[]
  phones: string[]
  emails: string[]
  /** Pictures that may be the logo, best first. */
  logos: string[]
  stylesheets: string[]
  /** Everything that may name a color: style blocks and style attributes. */
  css: string
  themeColor?: string
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…',
  bull: '•', middot: '·', copy: '©', reg: '®', trade: '™', times: '×', deg: '°', frac12: '½', eacute: 'é', ntilde: 'ñ', aacute: 'á', iacute: 'í', oacute: 'ó', uacute: 'ú',
}
export const decode = (value: string) => value.replace(/&(#x?[0-9a-f]{1,6}|[a-z0-9]{2,8});/gi, (whole, name: string) => {
  if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? whole
  const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)
  return code > 31 && code < 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : ' '
})

type Attributes = Record<string, string>
type Piece = { kind: 'text'; text: string } | { kind: 'open' | 'close'; name: string; attributes: Attributes } | { kind: 'raw'; name: string; attributes: Attributes; content: string }

const RAW = new Set(['script', 'style', 'noscript', 'template', 'textarea', 'svg', 'iframe', 'object', 'title'])

function attributesOf(source: string): Attributes {
  const found: Attributes = {}
  const pattern = /([^\s"'=<>/]{1,60})(?:\s{0,10}=\s{0,10}(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g
  for (let match = pattern.exec(source), count = 0; match && count < 60; match = pattern.exec(source), count += 1) {
    const name = match[1].toLowerCase()
    if (!(name in found)) found[name] = decode(match[2] ?? match[3] ?? match[4] ?? '')
  }
  return found
}

function* pieces(html: string): Generator<Piece> {
  const lower = html.toLowerCase()
  let at = 0
  while (at < html.length) {
    const open = html.indexOf('<', at)
    if (open < 0) { yield { kind: 'text', text: html.slice(at) }; return }
    if (open > at) yield { kind: 'text', text: html.slice(at, open) }
    if (html.startsWith('<!--', open)) { const end = html.indexOf('-->', open + 4); at = end < 0 ? html.length : end + 3; continue }
    const next = html[open + 1] || ''
    if (!/[a-z/!?]/i.test(next)) { yield { kind: 'text', text: '<' }; at = open + 1; continue }

    let end = open + 1, quote = ''
    for (; end < html.length; end += 1) {
      const char = html[end]
      if (quote) { if (char === quote) quote = '' } else if ((char === '"' || char === "'") && html[end - 1] === '=') quote = char
      else if (char === '>') break
    }
    const inside = html.slice(open + 1, end)
    at = end + 1
    const name = /^\/?([a-z][a-z0-9-]*)/i.exec(inside)?.[1].toLowerCase()
    if (!name) continue
    if (inside[0] === '/') { yield { kind: 'close', name, attributes: {} }; continue }
    const attributes = attributesOf(inside.slice(name.length).slice(0, 6000))
    if (RAW.has(name) && !inside.endsWith('/')) {
      const stop = lower.indexOf(`</${name}`, at)
      const content = html.slice(at, stop < 0 ? html.length : stop)
      const after = stop < 0 ? -1 : html.indexOf('>', stop)
      at = after < 0 ? html.length : after + 1
      yield { kind: 'raw', name, attributes, content }
      continue
    }
    yield { kind: 'open', name, attributes }
  }
}

/** Bold and slanted parts of a word don't break it. Every other tag does, or "Sedan" and "$160" would grow together. */
const INSIDE_WORD = new Set(['b', 'i', 'em', 'strong', 'u', 'sup', 'sub', 'mark', 'font', 'wbr', 'bdi'])
const INLINE = new Set(['a', 'span', 'small', 'label', 'abbr', 'time', 'data', 'img', 'code', 'q', 'cite', 's', 'del', 'ins'])

export function absolute(href: string | undefined, base: string): string | undefined {
  try {
    const url = new URL((href || '').trim(), base)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch { return undefined }
}

const tidy = (value: string) => decode(value).replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff\u00ad]/g, '').replace(/\s+/g, ' ').trim()

function fromJsonLd(content: string, page: ParsedPage, base: string, logos: Array<[number, string]>) {
  if (content.length > 200_000) return
  let data: unknown
  try { data = JSON.parse(content) } catch { return }
  const facts: string[] = []
  const walk = (node: unknown, depth: number) => {
    if (depth > 6 || !node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.slice(0, 40).forEach((item) => walk(item, depth + 1)); return }
    const item = node as Record<string, unknown>
    const logo = typeof item.logo === 'string' ? item.logo : (item.logo as { url?: unknown } | undefined)?.url
    const picture = typeof logo === 'string' ? absolute(logo, base) : undefined
    if (picture) logos.push([90, picture])
    if (typeof item.telephone === 'string') page.phones.push(item.telephone)
    if (typeof item.email === 'string') page.emails.push(item.email.replace(/^mailto:/i, ''))
    for (const key of ['openingHours', 'openingHoursSpecification', 'address', 'priceRange', 'areaServed']) if (item[key]) facts.push(`${key}: ${JSON.stringify(item[key]).replace(/"@type":"[^"]*",?|https?:\/\/schema\.org\//g, '').slice(0, 900)}`)
    if (typeof item.name === 'string' && item['@type'] === 'Question') {
      const answer = (item.acceptedAnswer as { text?: unknown } | undefined)?.text
      if (typeof answer === 'string') page.lines.push(`Question: ${tidy(item.name)}`, `Answer: ${tidy(answer.replace(/<[^>]{0,500}>/g, ' '))}`)
    }
    Object.values(item).forEach((value) => walk(value, depth + 1))
  }
  walk(data, 0)
  page.lines.push(...Array.from(new Set(facts)).slice(0, 12))
}

const letters = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')

export function parsePage(html: string, url: string): ParsedPage {
  /** The start of the domain, which is nearly always the start of the business name. */
  const name5 = letters(new URL(url).hostname.replace(/^www\./, '').split('.')[0]).slice(0, 8)
  const page: ParsedPage = { title: '', description: '', lines: [], links: [], phones: [], emails: [], logos: [], stylesheets: [], css: '' }
  const logos: Array<[number, string]> = []
  let line = '', prefix = '', header = 0, link: { url: string; text: string } | undefined
  const flush = () => { const text = tidy(line); if (text) page.lines.push(prefix + text.slice(0, 1500)); line = ''; prefix = '' }

  for (const piece of Array.from(pieces(html))) {
    if (piece.kind === 'text') { line += piece.text; if (link) link.text += piece.text; continue }
    const { name } = piece
    if (piece.kind === 'raw') {
      if (name === 'title' && !page.title) page.title = tidy(piece.content).slice(0, 200)
      else if (name === 'style') page.css += piece.content.slice(0, 200_000)
      else if (name === 'script' && /ld\+json/i.test(piece.attributes.type || '')) fromJsonLd(piece.content, page, url, logos)
      else if (name === 'iframe') { const src = absolute(piece.attributes.src, url); if (src) page.links.push({ url: src, text: 'embedded' }) }
      continue
    }
    const { attributes } = piece
    if (name === 'header') header = Math.max(0, header + (piece.kind === 'open' ? 1 : -1))
    if (piece.kind === 'open') {
      if (attributes.style) page.css += `${attributes.style};`
      if (name === 'meta') {
        const key = (attributes.name || attributes.property || '').toLowerCase()
        if (key === 'description') page.description = tidy(attributes.content || '').slice(0, 400)
        if (key === 'theme-color') page.themeColor = attributes.content
        const picture = key === 'og:image' ? absolute(attributes.content, url) : undefined
        if (picture) logos.push([/logo/i.test(picture) ? 60 : 5, picture])
      }
      if (name === 'link') {
        const href = absolute(attributes.href, url), rel = (attributes.rel || '').toLowerCase()
        if (href && rel.includes('stylesheet')) page.stylesheets.push(href)
        if (href && rel.includes('apple-touch-icon')) logos.push([30, href])
        else if (href && /(^|\s)icon/.test(rel)) logos.push([/svg|192|180|512/.test(href) ? 20 : 10, href])
      }
      if (name === 'img') {
        const src = absolute(attributes.src?.startsWith('data:') ? attributes['data-src'] || attributes['data-lazy-src'] : attributes.src, url)
        const hint = `${attributes.src || ''} ${attributes.alt || ''} ${attributes.class || ''} ${attributes.id || ''}`
        // Shops also show the logos of the products they use. Their own one carries their name or leads to the home page.
        const own = letters(hint).includes(name5) || (link && new URL(link.url).pathname === '/' && new URL(link.url).hostname === new URL(url).hostname)
        if (src && /logo|brand/i.test(hint)) logos.push([(header ? 80 : 15) + (own ? 60 : 0), src])
        else if (src && (header || own)) logos.push([own ? 75 : 25, src])
      }
      if (name === 'a') {
        const href = (attributes.href || '').trim()
        if (/^tel:/i.test(href)) page.phones.push(decodeURIComponentSafe(href.slice(4)))
        else if (/^mailto:/i.test(href)) page.emails.push(decodeURIComponentSafe(href.slice(7)).split('?')[0])
        else { const target = absolute(href, url); link = target ? { url: target, text: attributes['aria-label'] || '' } : undefined }
      }
    } else if (name === 'a' && link) { page.links.push({ url: link.url, text: tidy(link.text).slice(0, 120) }); link = undefined }

    if (INSIDE_WORD.has(name)) continue
    if (INLINE.has(name)) { line += ' '; continue }
    if (name === 'td' || name === 'th') { if (piece.kind === 'close') line += ' | '; continue }
    flush()
    if (piece.kind === 'open') prefix = /^h[1-6]$/.test(name) ? '## ' : name === 'li' ? '- ' : ''
  }
  flush()
  page.logos = Array.from(new Set(logos.sort((a, b) => b[0] - a[0]).map((item) => item[1]))).slice(0, 6)
  return page
}

function decodeURIComponentSafe(value: string): string {
  try { return decodeURIComponent(value) } catch { return value }
}

/* ---------- Colors ---------- */

// Colors that page builders put on every site, whoever it belongs to.
const BUILDER_COLORS = new Set(['#6ec1e4', '#61ce70', '#54595f', '#7a7a7a', '#0693e3', '#9b51e0', '#cf2e2e', '#ff6900', '#fcb900', '#00d084', '#7bdcb5', '#8ed1fc', '#abb8c3', '#f78da7', '#007cba', '#006ba1', '#1877f2', '#25d366', '#0d6efd', '#4285f4', '#ea4335', '#fbbc05', '#34a853', '#116dff', '#3899ec'])

const toHex = (r: number, g: number, b: number) => `#${[r, g, b].map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('')}`

/** The strong colors of a site, most used first. */
export function colorsIn(css: string, themeColor?: string): string[] {
  const votes = new Map<string, number>()
  const vote = (hex: string, weight: number) => {
    const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
    const high = Math.max(r, g, b), low = Math.min(r, g, b)
    if (high < 70 || (high - low) / high < 0.35 || BUILDER_COLORS.has(hex)) return
    votes.set(hex, (votes.get(hex) || 0) + weight)
  }
  const pattern = /(--[\w-]{0,40}(?:primary|brand|accent|main)[\w-]{0,30}\s{0,4}:\s{0,4})?(?:#([0-9a-f]{6}|[0-9a-f]{3})\b|rgba?\(\s{0,4}(\d{1,3})[\s,]{1,5}(\d{1,3})[\s,]{1,5}(\d{1,3}))/gi
  const source = `${css.slice(0, 1_500_000)};${themeColor ? `--brand:${themeColor}` : ''}`
  for (let match = pattern.exec(source); match; match = pattern.exec(source)) {
    const hex = match[2] ? `#${match[2].length === 3 ? match[2].replace(/./g, '$&$&') : match[2]}`.toLowerCase() : toHex(+match[3], +match[4], +match[5])
    vote(hex, match[1] ? 12 : 1)
  }
  return Array.from(votes.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6).map((item) => item[0])
}
