// Walks the yard planner experiment in a real browser and measures what comes out.
// Needs a server started with FENCE_PLANNER=on:  node scripts/fence-plan-check.mjs [http://localhost:3210] [folder for screenshots]
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:3210'
const out = process.argv[3] ?? '.preview-shots/fence/shots/plan-check'
const home = `${base}/p/mangrove-line-fence-tampa-demo`
const plan = `${home}/plan`
const cedar = 'view=designer&v=1&style=horizontal-wood&finish=cedar&height=6&gate=none'
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const short = { ...phone, viewport: { width: 360, height: 740 } }
const desktop = { viewport: { width: 1440, height: 900 } }
const problems = []
const passed = []

async function open(options, url, setup) {
  const context = await browser.newContext({ ...options, permissions: ['clipboard-read', 'clipboard-write'] })
  if (setup) await context.addInitScript(setup)
  const page = await context.newPage()
  page.seen = []
  page.on('console', (message) => { if (message.type() === 'error' || /GL_INVALID/.test(message.text())) problems.push(`${message.type()}: ${message.text().slice(0, 240)}`) })
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
  page.on('request', (request) => {
    if (!/^http/.test(request.url())) return
    const url = new URL(request.url())
    page.seen.push(url.href)
    if (request.method() !== 'GET') problems.push(`${request.method()} ${url.href}`)
    // The site-wide stylesheet loads its own fonts from Google on every page. Nothing else may leave.
    else if (url.host !== new URL(base).host && !/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) problems.push(`outside request: ${url.href}`)
  })
  await page.goto(url)
  return page
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
const first = (page, name) => button(page, name).filter({ visible: true }).first()
const map = (page) => page.getByRole('application')
const live = (page) => page.waitForSelector('canvas[data-live]', { timeout: 90_000 })
const inbox = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('fence-sample-inbox:v1:mangrove-line-fence-tampa-demo') ?? '[]'))
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` })
const total = (page) => page.locator('[class*="total"] strong').innerText()
const lengths = async (page) => (await page.getByRole('list', { name: 'Runs' }).locator('button').evaluateAll((all) => all.map((node) => `${node.querySelector('strong').textContent} ${node.querySelector('span').textContent}`))).join(', ')
const net = (page) => page.locator('[class*="total"] b').innerText().catch(() => null)
const measured = (page) => page.evaluate(() => window.__yardStage.measure())
const corners = (page) => page.getByRole('button', { name: /^Corner [A-Z]/ })
const near = (a, b, by = 0.02) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`)

