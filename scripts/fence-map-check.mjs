// Tries the address search and the satellite map of the yard planner against a pretend Mapbox. Every request to Mapbox
// is answered here, with invented addresses and a drawn tile. It proves our side works, not that Mapbox does.
// Needs a server started with FENCE_PLANNER=on, FENCE_LIVE_MAP=licensed and a made-up token:
//   node scripts/fence-map-check.mjs [http://localhost:3211] [folder for screenshots]
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:3211'
const out = process.argv[3] ?? '.preview-shots/fence/shots/map-check'
const plan = `${base}/p/mangrove-line-fence-tampa-demo/plan?view=plan`
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })

// Open water in the middle of Tampa Bay, so no real home is involved.
const HOMES = {
  one: { mapbox_id: 'made-up-1', name: '100 Sample Way', place_formatted: 'Exampleville, Florida, United States', at: [-82.56, 27.72] },
  two: { mapbox_id: 'made-up-2', name: '200 Fixture Court', place_formatted: 'Exampleville, Florida, United States', at: [-82.55, 27.73] },
}
const painter = await browser.newPage({ viewport: { width: 256, height: 256 } })
await painter.setContent(`<body style="margin:0">${'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#64794f"/><path d="M0 0H256V256H0Z" fill="none" stroke="#8fa27a" stroke-width="3"/><path d="M80 90h90v70H80z" fill="#9b8f82"/></svg>'}`)
const tile = await painter.screenshot()
await painter.close()
const style = { version: 8, sources: { photo: { type: 'raster', url: 'mapbox://mapbox.satellite', tileSize: 256 } }, layers: [{ id: 'photo', type: 'raster', source: 'photo' }] }

