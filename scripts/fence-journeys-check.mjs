// The sales walkthrough and the ways through the landing page, with the fictional company. Nothing is sent anywhere.
//   node scripts/fence-journeys-check.mjs [http://localhost:3240] [folder for pictures] [chromium|webkit]
// Needs `next dev`, or a production build started with FENCE_LAB=on for the mock of the contractor's own website.
// PLAYWRIGHT_DIR points to another playwright-core, for example one with WebKit installed.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'

const need = createRequire(process.env.PLAYWRIGHT_DIR ? `${process.env.PLAYWRIGHT_DIR}/package.json` : import.meta.url)
const base = process.argv[2] ?? 'http://localhost:3240'
const folder = process.argv[3]
const engine = process.argv[4] ?? 'chromium'
if (folder) mkdirSync(folder, { recursive: true })
const D = '/design/mangrove-line-fence-tampa-demo'
const browser = await need('playwright-core')[engine].launch(engine === 'chromium' ? { channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] } : {})
const DESK = { width: 1366, height: 768 }, PHONE = { width: 390, height: 844 }
const bad = []
let good = 0

async function walk(name, url, work, { size = DESK, init, reduced } = {}) {
  const touch = size.width < 900
  const context = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch, acceptDownloads: true, reducedMotion: reduced ? 'reduce' : null })
  const page = await context.newPage()
  page.setDefaultTimeout(20_000)
  const errors = [], sent = []
  let shots = 0
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => { if (request.method() === 'POST') sent.push(`${new URL(request.url()).pathname} ${request.postData() ?? ''}`) })
  if (init) await page.addInitScript(init)
  const wait = (ms) => page.waitForTimeout(ms)
  const press = async (label, ms = 400) => { await page.getByRole('button', { name: label }).first().click(); await wait(ms) }
  const part = async (label) => { await page.getByRole('tab', { name: label }).first().click(); await wait(300) }
  const says = async (text) => { await page.getByText(text).first().waitFor({ timeout: 8000 }).catch(() => assert.fail(`should say ${text}`)) }
  const shown = async () => (await page.locator('main p', { hasText: /^(Your fence|Shown) / }).first().innerText()).replace(/\s+/g, ' ')
  const shot = async (label) => { if (folder) await page.screenshot({ path: `${folder}/${engine}-${name.split(':')[0].replace(/\W+/g, '-')}-${++shots}-${label}.png` }) }
  const mail = async () => (await page.frameLocator('iframe[title="The email to the estimator"]').locator('body').innerText()).replace(/\s+/g, ' ')
  try {
    await page.goto(base + url, { waitUntil: 'load', timeout: 120_000 }); await wait(1200)
    await work({ page, press, part, says, shown, shot, mail, wait, sent, context })
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.ok(wide <= 0, `the page is ${wide} px too wide`)
    assert.deepEqual(errors, [])
    assert.deepEqual(sent.filter((item) => /submit|deliver/.test(item.split(' ')[0])), [], 'the fictional company sends no request')
    good++; console.log(`ok    ${name}`)
  } catch (error) {
    bad.push(name); console.log(`FAIL  ${name}\n      ${String(error.message ?? error).split('\n').slice(0, 6).join('\n      ')}`)
    if (folder) await page.screenshot({ path: `${folder}/failed-${engine}-${bad.length}.png` }).catch(() => {})
  }
  await context.close()
}

for (const [at, size] of [['desktop', DESK], ['phone', PHONE]]) {
  await walk(`walkthrough ${at}: their website, vinyl campaign, finish, gate, no map, the exact email`, '/dev/contractor-site?page=vinyl', async ({ page, press, part, says, shown, shot, mail }) => {
    const start = Date.now()
    await shot('their-website')
    await page.getByRole('link', { name: 'Try vinyl colors' }).click(); await page.waitForURL(`**${D}/vinyl-privacy`)
    await page.getByRole('heading', { name: 'Design your vinyl fence.' }).waitFor()
    await press('Tan'); assert.match(await shown(), /tan vinyl privacy/)
    await part(/^Gates/); await press(/walk gate/i, 1500); assert.match(await shown(), /4 ft walk gate/); await shot('design')
    await page.locator('main').getByRole('button', { name: 'Send my design' }).click(); assert.equal(await page.getByText('Include this layout?').count(), 0, 'no question about a line nobody drew')
    await press('Preview my request', 700); await press('See what the installer receives', 1500); await shot('email')
    const text = await mail()
    for (const item of [/Style Vinyl full privacy/, /Finish Tan/, /4 ft walk gate/, /ZIP 33602/, /Length Not given/]) assert.match(text, item)
    assert.doesNotMatch(text, /\$\s?\d|\b297\b|\b597\b/)
    assert.match(await page.getByRole('dialog').innerText(), /Sample fence request · 6 ft tan vinyl/)
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), press('Download PDF')]); assert.match(file.suggestedFilename(), /\.pdf$/)
    await says('PDF saved.')
    const seconds = (Date.now() - start) / 1000; assert.ok(seconds < 90, `took ${seconds} s`); console.log(`      ${seconds.toFixed(0)} s of machine time`)
    await press(/Restart the demo/, 900); assert.equal(await page.getByRole('dialog').count(), 0)
  }, { size })
}