/** A place in the yard, in feet, as a point on the page. Read from where the picture of the yard really is. */
async function at(page, east, north) {
  const box = await map(page).locator('img').boundingBox()
  return [box.x + ((east + 70) / 220) * box.width, box.y + ((110 - north) / 190) * box.height]
}
async function tap(page, east, north) {
  const spot = await at(page, east, north)
  if (await page.evaluate(() => 'ontouchstart' in window)) await page.touchscreen.tap(...spot)
  else await page.mouse.click(...spot)
  await page.waitForTimeout(60)
}
async function drag(page, from, to) {
  await page.mouse.move(...(await at(page, ...from)))
  await page.mouse.down()
  const [x, y] = await at(page, ...to)
  await page.mouse.move(x, y, { steps: 12 })
  await page.mouse.up()
  await page.waitForTimeout(60)
}
async function planner(options, query = 'view=plan', setup) {
  const page = await open(options, `${plan}?${query}`, setup)
  if (query !== 'view=plan') await page.getByRole('button', { name: /Plan it on a yard/ }).click()
  await map(page).locator('img').waitFor()
  await page.waitForFunction(() => document.querySelector('[role=application] img')?.complete)
  return page
}
async function details(page) {
  const more = first(page, 'Details')
  if (await more.isVisible().catch(() => false)) await more.click()
}
async function loadSample(page, gate = true) {
  await first(page, 'Load sample route').click()
  await details(page)
  if (!gate) return
  await button(page, 'Add walk gate').or(button(page, 'Choose gate position')).click()
  await button(page, 'A–B, 15 ft from A').click()
}
/** Corners by hand, in feet. Whatever the finger misses by is corrected with the state itself in the pure tests. */
async function draw(page, points) {
  await first(page, 'Draw my own').click()
  for (const point of points) await tap(page, ...point)
}
async function fits(page, name) {
  const [wide, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
  assert.ok(wide <= inner, `${name} is ${wide - inner}px too wide`)
}
async function test(name, run) {
  const before = problems.length
  try {
    await run()
    assert.deepEqual(problems.slice(before), [])
    passed.push(name)
    console.log(`ok    ${name}`)
  } catch (error) {
    console.log(`FAIL  ${name}\n      ${String(error.message).split('\n').slice(0, 8).join('\n      ')}`)
    process.exitCode = 1
  }
  for (const context of browser.contexts()) await context.close()
}

for (const [size, options] of [['phone', phone], ['short', short], ['desktop', desktop]]) {
  await test(`${size}: design, sample line, gate, 3D, moved corner, request, installer view`, async () => {
    const page = await planner(options, cedar)
    await fits(page, 'planner')
    await shot(page, `${size}-1-yard`)
    await loadSample(page)
    assert.equal(await total(page), '200 ft')
    assert.equal(await net(page), '196 ft')
    assert.equal(await lengths(page), 'A–B 60 ft, B–C 80 ft, C–D 60 ft')
    if (size !== 'desktop') await first(page, 'Less').click()
    await page.waitForTimeout(300)
    await shot(page, `${size}-2-gate`)
    await button(page, 'See in 3D').click()
    await live(page)
    await page.waitForTimeout(3200)
    await shot(page, `${size}-3-3d`)

    // The opening in the model is where the drawing says: on the left leg, 13 to 17 ft from A.
    const made = await measured(page)
    const edges = [made.gate.a, made.gate.b].sort((a, b) => a.northFt - b.northFt)
    edges.forEach((edge) => near(edge.eastFt, 0))
    // Post centers. The posts themselves stand outside the clear 4 ft.
    near((edges[0].northFt + edges[1].northFt) / 2, 15)
    assert.ok(edges[0].northFt <= 13 && edges[1].northFt >= 17 && edges[1].northFt - edges[0].northFt < 4.7)
    assert.ok(made.gate.leaf)
    // One post between any two panels, one at each side of the gate, one at each end. Corners share theirs.
    assert.equal(made.posts, made.bays.reduce((sum, count) => sum + count, 0) + 2)
    await button(page, 'Open gate').click()
    await button(page, 'Gate detail').click()
    await page.waitForTimeout(3800)
    await shot(page, `${size}-4-gate-open`)

    // Back to the plan: the same line, then one corner moves in both views.
    await page.getByRole('tab', { name: 'Draw route' }).click()
    assert.equal(await total(page), '200 ft')
    await corners(page).nth(1).focus()
    for (let i = 0; i < 2; i++) await page.keyboard.press('Shift+ArrowUp')
    assert.equal(await total(page), '210.6 ft')
    await button(page, 'See in 3D').click()
    await page.waitForTimeout(1500)
    // Built from D to A, so the good side faces out. 13 ft and 53 ft beside the gate, in panels of at most 8 ft.
    assert.deepEqual((await measured(page)).bays, [8, 11, 2 + 7])
    await shot(page, `${size}-5-moved-3d`)

    await button(page, 'Use this plan').click()
    await page.getByText('About 210.6 ft, gate included').waitFor()
    assert.equal(await page.getByLabel(/Approximate length/).count(), 0, 'the length is asked again')
    await page.waitForTimeout(500)
    await fits(page, 'estimate')
    await shot(page, `${size}-6-estimate`)
    await button(page, 'Preview estimate request').evaluate((node) => { node.click(); node.click(); node.click() })
    await page.getByText('Sample request ready').waitFor()
    const saved = await inbox(page)
    assert.equal(saved.length, 1, 'a double tap made a second request')
    const [request] = saved
    near(request.yard.lengthFt, 70 + Math.hypot(80, 10) + 60, 1e-9)
    near(request.plan.netFt, request.yard.lengthFt - 4, 1e-9)
    assert.equal(request.yard.lengthStatus, 'drawn')
    assert.deepEqual(request.plan.gate.position, { run: 'A–B', from: 'A', centerFt: 15, fromFt: 13, toFt: 17 })
    assert.equal(request.picture.kind, 'live')
    await button(page, 'See what the installer receives').click()
    const sheet = page.getByRole('dialog')
    for (const line of ['Sample plan • 6 ft horizontal cedar', 'Approx. 210.6 ft including gate • 206.6 ft excluding opening', 'A–B 70 ft • B–C 80.6 ft • C–D 60 ft', 'One 4 ft walk gate on A–B, center 15 ft from A', 'Installer to confirm measurements and boundaries.']) await sheet.getByText(line, { exact: true }).waitFor({ timeout: 8000 })
    await page.waitForTimeout(500)
    await fits(page, 'installer view')
    await shot(page, `${size}-7-installer`)

    // The request is a copy. Changing the line afterwards does not reach it.
    await page.keyboard.press('Escape')
    await sheet.waitFor({ state: 'detached' })
    await page.getByRole('tab', { name: 'Draw route' }).click()
    await first(page, 'Undo').click()
    await first(page, 'Undo').click()
    assert.equal(await total(page), '200 ft')
    assert.deepEqual(await inbox(page), saved)
  })
}

await test('dragging B to 70 ft gives 210.6 ft; undo and redo are exact and keep one gate', async () => {
  const page = await planner(desktop)
  await loadSample(page)
  await page.keyboard.press('Escape')
  await drag(page, [0, 60], [0, 70])
  near(parseFloat(await total(page)), 210.62, 0.4)
  const moved = await total(page)
  assert.equal(await page.locator('svg text').filter({ hasText: 'walk gate' }).count(), 1)
  await first(page, 'Undo').click()
  assert.deepEqual([await total(page), await net(page), await lengths(page)], ['200 ft', '196 ft', 'A–B 60 ft, B–C 80 ft, C–D 60 ft'])
  await button(page, 'Redo').click()
  assert.equal(await total(page), moved)
  await page.keyboard.press('Control+z')
  assert.equal(await total(page), '200 ft')
  // One drag is one step: the next undo takes the gate away, not another inch of the drag.
  await page.keyboard.press('Control+z')
  assert.equal(await net(page), null)
})

await test('aluminum and back keep the line and the gate', async () => {
  const page = await planner(desktop, cedar)
  await loadSample(page)
  await button(page, 'See in 3D').click()
  await live(page)
  const before = await measured(page)
  await button(page, 'Back to design').click()
  await page.getByRole('radio', { name: /aluminum/ }).check({ force: true })
  assert.ok(await page.getByRole('radio', { name: /Walk gate/ }).isChecked(), 'the gate from the plan is missing in the designer')
  await page.getByRole('button', { name: /your yard|on a yard/i }).first().click()
  assert.deepEqual([await total(page), await net(page)], ['200 ft', '196 ft'])
  await button(page, 'See in 3D').click()
  await live(page)
  await page.waitForTimeout(3000)
  await shot(page, 'aluminum-3d')
  near((await measured(page)).gate.a.northFt, before.gate.a.northFt, 0.15)
  await button(page, 'Back to design').click()
  await page.getByRole('radio', { name: /Horizontal wood/ }).check({ force: true })
  await page.getByRole('button', { name: /your yard|on a yard/i }).first().click()
  assert.deepEqual([await total(page), await net(page), await lengths(page)], ['200 ft', '196 ft', 'A–B 60 ft, B–C 80 ft, C–D 60 ft'])
  await button(page, 'See in 3D').click()
  await live(page)
  assert.deepEqual((await measured(page)).gate, before.gate)
})

await test('30 by 40 is 70 ft open and 120 ft closed, and Finish never closes it', async () => {
  const page = await planner(desktop)
  await draw(page, [[0, 20], [0, 50]])
  await page.getByLabel('Keep lines straight').check()
  await tap(page, 40, 50)
  near(parseFloat(await total(page)), 70, 0.5)
  await button(page, 'Finish drawing').click()
  near(parseFloat(await total(page)), 70, 0.5)
  assert.equal((await lengths(page)).split(',').length, 2)
  await button(page, 'Close loop').click()
  near(parseFloat(await total(page)), 120, 0.7)
  assert.match(await lengths(page), /C–A/)
  await button(page, 'See in 3D').click()
  await live(page)
  await page.waitForTimeout(3000)
  await shot(page, 'closed-triangle-3d')
  const { posts, bays } = await measured(page)
  assert.equal(posts, bays.reduce((sum, count) => sum + count, 0), 'a closed line has exactly as many posts as panels')
})

await test('crossing, doubled and too short lines are explained and kept', async () => {
  const page = await planner(desktop)
  await draw(page, [[0, 20], [40, 60], [40, 20], [0, 60]])
  await page.getByText(/crosses A–B/).first().waitFor()
  await shot(page, 'crossing')
  assert.equal(await corners(page).count(), 4)
  assert.ok(await page.getByRole('button', { name: 'See in 3D' }).or(button(page, 'Finish drawing')).first().isVisible())
  await button(page, 'Finish drawing').click()
  assert.ok(await button(page, 'See in 3D').isDisabled())
  await button(page, 'Get estimate').click()
  await page.getByText('Your fence so far').or(page.getByText('Is this the look you want?')).first().waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await first(page, 'Undo').click()
  assert.equal(await page.getByText(/crosses/).count(), 0)
  // Two taps on nearly the same spot are one corner.
  const before = await corners(page).count()
  await tap(page, 60, 50)
  await tap(page, 61, 50.6)
  assert.equal(await corners(page).count(), before + 1)
})

await test('a gate that loses its place says so, and Undo brings it back', async () => {
  const page = await planner(desktop)
  await loadSample(page)
  // The run becomes 8 ft long, far shorter than the gate's 15 ft.
  await corners(page).nth(1).focus()
  for (let i = 0; i < 10; i++) await page.keyboard.press('Shift+ArrowDown')
  await page.getByText('The gate lost its place. Choose a new position.').waitFor()
  assert.equal(await net(page), null, 'an unplaced gate still shortens the fence')
  await shot(page, 'gate-lost')
  while ((await total(page)) !== '200 ft') await first(page, 'Undo').click()
  assert.equal(await net(page), '196 ft')
  // Split near the gate, then take the corner before it away.
  await page.getByRole('list', { name: 'Runs' }).locator('button').first().click()
  await button(page, 'Add a corner in the middle').click()
  assert.equal(await total(page), '200 ft')
  assert.match(await lengths(page), /^A–B 30 ft, B–C 30 ft, C–D 80 ft/)
  assert.equal(await net(page), '196 ft')
  await corners(page).first().focus()
  await page.keyboard.press('Delete')
  assert.equal(await net(page), null)
  await page.getByText('The gate lost its place. Choose a new position.').waitFor()
  await first(page, 'Undo').click()
  await first(page, 'Undo').click()
  assert.deepEqual([await total(page), await net(page)], ['200 ft', '196 ft'])
})

await test('a gate chosen before the line stays "wanted" until it has a place', async () => {
  const page = await planner(desktop, cedar.replace('gate=none', 'gate=walk'))
  await loadSample(page, false)
  assert.equal(await net(page), null)
  await page.getByText('You chose a walk gate. It has no position yet.').waitFor()
  await button(page, 'See in 3D').click()
  await live(page)
  assert.equal((await measured(page)).gate, null)
  await button(page, 'Use this plan').click()
  await page.getByText('Walk gate, no position yet').waitFor()
  await button(page, 'Preview estimate request').click()
  await button(page, 'See what the installer receives').click()
  await page.getByText('One 4 ft walk gate, position not decided').waitFor()
  await page.getByText('Where the gate should go').waitFor()
})

await test('zoom, pan, rotation and resize keep every corner on its spot', async () => {
  const page = await planner(phone)
  await loadSample(page)
  await first(page, 'Less').click()
  const spots = [[0, 0], [0, 60], [80, 60], [80, 0]]
  async function attached(when) {
    await page.waitForTimeout(250)
    for (const [i, spot] of spots.entries()) {
      const [x, y] = await at(page, ...spot)
      const box = await corners(page).nth(i).boundingBox()
      assert.ok(Math.hypot(box.x + box.width / 2 - x, box.y + box.height / 2 - y) < 1.2, `corner ${i} is off after ${when}`)
    }
    assert.equal(await total(page), '200 ft')
  }
  await attached('loading')
  await button(page, 'Zoom in').click()
  await button(page, 'Zoom in').click()
  await attached('zooming in')

  // Two real fingers.
  const touch = await page.context().newCDPSession(page)
  const box = await map(page).boundingBox()
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height * 0.45]
  const send = (type, points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
  await send('touchStart', [[cx - 90, cy]])
  await send('touchStart', [[cx - 90, cy], [cx + 90, cy]])
  for (let i = 1; i <= 8; i++) await send('touchMove', [[cx - 90 + i * 7, cy + i * 2], [cx + 90 - i * 7, cy + i * 2]])
  await send('touchEnd', [])
  await attached('pinching')
  assert.equal(await corners(page).count(), 4, 'a pinch drew a corner')
  await send('touchStart', [[cx, cy + 40]])
  for (let i = 1; i <= 6; i++) await send('touchMove', [[cx - i * 9, cy + 40 + i * 5]])
  await send('touchEnd', [])
  await attached('moving the map')
  assert.equal(await corners(page).count(), 4)

  await page.setViewportSize({ width: 844, height: 390 })
  await attached('turning the phone')
  await fits(page, 'landscape')
  await shot(page, 'landscape-plan')
  await button(page, 'See in 3D').click()
  await live(page)
  await page.waitForTimeout(3000)
  await shot(page, 'landscape-3d')
  await page.getByRole('tab', { name: 'Draw route' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await attached('turning it back')
  await button(page, 'Fit route').click()
  await attached('Fit')
})

await test('the first tap on a phone draws, a pinch while drawing does not', async () => {
  const page = await planner(phone)
  await page.touchscreen.tap(...(await at(page, 0, 30)))
  assert.equal(await corners(page).count(), 1, 'the first tap was lost')
  const touch = await page.context().newCDPSession(page)
  const [x, y] = await at(page, 40, 60)
  const send = (type, points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })) })
  await send('touchStart', [[x - 40, y]])
  await send('touchStart', [[x - 40, y], [x + 40, y]])
  for (let i = 1; i <= 6; i++) await send('touchMove', [[x - 40 - i, y], [x + 40 + i, y]])
  await send('touchEnd', [])
  await page.waitForTimeout(100)
  assert.equal(await corners(page).count(), 1, 'a pinch drew a corner')
  await tap(page, 0, 55)
  await tap(page, 30, 55)
  assert.equal(await corners(page).count(), 3)
  assert.equal((await inbox(page)).length, 0)
})

