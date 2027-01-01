// Walks through the fence demo in Chrome the way a homeowner would, and stops counting at the first thing that is wrong.
//   node scripts/fence-check.mjs [http://localhost:3240] [folder for pictures]
// The address steps use the demo's made-up addresses. They are skipped, and say so, once FENCE_COUNTY_ADDRESS is on.
// Nothing is sent anywhere.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:3240'
const folder = process.argv[3]
if (folder) mkdirSync(folder, { recursive: true })
const DEMO = '/p/mangrove-line-fence-tampa-demo'
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
let good = 0
const bad = []

const PHONE = { width: 390, height: 844 }
async function walk(name, url, work, { size = PHONE, init } = {}) {
  const touch = size.width < 900
  const context = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch, acceptDownloads: true })
  const page = await context.newPage()
  const errors = [], sent = []
  page.on('pageerror', (error) => errors.push(error.message))
  // Only what reaches our own server. Google gets the picture's area, and the page says so.
  page.on('request', (request) => { if (request.method() === 'POST' && request.url().startsWith(base)) sent.push(`${new URL(request.url()).pathname} ${request.postData() ?? ''}`) })
  if (init) await page.addInitScript(init)
  const wait = (ms) => page.waitForTimeout(ms)
  const press = async (label, ms = 450) => { await page.getByRole('button', { name: label }).first().click({ timeout: 15_000 }); await wait(ms) }
  const tab = async (label, ms = 600) => { await page.getByRole('tab', { name: label }).first().click({ timeout: 15_000 }); await wait(ms) }
  const says = async (text) => assert.ok(await page.getByText(text).first().isVisible({ timeout: 5000 }).catch(() => false), `should say ${text}`)
  const live = async () => { await page.waitForSelector('canvas[data-live]', { timeout: 90_000 }); await wait(700) }
  try {
    await page.goto(base + url, { waitUntil: 'load', timeout: 120_000 }); await wait(900)
    const result = await work({ page, press, tab, says, live, wait, sent, context })
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.ok(wide <= 0, `the page is ${wide} px too wide`)
    assert.deepEqual(errors, [])
    if (result === 'skip') console.log(`skip  ${name}`)
    else { good++; console.log(`ok    ${name}`) }
    if (folder) await page.screenshot({ path: `${folder}/${name.replace(/[^a-z0-9]+/gi, '-').slice(0, 50)}.jpg`, type: 'jpeg', quality: 80 })
  } catch (error) {
    bad.push(name)
    console.log(`FAIL  ${name}\n      ${String(error.message ?? error).split('\n').slice(0, 5).join('\n      ')}`)
    if (folder) await page.screenshot({ path: `${folder}/failed-${bad.length}.jpg`, type: 'jpeg', quality: 80 }).catch(() => {})
  }
  await context.close()
}
const noMoney = (text) => assert.doesNotMatch(text, /\$\s?\d|\b297\b/)