await walk('back and refresh: the design stays, Back leads to their website', '/dev/contractor-site', async ({ page, press, shown, wait }) => {
  await page.getByRole('link', { name: 'See it in cedar' }).click(); await page.waitForURL(`**${D}/horizontal-cedar`); await wait(1200)
  assert.match(await shown(), /cedar/i)
  await press('Dark walnut'); assert.match(await shown(), /walnut/i)
  await page.reload(); await wait(1500); assert.match(await shown(), /walnut/i); assert.equal(await page.getByText('You already have a design here.').count(), 0)
  await press('Open the full designer', 1200); await page.goBack(); await wait(900); assert.ok(await page.getByRole('heading', { level: 1 }).isVisible()); assert.match(await shown(), /walnut/i)
  await page.goBack(); await page.waitForURL('**/dev/contractor-site')
})

await walk('campaigns: a second one never throws away a design, start new does', `${D}/vinyl-privacy`, async ({ page, press, says, shown, shot, wait }) => {
  await press('Gray'); await page.goto(`${base}${D}/horizontal-cedar`); await wait(1200)
  await says('You already have a design here.'); assert.match(await shown(), /cedar/i); await shot('question')
  await press('Continue with it'); assert.match(await shown(), /gray vinyl/i); assert.doesNotMatch(await page.getByRole('heading', { level: 1 }).innerText(), /cedar|horizontal/i, 'the heading fits what is shown')
  await page.goto(`${base}${D}/black-aluminum`); await wait(1200); await press(/^Start (with|new)/); assert.match(await shown(), /black/i)
  await page.reload(); await wait(1200); assert.match(await shown(), /black/i)
})

await walk('links: views open directly, unknown campaigns do not, odd words change nothing', `${D}?view=plan`, async ({ page, says, wait, shown }) => {
  await says('Where should the fence go?'); await page.goto(`${base}${D}?view=designer`); await wait(900); assert.ok(await page.getByRole('tab', { name: /Style/ }).first().isVisible())
  assert.equal((await page.request.get(`${base}${D}/not-a-campaign`)).status(), 404)
  await page.goto(`${base}${D}/vinyl-privacy?title=%3Cimg%20src%3Dx%3E&next=https://example.com&style=glass`); await wait(900)
  assert.match(await page.getByRole('heading', { level: 1 }).innerText(), /vinyl/); assert.match(await shown(), /white vinyl/); assert.equal(new URL(page.url()).origin, new URL(base).origin)
  const robots = await page.locator('meta[name=robots]').getAttribute('content'); assert.match(robots, /noindex/)
})

for (const include of [true, false]) {
  await walk(`layout ${include ? 'included' : 'left out'}: moved corner, sent before "use this plan"`, D, async ({ page, press, says, shot, mail, wait }) => {
    await press(/sample yard/i, 1500)
    if (await page.getByRole('button', { name: 'Try 100 Sample Fern Way' }).count()) {
      await press('Try 100 Sample Fern Way', 2500); await press('Yes, this is it')
      if (await page.getByRole('button', { name: /faces? the street/ }).count()) { const side = page.getByRole('button', { name: /^Side 1/ }); if ((await side.getAttribute('aria-pressed')) !== 'true') await side.click(); await press(/faces? the street/) }
    }
    await press(/^Backyard/, 900); const before = await page.getByText(/^Suggested line, \d+ ft/).innerText()
    const corner = page.getByRole('button', { name: /^Corner B/ }), box = await corner.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + 70, box.y + 60, { steps: 8 }); await page.mouse.up(); await wait(500)
    await shot('moved')
    await page.getByRole('button', { name: /^Send/ }).first().click(); await says('Include this layout?')
    const ask = await page.getByRole('dialog').innerText(); assert.match(ask, /Sample yard · illustrative only/i)
    const length = ask.match(/Include my layout · about (\d+) ft/)?.[1]; assert.ok(length, ask); assert.notEqual(Number(before.match(/\d+/)[0]), Number(length), 'the moved line is the one that is asked about')
    await shot('question')
    await press(include ? /^Include my layout/ : 'Continue without measurements', 900)
    await press('Preview my request', 700); await press('See what the installer receives', 1500); await shot('email')
    const text = await mail()
    if (include) { assert.match(text, /illustrative only/i); assert.equal(Math.round(Number(text.match(/([\d.]+) ft of line/)?.[1])), Number(length)); assert.match(text, /Actual length unknown/) }
    else { assert.doesNotMatch(text, /ft of line/); assert.doesNotMatch(text, /illustrative/i) }
    assert.doesNotMatch(text, /Fern Way/)
  })
}