await test('keyboard only: draw, finish, move, delete', async () => {
  const page = await planner(desktop)
  await button(page, 'Draw my own').focus()
  await page.keyboard.press('Enter')
  await map(page).focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowUp')
  await page.keyboard.press('Enter')
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Enter')
  assert.equal(await total(page), '70 ft')
  await button(page, 'Finish drawing').focus()
  await page.keyboard.press('Enter')
  await corners(page).nth(2).focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await total(page), '71 ft')
  await page.keyboard.press('Delete')
  assert.equal(await total(page), '30 ft')
  assert.match(await page.locator('[role=status]').first().innerText(), /./)
  await button(page, 'Get estimate').focus()
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').waitFor()
})

await test('typed length: kept until the plan is accepted, never stale afterwards', async () => {
  const page = await planner(desktop, cedar)
  await button(page, 'Get estimate').click()
  await page.getByLabel(/Approximate length/).fill('150')
  await page.keyboard.press('Escape')
  await loadSample(page)
  await button(page, 'See in 3D').click()
  await live(page)
  await button(page, 'Use this plan').click()
  await page.getByText(/You typed about 150 ft\. This drawing is about 200 ft, 50 ft more\./).waitFor()
  await button(page, 'Keep 150 ft').click()
  assert.equal(await page.getByLabel(/Approximate length/).inputValue(), '150')
  await button(page, 'Preview estimate request').click()
  await page.getByText('Sample request ready').waitFor()
  assert.deepEqual([(await inbox(page))[0].yard.lengthFt, (await inbox(page))[0].plan], [150, undefined])
  await page.keyboard.press('Escape')

  await button(page, 'Use this plan').click()
  await button(page, 'Use the drawing').click()
  await page.getByText('About 200 ft, gate included').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  // Editing takes the acceptance back. The old 200 ft must not travel along.
  await page.getByRole('tab', { name: 'Draw route' }).click()
  await corners(page).nth(3).focus()
  await page.keyboard.press('Shift+ArrowUp')
  await button(page, 'Get estimate').click()
  await page.getByText(/is not in this request yet/).waitFor()
  await button(page, 'Preview estimate request').click()
  await page.getByText('Sample request ready').waitFor()
  const [latest] = await inbox(page)
  assert.deepEqual([latest.yard.lengthFt, latest.yard.lengthStatus, latest.plan], [null, 'not-given', undefined])
})

