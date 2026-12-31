// How fast a fence page is useful, on a cold desktop and on a slowed-down phone. Needs a production build, a dev server is far slower.
//   npx next build   then   npx next start -p 3240   then   node scripts/fence-speed.mjs [http://localhost:3240] [runs] [path|words on the choice|part of the new picture's name]...
// The phone is Chrome with a phone's size, 4 times less processor and 1.6 Mbit/s with 150 ms. That is not a real phone.
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:3240'
const runs = Number(process.argv[3] ?? 3)
const DEMO = 'mangrove-line-fence-tampa-demo'
const pages = process.argv.length > 4 ? process.argv.slice(4).map((item) => item.split('|')) : [
  [`/p/${DEMO}`, 'White vinyl', 'vinyl-privacy-white'],
  [`/design/${DEMO}`, 'White vinyl', 'vinyl-privacy-white'],
]
const PLACES = {
  desktop: { size: { width: 1366, height: 768 }, cpu: 1, down: 10_240, rtt: 40 },
  phone: { size: { width: 390, height: 844 }, cpu: 4, down: 1_638, rtt: 150 },
}
const middle = (all) => { const sorted = [...all].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)] }

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const rows = []
for (const [path, words, wanted] of pages) for (const [place, { size, cpu, down, rtt }] of Object.entries(PLACES)) {
  const all = []
  for (let i = 0; i < runs; i++) {
    const phone = place === 'phone'
    const context = await browser.newContext({ viewport: size, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 3 : 1 })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: rtt, downloadThroughput: (down * 1024) / 8, uploadThroughput: (down * 1024) / 16 })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    let bytes = 0
    const at = []
    const started = Date.now()
    cdp.on('Network.loadingFinished', ({ encodedDataLength }) => { bytes += encodedDataLength; at.push([Date.now() - started, encodedDataLength]) })
    // Presses the choice from the moment it is there, like someone who can't wait, and notes when the picture follows.
    await page.addInitScript(([words, wanted]) => {
      const seen = (window.__speed = { picture: 0, change: 0, lcp: 0, shift: 0 })
      new PerformanceObserver((list) => { for (const item of list.getEntries()) seen.lcp = item.startTime }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver((list) => { for (const item of list.getEntries()) if (!item.hadRecentInput) seen.shift += item.value }).observe({ type: 'layout-shift', buffered: true })
      const big = (part) => [...document.images].some((image) => {
        const box = image.getBoundingClientRect()
        const ground = Math.max(0, Math.min(innerWidth, box.right) - Math.max(0, box.left)) * Math.max(0, Math.min(innerHeight, box.bottom) - Math.max(0, box.top))
        return ground > innerWidth * innerHeight * 0.14 && image.complete && image.naturalWidth && (image.currentSrc || image.src).includes(part) && Number(getComputedStyle(image).opacity) > 0.5
      })
      const look = () => {
        if (!seen.picture && document.body && big('/fence/')) seen.picture = performance.now()
        if (seen.picture && !seen.change) {
          if (big(wanted)) seen.change = performance.now()
          else [...document.querySelectorAll('button')].find((button) => button.textContent.includes(words) || button.getAttribute('aria-label')?.includes(words))?.click()
        }
        if (!seen.change) setTimeout(look, 30)
      }
      setTimeout(look, 30)
    }, [words, wanted])
    await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    await page.waitForFunction(() => window.__speed.change > 0, null, { timeout: 40_000 }).catch(() => console.log(`no change on ${path}`))
    const seen = await page.evaluate(() => ({ ...window.__speed, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0 }))
    const early = at.filter(([time]) => time <= seen.change + 200).reduce((sum, [, size]) => sum + size, 0)
    await page.waitForTimeout(phone ? 9000 : 5000)
    all.push({ ...seen, early: early / 1024, all: bytes / 1024, live: await page.evaluate(() => Boolean(document.querySelector('canvas[data-live]'))) })
    await context.close()
  }
  rows.push({ page: path.replace(DEMO, '…'), on: place, 'first text ms': Math.round(middle(all.map((a) => a.fcp))), 'largest ms': Math.round(middle(all.map((a) => a.lcp))), 'fence visible ms': Math.round(middle(all.map((a) => a.picture))), 'first change ms': Math.round(middle(all.map((a) => a.change))), 'shift': Number(middle(all.map((a) => a.shift)).toFixed(3)), 'KB until change': Math.round(middle(all.map((a) => a.early))), 'KB later': Math.round(middle(all.map((a) => a.all))), '3D live': all.filter((a) => a.live).length + '/' + runs })
}
await browser.close()
console.table(rows)
