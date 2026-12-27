import assert from 'node:assert/strict'
import http from 'node:http'
import { pageScore, robotsAllow } from './crawl'
import { colorsIn, parsePage } from './html'
import { INDUSTRIES } from './industries'
import { isPublicAddress, parsePublicUrl, safeFetch, UnsafeUrlError } from './safe-fetch'

async function run() {
  // Addresses
  for (const bad of ['http://localhost', 'http://127.0.0.1', 'http://2130706433', 'http://0x7f.1', 'http://[::1]', 'http://169.254.169.254/latest/meta-data', 'ftp://site.com', 'file:///etc/passwd',
    'http://user:pass@site.com', 'http://site.com:8080', 'site.com:22', 'javascript:alert(1)', 'http://printer.local', 'http://db.internal', 'http://intranet', 'two words.com', '']) {
    assert.throws(() => parsePublicUrl(bad), UnsafeUrlError, bad)
  }
  assert.equal(parsePublicUrl('Shop.com/prices#top').href, 'https://shop.com/prices')
  assert.equal(parsePublicUrl('http://shop.com').href, 'http://shop.com/')
  for (const ip of ['10.1.2.3', '172.20.0.1', '192.168.1.1', '100.64.0.1', '169.254.169.254', '127.0.0.1', '0.0.0.0', '224.0.0.1', '::1', '::', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1', 'nonsense']) {
    assert.equal(isPublicAddress(ip), false, ip)
  }
  for (const ip of ['8.8.8.8', '76.76.21.21', '2606:4700::1111']) assert.equal(isPublicAddress(ip), true, ip)

  // A public name that points at this computer must not get through
  const server = http.createServer((_, response) => response.end('secret')).listen(0)
  await assert.rejects(() => safeFetch('http://localtest.me/', { timeoutMs: 6000 }))
  server.close()

  // Reading a page
  const page = parsePage(`<html><head><title>A &amp; B</title><meta name="theme-color" content="#c8102e"><style>:root{--primary:#c8102e}</style>
    <script type="application/ld+json">{"@type":"AutoWash","telephone":"+1 813 555 0100","logo":"/l.png","openingHours":"Mo-Fr 08:00-18:00"}</script></head>
    <body><header><img src="/logo.svg" alt="Shop"></header><!-- hidden <b>note</b> --><script>steal()</script>
    <h2>Full <b>De</b>tail</h2><p>Sedan</p><p>$160</p><ul><li>Hand wash</li></ul><a href="/pricing">Prices</a><a href="tel:813-555-0100">Call</a> 5 < 6 <table><tr><td>SUV</td><td>$180</td></tr></table></body></html>`, 'https://shop.com/')
  assert.equal(page.title, 'A & B')
  assert.ok(page.lines.includes('## Full Detail'), page.lines.join('/'))
  assert.ok(page.lines.includes('- Hand wash') && page.lines.includes('Sedan') && page.lines.includes('$160'))
  assert.ok(page.lines.some((line) => line.startsWith('SUV | $180')))
  assert.ok(!page.lines.some((line) => /steal|note/.test(line)))
  assert.deepEqual(page.logos.slice(0, 2), ['https://shop.com/logo.svg', 'https://shop.com/l.png'])
  assert.equal(page.links[0].url, 'https://shop.com/pricing')
  assert.equal(page.phones.length, 2)
  assert.equal(colorsIn(page.css, page.themeColor)[0], '#c8102e')
  assert.deepEqual(colorsIn('a{color:#fff;background:#222;border:#6ec1e4}'), [])

  // A page made to be slow
  const started = Date.now()
  parsePage('<a '.repeat(200_000) + '<div style="'.repeat(20_000) + '<!--'.repeat(1000), 'https://shop.com/')
  assert.ok(Date.now() - started < 3000, `slow page took ${Date.now() - started} ms`)

  // Which pages to read
  const score = (path: string, text = '') => pageScore({ url: `https://shop.com${path}`, text }, INDUSTRIES['auto-detailing'].pages)
  assert.ok(score('/pricing') > score('/services') && score('/services') > score('/contact') && score('/contact') > score('/about'))
  assert.equal(score('/blog/ceramic-coating-cost'), 0)
  assert.equal(score('/price-list.pdf'), 0)
  assert.ok(score('/services') > score('/services/tampa/ceramic-coating/near-me'))

  const allow = robotsAllow('User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nDisallow: /private\nAllow: /private/prices\nDisallow: /*.php$')
  assert.ok(allow('/') && !allow('/private/x') && allow('/private/prices') && !allow('/a.php') && allow('/a.php5'))
  assert.equal(robotsAllow('User-agent: *\nDisallow: /')('/'), false)
  assert.equal(robotsAllow('')('/x'), true)
  console.log('crawl.test.ts: all passed')
}
void run()