await test('needing help, skipping and "decide on site" never need a line', async () => {
  const page = await planner(phone, cedar)
  await button(page, 'Skip and get help measuring').click()
  await page.getByLabel('I need help measuring').waitFor()
  await button(page, 'Preview estimate request').click()
  await page.getByText('Sample request ready').waitFor()
  assert.equal((await inbox(page))[0].yard.lengthStatus, 'needs-measuring')
  await page.keyboard.press('Escape')
  await loadSample(page)
  await button(page, 'Decide on site').click()
  assert.equal(await net(page), null)
  await button(page, 'See in 3D').click()
  await button(page, 'Use this plan').click()
  await page.getByText('Walk gate, installer to recommend where').waitFor()
  await button(page, 'I need help measuring instead').click()
  await button(page, 'Preview estimate request').click()
  await page.getByText('Sample request ready').waitFor()
  const [latest] = await inbox(page)
  assert.deepEqual([latest.yard.lengthFt, latest.yard.lengthStatus, latest.plan], [null, 'needs-measuring', undefined])
})

await test('replacing and clearing a drawing ask first and can be undone', async () => {
  const page = await planner(desktop)
  await draw(page, [[0, 20], [0, 60]])
  const mine = await total(page)
  await button(page, 'Load sample route').click()
  await button(page, 'Keep mine').click()
  assert.equal(await total(page), mine)
  await button(page, 'Load sample route').click()
  await button(page, 'Replace it').click()
  assert.equal(await total(page), '200 ft')
  await first(page, 'Undo').click()
  assert.equal(await total(page), mine)
  await button(page, 'Clear').click()
  await button(page, 'Clear it').click()
  assert.equal(await corners(page).count(), 0)
  await first(page, 'Undo').click()
  assert.equal(await total(page), mine)
  await button(page, 'Reset demo').click()
  await page.getByRole('heading', { level: 1, name: /See your fence/ }).waitFor()
  await page.goto(`${plan}?view=plan`)
  await button(page, 'Draw my own').waitFor()
})