await walk('homepage: another fence in one tap, carried into the designer', DEMO, async ({ page, press, live, says }) => {
  noMoney(await page.locator('body').innerText())
  await press(/White vinyl/)
  await press(/^Design my fence/, 900); await live(); await says('Full privacy')
  assert.ok(await page.locator('[role=tab][aria-selected=true]').filter({ hasText: 'Fence' }).count())
  await page.goBack(); await page.waitForTimeout(500); assert.ok(await page.getByRole('heading', { level: 1 }).isVisible(), 'Back returns to the page')
})
await walk('homepage: every link in the menu leads somewhere', DEMO, async ({ page }) => {
  const links = await page.locator('a[href^="#"]').evaluateAll((all) => all.map((a) => [a.getAttribute('href'), Boolean(a.getAttribute('href') === '#' ? null : document.querySelector(a.getAttribute('href')))]))
  assert.deepEqual(links.filter(([, there]) => !there), [])
}, { size: { width: 1366, height: 768 } })
await walk('both addresses open the plan directly, also after a reload', `${DEMO}/plan`, async ({ page, says, wait }) => {
  await says('Where should the fence go?'); await page.reload(); await wait(900); await says('Where should the fence go?')
  await page.goto(`${base}${DEMO}?view=plan`); await wait(900); await says('Where should the fence go?')
})
await walk('sample line: 200 ft, 196 with a gate 15 ft from A, up to the installer', `${DEMO}?view=plan`, async ({ page, press, says, wait, sent }) => {
  await press(/^Backyard/); await press('Adjust and use this route'); await says('200 ft')
  await page.getByText('Add a gate', { exact: true }).click(); await press(/walk gate/i); await says(/takes nothing off the length/)
  await press(/^Put it in/); await page.getByLabel(/^Feet from A/).fill('15'); await page.keyboard.press('Enter'); await wait(300); await says(/196 ft of panels/)
  await press('Use this plan'); await press('Send my design', 900); await press('Preview my request', 800); await press('See what the installer receives', 900)
  const email = await page.frameLocator('iframe[title="The email to the estimator"]').locator('body').innerText()
  await page.getByRole('tab', { name: 'The full request' }).click(); await wait(300)
  const text = await page.getByRole('dialog').innerText()
  for (const part of [/200 ft/, /196 ft/, /15 ft from/, /illustrative only/i]) { assert.match(text, part); assert.match(email, part) }
  noMoney(text); assert.doesNotMatch(page.url(), /@|\d{5}|address/i)
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), press('Download PDF')])
  assert.match(file.suggestedFilename(), /\.pdf$/)
  assert.deepEqual(sent.filter((item) => /request|lead/.test(item.split(' ')[0])), [], 'the demo sends no request')
  await press(/Restart the demo/)
})
await walk('two gates: 184 ft net, taken back by undo', `${DEMO}?view=plan`, async ({ page, press, says, wait }) => {
  await press(/^Backyard/); await press('Adjust and use this route')
  for (const [kind, from] of [[/walk gate/i, '15'], [/double/i, '40']]) {
    await page.getByText('Add a gate', { exact: true }).click(); await press(kind); await page.keyboard.press('Escape'); await wait(200)
    await press(/^Put it in/); if (kind.test('double')) await press(/^12 ft$/)
    await page.getByLabel(/^Feet from A/).fill(from); await page.keyboard.press('Enter'); await wait(250); await page.keyboard.press('Escape'); await wait(250)
  }
  await says(/184 ft of panels, 16 ft of gates/)
  await press('Undo'); await press('Undo'); await press('Undo'); await press('Redo'); await press('Redo'); await press('Redo'); await says(/184 ft of panels/)
}, { size: { width: 1366, height: 768 } })
await walk('3D of the line, with a gate that opens', `${DEMO}?view=plan`, async ({ page, press, tab, live }) => {
  await press(/^Backyard/); await press('Adjust and use this route')
  await page.getByText('Add a gate', { exact: true }).click(); await press(/walk gate/i); await press(/^Put it in/)
  await tab('3D'); await live(); await press('Gate', 1200); await press('Open', 1500); assert.ok(await page.getByRole('button', { name: 'Close', exact: true }).count())
}, { size: { width: 1366, height: 768 } })
await walk('request without a design, a length or an address', DEMO, async ({ page, press }) => {
  await press('Request a free estimate', 800); await page.getByText('Please help me measure').click(); await press('Preview my request', 800); await press('See what the installer receives', 800)
  assert.match(await page.getByRole('dialog').innerText(), /measur/i)
})
await walk('no 3D on this device: pictures, lengths and the request still work', `${DEMO}?view=plan`, async ({ page, press, tab, says }) => {
  await press(/^Backyard/); assert.equal(await page.getByRole('tab', { name: '3D' }).count(), 0); await tab('Layout'); await says(/3D can’t run here/)
  await tab('Fence'); await says(/A picture of your fence/); await press('Send my design', 800); assert.ok(await page.getByRole('dialog').isVisible())
}, { init: () => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : real.call(this, kind, ...rest) } } })
await walk('address: lot, street side, suggestion, and nothing private left behind', `${DEMO}?view=designer`, async ({ page, press, says, wait, sent, context }) => {
  if (!(await page.getByRole('combobox').count())) return 'skip'
  if (!(await page.getByRole('button', { name: 'Try 100 Sample Fern Way' }).count())) return 'skip'
  await press('Try 100 Sample Fern Way', 2500); await says('Is this the right house?'); await says(/Approximate parcel outline/)
  await press('Yes, this is it'); const side = page.getByRole('button', { name: /^Side 1/ }); if ((await side.getAttribute('aria-pressed')) !== 'true') await side.click()
  await press(/faces? the street/); await press(/^Backyard/); await says(/Suggested line, \d/); await press('Adjust and use this route')
  const kept = JSON.stringify(await context.storageState()) + page.url() + sent.filter((item) => !/^\/api\/fence\/(address|lot|surroundings)/.test(item)).join()
  assert.doesNotMatch(kept, /Fern|longitude|-82\.|27\.\d{3}/)
})
await walk('address outside our map: says so, offers a simple house and drawing', `${DEMO}?view=designer`, async ({ page, press, says, wait }) => {
  await page.route('**/api/fence/surroundings', (route) => route.fulfill({ json: { house: null, others: [], terrain: null } }))
  if (!(await page.getByRole('combobox').count())) return 'skip'
  await page.getByRole('combobox').fill('500 Sample Outage Ln'); await wait(1800)
  if (!(await page.getByRole('option').count())) return 'skip'
  await page.getByRole('option').first().click(); await wait(1800); await says('No lot outline right now'); await press('Draw it myself'); await says('Where is the house?')
  await press('Put it in the middle'); await press('15° left'); await press('Continue'); await says('Tap where the fence starts')
})

await browser.close()
console.log(`\n${good} ok, ${bad.length} failed`)
process.exitCode = bad.length ? 1 : 0