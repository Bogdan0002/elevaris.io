import { lookup } from 'dns'
import http from 'http'
import https from 'https'
import { BlockList, isIP, type LookupFunction } from 'net'
import type { Readable } from 'stream'
import zlib from 'zlib'

// Opens a web address somebody typed in. It must never reach our own network, so the address is checked at the moment
// of connecting (a name that changes its address in between gains nothing) and again after every redirect.

export class UnsafeUrlError extends Error {}

const V4_BLOCKED: Array<[string, number]> = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]
const blocked4 = new BlockList()
V4_BLOCKED.forEach(([net, bits]) => blocked4.addSubnet(net, bits, 'ipv4'))
// IPv6 is the other way round: only the public range is allowed, minus the parts that lead to other networks.
const public6 = new BlockList()
public6.addSubnet('2000::', 3, 'ipv6')
const blocked6 = new BlockList()
;([['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as Array<[string, number]>).forEach(([net, bits]) => blocked6.addSubnet(net, bits, 'ipv6'))

export function isPublicAddress(ip: string): boolean {
  const kind = isIP(ip)
  if (kind === 4) return !blocked4.check(ip, 'ipv4')
  if (kind === 6) return public6.check(ip, 'ipv6') && !blocked6.check(ip, 'ipv6')
  return false
}

/** Reads what the operator typed ("mydetailer.com") and refuses everything that isn't a normal public website. */
export function parsePublicUrl(input: string): URL {
  const typed = input.trim()
  if (!typed || typed.length > 2000 || /\s/.test(typed)) throw new UnsafeUrlError('That is not a website address')
  let url: URL
  try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(typed) && !/^[\w.-]+:\d+(\/|$)/.test(typed) ? typed : `https://${typed}`) } catch { throw new UnsafeUrlError('That is not a website address') }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new UnsafeUrlError('Only http and https addresses work')
  if (url.username || url.password) throw new UnsafeUrlError('The address must not contain a login')
  if (url.port && url.port !== '80' && url.port !== '443') throw new UnsafeUrlError('Only the normal web ports work')
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (isIP(host.replace(/^\[|\]$/g, '')) || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) || /\.(local|localhost|internal|intranet|lan|home|corp|test|example|invalid|onion|arpa)$/.test(host)) {
    throw new UnsafeUrlError('Only public website names work')
  }
  url.hostname = host
  url.hash = ''
  return url
}

const guardedLookup: LookupFunction = (hostname, options, done) => {
  lookup(hostname, { all: true }, (error, found) => {
    if (error) return done(error, '', 4)
    if (!found.length || found.some((item) => !isPublicAddress(item.address))) return done(new UnsafeUrlError('That address is not on the public internet'), '', 4)
    if ((options as { all?: boolean }).all) return (done as unknown as (error: null, list: typeof found) => void)(null, found)
    done(null, found[0].address, found[0].family)
  })
}

export interface Fetched {
  /** Where the page really was, after redirects. */
  url: string
  status: number
  type: string
  body: Buffer
}

interface FetchOptions { timeoutMs?: number; maxBytes?: number; accept?: string; signal?: AbortSignal }

export const CRAWLER_NAME = 'ElevarisBot'
const AGENT = `Mozilla/5.0 (compatible; ${CRAWLER_NAME}/1.0; +https://www.elevaris.app)`
const MAX_REDIRECTS = 4

function once(url: URL, accept: string, maxBytes: number, signal: AbortSignal): Promise<Fetched & { location?: string }> {
  return new Promise((resolve, reject) => {
    const request = (url.protocol === 'https:' ? https : http).request(url, {
      method: 'GET', agent: false, lookup: guardedLookup, signal, maxHeaderSize: 32_768,
      headers: { 'User-Agent': AGENT, Accept: accept, 'Accept-Encoding': 'gzip, br, deflate', 'Accept-Language': 'en-US,en;q=0.9' },
    }, (response) => {
      const status = response.statusCode || 0
      const type = String(response.headers['content-type'] || '').toLowerCase()
      const { location } = response.headers
      if (status >= 300 && status < 400 && location) { response.destroy(); return resolve({ url: url.href, status, type, body: Buffer.alloc(0), location }) }

      const packed = String(response.headers['content-encoding'] || '').toLowerCase()
      const unpack = packed === 'gzip' ? zlib.createGunzip() : packed === 'br' ? zlib.createBrotliDecompress() : packed === 'deflate' ? zlib.createInflate() : undefined
      const stream: Readable = unpack ? response.pipe(unpack) : response
      const parts: Buffer[] = []
      let size = 0
      const finish = () => resolve({ url: url.href, status, type, body: Buffer.concat(parts).subarray(0, maxBytes) })
      response.on('error', reject)
      stream.on('error', reject)
      // Counted after unpacking, so a tiny file that unfolds into gigabytes stops here too.
      stream.on('data', (part: Buffer) => {
        parts.push(part)
        size += part.length
        if (size >= maxBytes) { finish(); response.destroy(); stream.destroy() }
      })
      stream.on('end', finish)
    })
    request.on('error', reject)
    request.end()
  })
}

export async function safeFetch(input: string | URL, { timeoutMs = 9_000, maxBytes = 2_000_000, accept = 'text/html,application/xhtml+xml', signal }: FetchOptions = {}): Promise<Fetched> {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(new Error('The website took too long to answer')), timeoutMs)
  const outer = () => stop.abort(signal?.reason)
  signal?.addEventListener('abort', outer, { once: true })
  if (signal?.aborted) outer()
  try {
    let url = parsePublicUrl(String(input))
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const answer = await once(url, accept, maxBytes, stop.signal)
      if (!answer.location) return answer
      url = parsePublicUrl(new URL(answer.location, url).href)
    }
    throw new Error('The website redirects in circles')
  } catch (error) {
    if (stop.signal.aborted) throw stop.signal.reason instanceof Error ? stop.signal.reason : new Error('The website took too long to answer')
    throw error
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', outer)
  }
}