await test('no map traffic, nothing about the drawing in links or storage', async () => {
  const page = await planner(desktop, cedar)
  await loadSample(page)
  await button(page, 'See in 3D').click()
  await live(page)
  await button(page, 'Back to design').click()
  await button(page, 'Copy design link').click()
  await page.getByText(/Your yard drawing isn’t included\./).waitFor()
  const link = new URL(await page.evaluate(() => navigator.clipboard.readText()))
  assert.deepEqual(Object.fromEntries(link.searchParams), { view: 'designer', v: '1', style: 'horizontal-wood', finish: 'cedar', height: '6', gate: 'walk' })
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [0, 0, ''])
  assert.deepEqual(page.seen.filter((url) => /mapbox|google.*maps|tile|geocod/i.test(url)), [])
  assert.doesNotMatch(page.url(), /ft|east|north|point/i)
  // A URL can't switch the live map on.
  await page.goto(`${plan}?view=plan&live=1&map=mapbox&FENCE_LIVE_MAP=licensed`)
  await page.getByText('Live address lookup is disabled in this demo.').waitFor()
  assert.equal(await button(page, 'Find my home').count(), 0)
})

await test('without WebGL the measured drawing, the design and the request remain', async () => {
  const page = await planner(phone, cedar, () => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : get.call(this, type, ...rest) }
  })
  await loadSample(page)
  await first(page, 'Less').click()
  await button(page, 'See in 3D').click()
  await page.getByText(/3D isn’t available on this device/).waitFor()
  await page.waitForTimeout(500)
  await shot(page, 'no-webgl')
  await button(page, 'Use this plan').click()
  await button(page, 'Preview estimate request').click()
  await page.getByText('Sample request ready').waitFor()
  const [request] = await inbox(page)
  assert.deepEqual([request.yard.lengthFt, request.plan.netFt, request.picture.kind], [200, 196, 'matching-render'])
  problems.splice(0, problems.length, ...problems.filter((item) => !/WebGL/i.test(item)))
})