/** `how` can change between requests: ok, down, silent, slow-first, no-tiles */
async function open(how = { search: 'ok', map: 'ok' }, options = { viewport: { width: 1440, height: 900 } }) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  page.how = how
  page.asked = []
  page.outside = []
  page.broken = []
  page.on('pageerror', (error) => page.broken.push(error.message))
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (/^http/.test(url.protocol) && url.host !== new URL(base).host && !/^fonts\.(googleapis|gstatic)\.com$|\.mapbox\.com$/.test(url.hostname)) page.outside.push(url.href)
    if (url.host === new URL(base).host && /sample|fixture|82\.5|27\.7/i.test(decodeURIComponent(url.href))) page.outside.push(url.href)
  })
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })
  await context.route(/^https:\/\/[^/]*mapbox\.com\//, async (route) => {
    const url = new URL(route.request().url())
    page.asked.push(url)
    if (url.pathname.includes('/searchbox/')) {
      if (how.search === 'down') return json(route, {}, 503)
      if (how.search === 'silent') return undefined
      if (url.pathname.endsWith('/suggest')) {
        const q = url.searchParams.get('q')
        const { at: _, ...home } = q.startsWith('2') ? HOMES.two : HOMES.one
        if (how.search === 'slow-first' && q.startsWith('1')) await new Promise((done) => setTimeout(done, 1500))
        return json(route, { suggestions: q.startsWith('9') ? [] : [home] }).catch(() => undefined)
      }
      return json(route, { features: [{ geometry: { coordinates: Object.values(HOMES).find((home) => url.pathname.endsWith(home.mapbox_id)).at } }] })
    }
    if (how.map === 'down') return json(route, { message: 'Not Authorized' }, 401)
    if (url.pathname.startsWith('/styles/')) return json(route, style)
    if (url.pathname.endsWith('.json')) return json(route, { tilejson: '2.2.0', minzoom: 0, maxzoom: 22, attribution: '<a href="https://www.mapbox.com/about/maps/">© Mapbox</a>', tiles: ['https://api.mapbox.com/v4/mapbox.satellite/{z}/{x}/{y}.png'] })
    if (/\.(png|webp|jpg\d*)$/.test(url.pathname)) return how.map === 'no-tiles' ? json(route, {}, 404) : route.fulfill({ contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: tile })
    return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } })
  })
  await page.goto(plan)
  return page
}
const button = (page, name) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
const field = (page) => page.getByRole('combobox', { name: 'Find my home' })
const corners = (page) => page.getByRole('button', { name: /^Corner [A-Z]/ })
const total = (page) => page.locator('[class*="total"] strong').innerText()
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` })
async function find(page, text = '100 Sam', name = /100 Sample Way/) {
  await button(page, 'Find my home').click()
  await field(page).fill(text)
  await page.getByRole('option', { name }).click()
  await page.getByText('Is this the right house?').waitFor()
}
/** A tap this many pixels from the middle of the map. */
async function tap(page, dx, dy) {
  const box = await page.getByRole('application').boundingBox()
  await page.mouse.click(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy)
}
let passed = 0
async function test(name, run) {
  try {
    await run()
    passed++
    console.log(`ok    ${name}`)
  } catch (error) {
    console.log(`FAIL  ${name}\n      ${String(error.message).split('\n').slice(0, 8).join('\n      ')}`)
    process.exitCode = 1
  }
  for (const context of browser.contexts()) await context.close()
}

await test('nothing is asked before someone chooses to look up a home', async () => {
  const page = await open()
  await button(page, 'Find my home').waitFor()
  await button(page, 'Try a sample yard').waitFor()
  await page.waitForTimeout(800)
  await shot(page, '1-choice')
  assert.deepEqual(page.asked, [])
})

await test('search by keyboard, confirm the house, draw, 3D, request without a place in it', async () => {
  const page = await open()
  await button(page, 'Find my home').click()
  await page.getByText('Mapbox, our map provider, receives what you type here.').waitFor()
  await field(page).pressSequentially('100 Sam', { delay: 30 })
  await page.getByRole('option').waitFor()
  await shot(page, '2-search')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await page.getByText('Is this the right house?').waitFor()
  const search = page.asked.filter((url) => url.pathname.includes('searchbox'))
  assert.equal(search.length, 2, 'typing asks once, picking asks once')
  assert.equal(new Set(search.map((url) => url.searchParams.get('session_token'))).size, 1)
  await page.waitForTimeout(2500)
  await shot(page, '3-right-house')
  await tap(page, 100, 100)
  assert.equal(await corners(page).count(), 0, 'it draws before the house is confirmed')
  assert.ok(await page.locator('.mapboxgl-ctrl-attrib').isVisible(), 'the map notice is hidden')
  assert.ok(await page.locator('.mapboxgl-ctrl-logo').isVisible(), 'the map logo is hidden')
  await button(page, 'Yes, start drawing').click()
  for (const [x, y] of [[-150, 120], [-150, -120], [170, -120]]) await tap(page, x, y)
  assert.equal(await corners(page).count(), 3)
  const drawn = await total(page)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.waitForTimeout(900)
  assert.equal(await total(page), drawn)
  await shot(page, '4-drawn')
  await button(page, 'Finish drawing').click()
  await button(page, 'See in 3D').click()
  await page.waitForSelector('canvas[data-live]', { timeout: 60_000 })
  assert.equal(await page.locator('.mapboxgl-map').count(), 0, 'the map keeps running under the 3D')
  await page.waitForTimeout(3500)
  await shot(page, '5-3d')
  await button(page, 'Use this plan').click()
  // They came straight here, so the fence itself is still our example.
  await button(page, 'Use this example').click()
  await page.getByText('From your drawing on the map').waitFor()
  await button(page, 'Preview estimate request').click()
  await page.getByText('Sample request ready').waitFor()
  const kept = await page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }, document.cookie, location.href, history.state]))
  assert.doesNotMatch(kept, /sample way|82\.5|27\.7|live-map/i, 'a real place was stored')
  await button(page, 'See what the installer receives').click()
  await page.getByText(/^Drawn on a map/).waitFor()
  await page.waitForTimeout(500)
  await shot(page, '6-installer')
  assert.doesNotMatch(await page.getByRole('dialog').innerText(), /100 Sample|82\.5|27\.7/)
  assert.deepEqual([page.outside, page.broken], [[], []])
})

await test('late answers for an older address are dropped', async () => {
  const page = await open({ search: 'slow-first', map: 'ok' })
  await button(page, 'Find my home').click()
  await field(page).fill('100 Sam')
  await page.waitForTimeout(500)
  await field(page).fill('200 Fix')
  await page.getByRole('option', { name: /200 Fixture/ }).waitFor()
  await page.waitForTimeout(1600)
  assert.equal(await page.getByRole('option').count(), 1)
  assert.match(await page.getByRole('option').innerText(), /200 Fixture/)
})

await test('no result, no answer and an error all leave a way on', async () => {
  const page = await open({ search: 'ok', map: 'ok' })
  await button(page, 'Find my home').click()
  await field(page).fill('9999 Nowhere')
  await page.getByText(/No matching address/).waitFor()
  page.how.search = 'down'
  await field(page).fill('100 Sample')
  await page.getByText('The address search didn’t answer.').waitFor()
  page.how.search = 'ok'
  await button(page, 'Try again').click()
  await page.getByRole('option').waitFor()
  page.how.search = 'silent'
  await field(page).fill('100 Samples')
  await page.getByText('The address search didn’t answer.').waitFor({ timeout: 12_000 })
  await button(page, 'Try a sample yard instead').click()
  await button(page, 'Try a sample yard').click()
  await tap(page, -150, 0)
  assert.equal(await corners(page).count(), 1)
})

await test('another property clears the line, the history and nothing else', async () => {
  const page = await open()
  await find(page)
  await button(page, 'Yes, start drawing').click()
  for (const [x, y] of [[-150, 120], [-150, -120]]) await tap(page, x, y)
  const drawn = await total(page)
  await button(page, 'Change property').click()
  await button(page, 'Cancel').click()
  assert.equal(await total(page), drawn)
  await button(page, 'Change property').click()
  await button(page, 'Clear route and change property').click()
  await field(page).fill('200 Fix')
  await page.getByRole('option', { name: /200 Fixture/ }).click()
  await button(page, 'Yes, start drawing').click()
  assert.equal(await corners(page).count(), 0)
  await page.keyboard.press('Control+z')
  assert.equal(await corners(page).count(), 0, 'Undo brought a line from another property')
})

for (const map of ['down', 'no-tiles']) await test(`map ${map}: the line stays on a plain grid, never on the sample yard`, async () => {
  const page = await open({ search: 'ok', map })
  await find(page)
  await page.getByText('No map picture · 10 ft grid').waitFor({ timeout: 20_000 })
  await button(page, 'Yes, start drawing').click()
  for (const [x, y] of [[-150, 120], [-150, -120]]) await tap(page, x, y)
  assert.equal(await page.getByRole('application').locator('img').count(), 0)
  const drawn = await total(page)
  await shot(page, `7-map-${map}`)
  page.how.map = 'ok'
  await button(page, 'Try the map again').click()
  await page.getByText('Satellite map · your line is approximate').waitFor()
  await page.waitForTimeout(1500)
  assert.equal(await total(page), drawn)
  await button(page, 'Finish drawing').click()
  await button(page, 'See in 3D').click()
  await page.waitForSelector('canvas[data-live]', { timeout: 60_000 })
})

await test('phone', async () => {
  const page = await open({ search: 'ok', map: 'ok' }, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await shot(page, '8-phone-choice')
  await button(page, 'Find my home').click()
  await field(page).fill('100 Sam')
  await page.getByRole('option').waitFor()
  await shot(page, '9-phone-search')
  await page.getByRole('option').tap()
  await page.waitForTimeout(2500)
  await shot(page, '10-phone-house')
  await button(page, 'Yes, start drawing').click()
  const box = await page.getByRole('application').boundingBox()
  for (const [x, y] of [[0.25, 0.6], [0.25, 0.25], [0.75, 0.25]]) { await page.touchscreen.tap(box.x + box.width * x, box.y + box.height * y); await page.waitForTimeout(150) }
  assert.equal(await corners(page).count(), 3)
  await page.waitForTimeout(800)
  await shot(page, '11-phone-drawn')
})

await browser.close()
console.log(`\n${passed} passed${process.exitCode ? ', see the failures above' : ''}`)