await walk('keyboard: choose, send, Escape gives the focus back', D, async ({ page, shown, wait }) => {
  const at = () => page.evaluate(() => (document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || '').trim())
  const go = async (want, limit = 60) => { for (let i = 0; i < limit; i++) { await page.keyboard.press('Tab'); if (want.test(await at())) return } assert.fail(`Tab never reached ${want}`) }
  await go(/^Wood$/); await page.keyboard.press('Enter'); await wait(400); assert.match(await shown(), /wood|cedar|pine/i)
  await go(/^Send my design$/); const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle); assert.notEqual(ring, 'none', 'the focus is visible')
  await page.keyboard.press('Enter'); await page.getByRole('dialog').waitFor(); await wait(500)
  for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); assert.ok(await page.evaluate(() => Boolean(document.activeElement?.closest('[role=dialog]'))), 'the focus stays in the dialog') }
  await page.keyboard.press('Escape'); await wait(500); assert.equal(await page.getByRole('dialog').count(), 0); assert.match(await at(), /^Send my design$/)
})

await walk('no 3D: a matching picture, a line and a request', D, async ({ page, press, part, shown, mail, wait }) => {
  await press('Wood', 900); assert.match(await shown(), /wood|cedar|pine/i); assert.equal(await page.locator('canvas[data-live]').count(), 0)
  // The big picture has to be of the wood fence, never of the white one from before.
  const big = await page.locator('section img').evaluateAll((all) => all.filter((img) => img.getBoundingClientRect().width > 300 && img.getBoundingClientRect().top < innerHeight && getComputedStyle(img).opacity !== '0').map((img) => img.currentSrc))
  assert.ok(big.some((src) => /wood|cedar|dog-ear|board/.test(src)), big.join()); assert.ok(!big.some((src) => /vinyl/.test(src)), big.join())
  await part(/^Gates/); await press(/walk gate/i)
  await page.locator('main').getByRole('button', { name: 'Send my design' }).click(); await wait(500); await press('Preview my request', 700); await press('See what the installer receives', 1500); assert.match(await mail(), /walk gate/i)
}, { size: PHONE, init: () => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : real.call(this, kind, ...rest) } } })

await walk('3D lost while designing: the picture takes over and the page goes on', D, async ({ page, press, shown, wait }) => {
  const live = await page.waitForSelector('canvas[data-live]', { timeout: 60_000 }).catch(() => null)
  if (!live) return console.log('      no 3D in this browser, nothing to lose')
  await page.evaluate(() => { const canvas = document.querySelector('canvas[data-live]'); (canvas.getContext('webgl2') ?? canvas.getContext('webgl')).getExtension('WEBGL_lose_context').loseContext() }); await wait(1500)
  await press('Wood', 1200); assert.match(await shown(), /wood|cedar|pine/i); await press(/Send my design/); assert.ok(await page.getByRole('dialog').isVisible())
})

await walk('maps away: the sample yard and the request still work', D, async ({ page, press, says }) => {
  await page.route(/\/api\/fence\/(address|lot|surroundings)|googleapis|arcgis|nominatim/, (route) => route.abort())
  await press(/sample yard/i, 1200); await press(/^Backyard/); await says(/Suggested line, 200 ft/)
  await page.getByRole('button', { name: /^Send/ }).first().click(); await press('Continue without measurements', 900); assert.ok(await page.getByRole('button', { name: 'Preview my request' }).isVisible())
}, { size: PHONE })

await walk('less motion: nothing on the page keeps moving', D, async ({ page, press }) => {
  await press('Wood'); const moving = await page.evaluate(() => document.getAnimations().filter((item) => item.playState === 'running' && item.effect?.getComputedTiming().duration > 50).length); assert.equal(moving, 0)
}, { reduced: true })

await walk('quick request: from the end of the page, without a design, with help for the length', D, async ({ page, press, mail }) => {
  await page.getByRole('button', { name: 'Request a visit' }).click(); await page.getByText('Please help me measure').click()
  await press('Preview my request', 700); await press('See what the installer receives', 1500); const text = await mail(); assert.match(text, /measur/i); assert.doesNotMatch(text, /white vinyl/i, 'our example is not their choice')
}, { size: { width: 360, height: 800 } })

await walk('small window with the keyboard open: the button of the form stays in reach', D, async ({ page, press }) => {
  await press(/^Request an estimate/, 700); await page.setViewportSize({ width: 390, height: 420 }); await page.locator('#request-comments').focus(); await page.waitForTimeout(400)
  const box = await page.getByRole('button', { name: 'Preview my request' }).boundingBox(); assert.ok(box && box.y + box.height <= 420, JSON.stringify(box))
  const small = await page.locator('[role=dialog] input:not([type=radio],[type=checkbox]), [role=dialog] textarea').evaluateAll((all) => all.filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => el.id || el.name)); assert.deepEqual(small, [])
}, { size: PHONE })

await browser.close()
console.log(`\n${engine}: ${good} ok, ${bad.length} failed`)
process.exitCode = bad.length ? 1 : 0