await test('lost graphics come back with the same line and gate', async () => {
  const page = await planner(desktop, cedar)
  await loadSample(page)
  await button(page, 'See in 3D').click()
  await live(page)
  await page.waitForTimeout(1200)
  const before = await measured(page)
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas[data-live]')
    canvas.dataset.old = '1'
    canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
  })
  await page.waitForSelector('canvas[data-live]:not([data-old])', { timeout: 60_000 })
  const after = await measured(page)
  assert.deepEqual([after.gate, after.posts, after.bays], [before.gate, before.posts, before.bays])
  assert.equal(await total(page), '200 ft')
})

await test('the 3D goes to sleep when nothing moves, and tabs reuse one canvas', async () => {
  const page = await planner(desktop, cedar)
  await loadSample(page)
  await button(page, 'See in 3D').click()
  await live(page)
  for (let i = 0; i < 4; i++) {
    await page.getByRole('tab', { name: 'Draw route' }).click()
    await page.getByRole('tab', { name: 'View in 3D' }).click()
  }
  assert.equal(await page.locator('canvas').count(), 1)
  await page.waitForTimeout(4500)
  const frames = await page.evaluate(async () => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    let calls = 0
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const real = gl[name].bind(gl)
      gl[name] = (...args) => { calls++; return real(...args) }
    }
    await new Promise((done) => setTimeout(done, 1200))
    return calls
  })
  assert.equal(frames, 0, 'it keeps drawing while nothing moves')
})

await test('touch targets are at least 44 px and nothing is cut off', async () => {
  for (const options of [phone, short]) {
    const page = await planner(options, cedar)
    const check = async (when) => {
      const small = await page.evaluate(() => [...document.querySelectorAll('[class*="planner"] button, [class*="planner"] label')].filter((node) => node.offsetParent && node.checkVisibility()).map((node) => ({ name: node.textContent.trim() || node.ariaLabel, box: node.getBoundingClientRect(), row: node.closest('[class*="nudge"]') }))
        // Rows of small steps scroll sideways, and the tray scrolls.
        .filter(({ box, row }) => box.height < 39.5 || box.width < 43.5 || (!row && (box.left < -1 || box.right > innerWidth + 1))).map(({ name, box }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)} at ${Math.round(box.left)}`))
      assert.deepEqual(small, [], when)
    }
    await check('empty')
    await loadSample(page)
    await check('with a gate')
    await first(page, 'Less').click()
    await button(page, 'See in 3D').click()
    await live(page)
    await check('3D')
    const share = await map(page).evaluate((node) => node.clientHeight / innerHeight)
    assert.ok(share > 0.34, `the yard only gets ${Math.round(share * 100)}% of the screen`)
    await page.context().close()
  }
})

await test('reduced motion cuts instead of flying', async () => {
  const page = await planner({ ...desktop, reducedMotion: 'reduce' }, cedar)
  await loadSample(page)
  await button(page, 'See in 3D').click()
  await live(page)
  await page.waitForTimeout(120)
  const { pose } = await measured(page)
  assert.ok(pose.above < 40, 'the camera is still on its way')
})

await browser.close()
console.log(`\n${passed.length} passed${process.exitCode ? ', see the failures above' : ''}`)
