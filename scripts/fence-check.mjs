// Walks the whole fence demo in a real browser and reports everything that is wrong.
// Needs a running server:  node scripts/fence-check.mjs [http://localhost:3210] [folder for screenshots]
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:3210'
const out = process.argv[3] ?? '.preview-shots/fence/shots/check'
const page_ = `${base}/p/mangrove-line-fence-tampa-demo`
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
  page.on('console', (message) => { if (message.type() === 'error' || /GL_INVALID/.test(message.text())) problems.push(`${message.type()}: ${message.text().slice(0, 240)}`) })
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (request.method() !== 'GET') problems.push(`${request.method()} ${url.href}`)
    // The site-wide stylesheet loads its own fonts from Google on every page. Nothing else may leave.
    else if (/^http/.test(url.protocol) && url.host !== new URL(base).host && !/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) problems.push(`outside request: ${url.href}`)
  })
  await page.goto(url)
  return page
}
const live = (page) => page.waitForSelector('canvas[data-live]', { timeout: 90_000 })
const button = (page, name) => page.getByRole('button', { name, exact: true })
const summary = (page) => page.locator('[class*="finish"] p[aria-live]').innerText().then((text) => text.replace(/\s+/g, ' '))
const inbox = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('fence-sample-inbox:v1:mangrove-line-fence-tampa-demo') ?? '[]'))
const settle = (page) => page.waitForTimeout(2600)
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` })
async function pick(page, group, label) {
  const tab = page.getByRole('button', { name: new RegExp(`^${group}: `) })
  if (await tab.isVisible()) await tab.click()
  await page.getByRole('radio', { name: label, exact: typeof label === 'string' }).check({ force: true })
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
    console.log(`FAIL  ${name}\n      ${String(error.message).split('\n').slice(0, 6).join('\n      ')}`)
    process.exitCode = 1
  }
}

for (const [size, options] of [['phone', phone], ['short', short], ['desktop', desktop]]) {
  await test(`${size}: designed request from homepage to installer view`, async () => {
    const page = await open(options, page_)
    assert.ok(await page.getByText('Fictional contractor · Interactive demo').isVisible())
    const cta = await button(page, 'Design my fence').filter({ visible: true }).last().boundingBox()
    const main = await page.locator('main [class*="hero"] button').first().boundingBox()
    assert.ok(main.y + main.height <= options.viewport.height && cta, 'the design button is below the first screen')
    await fits(page, 'homepage')
    await shot(page, `${size}-1-home`)
    await page.locator('main [class*="hero"] button').first().click()
    await live(page)
    await pick(page, 'Style', /Horizontal wood/)
    await pick(page, 'Height', '6 ft')
    assert.match(await summary(page), /Your fence 6 ft horizontal cedar, no gate/)
    await settle(page)
    await shot(page, `${size}-2-cedar`)
    await pick(page, 'Gate', /Walk gate/)
    await button(page, 'Open gate').click()
    await page.waitForTimeout(1300)
    await settle(page)
    await fits(page, 'designer')
    await shot(page, `${size}-3-gate-open`)
    await button(page, 'Get estimate').click()
    await page.getByLabel('I need help measuring').check({ force: true })
    await page.getByRole('radio', { name: 'Yes' }).check({ force: true })
    await page.waitForTimeout(1200)
    await shot(page, `${size}-4-estimate`)
    await button(page, 'Preview estimate request').evaluate((node) => { node.click(); node.click(); node.click() })
    await page.getByText('Sample request ready').waitFor()
    await shot(page, `${size}-5-sent`)
    const saved = await inbox(page)
    assert.equal(saved.length, 1, 'a double tap made a second request')
    const [request] = saved
    assert.deepEqual([request.version, request.mode, request.design.style.id, request.design.finish.id, request.design.heightFt, request.design.gate], [1, 'sample', 'horizontal-wood', 'cedar', 6, { type: 'walk', widthFt: 4 }])
    assert.deepEqual(request.yard, { lengthFt: null, lengthStatus: 'needs-measuring', removal: 'yes', timing: null })
    assert.equal(request.picture.kind, 'live')
    assert.ok(request.picture.src.startsWith('data:image/jpeg') && request.picture.src.length > 20_000)
    assert.doesNotMatch(JSON.stringify({ ...request, picture: null }), /camera|open|view/i)
    await button(page, 'See what the installer receives').click()
    assert.equal(await page.getByRole('dialog').getByRole('heading', { level: 2 }).innerText(), '6 ft horizontal cedar, 4 ft walk gate, needs measuring.')
    await page.waitForTimeout(500)
    await shot(page, `${size}-6-installer`)
    await button(page, 'Copy project summary').click()
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /6 ft horizontal cedar, 4 ft walk gate, needs measuring\.[\s\S]*Taylor, ZIP 33602/)

    // A new design leaves the first request alone.
    await button(page, 'Try another design').click()
    await live(page)
    assert.match(await summary(page), /Our example 6 ft white vinyl privacy, no gate/)
    await pick(page, 'Style', /aluminum/)
    await button(page, 'Get estimate').click()
    await page.getByLabel(/Approximate length/).fill('120')
    await button(page, 'Preview estimate request').click()
    await page.getByText('Sample request ready').waitFor()
    const both = await inbox(page)
    assert.equal(both.length, 2)
    assert.deepEqual(both[1], request)
    assert.equal(both[0].yard.lengthFt, 120)
    await button(page, 'See what the installer receives').click()
    await button(page, 'Reset demo').click()
    await page.getByRole('heading', { level: 1, name: 'See your fence before we build it.' }).waitFor()
    assert.equal((await inbox(page)).length, 0)
    await page.context().close()
  })
}

await test('quick estimate sends no design and no length', async () => {
  const page = await open(phone, page_)
  await button(page, 'Just get an estimate').first().click()
  await page.getByText('No style chosen yet.').waitFor()
  await page.waitForTimeout(400)
  await shot(page, 'quick-1-form')
  await button(page, 'Preview estimate request').click()
  const [request] = await inbox(page)
  assert.equal(request.design, null)
  assert.equal(request.picture, null)
  assert.deepEqual(request.yard, { lengthFt: null, lengthStatus: 'not-given', removal: null, timing: null })
  assert.equal(request.source.entry, 'quick-estimate')
  await button(page, 'See what the installer receives').click()
  await page.getByText('Style not decided, length not given.').waitFor()
  await page.waitForTimeout(400)
  await shot(page, 'quick-2-installer')
  await page.context().close()
})

await test('untouched example asks first', async () => {
  const page = await open(desktop, `${page_}?view=designer`)
  await live(page)
  await button(page, 'Get estimate').click()
  await page.getByText('Is this the look you want?').waitFor()
  await shot(page, 'example-question')
  await button(page, 'Help me choose').click()
  await page.getByText('No style chosen yet.').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.waitForFunction(() => document.activeElement.textContent === 'Get estimate', null, { timeout: 2000 }).catch(() => { throw new Error('focus did not return') })
  await button(page, 'Get estimate').click()
  await button(page, 'Use this example').click()
  await page.getByText('Your fence so far').waitFor()
  await page.context().close()
})

await test('length: bad numbers are refused, help measuring clears a typed one', async () => {
  const page = await open(phone, `${page_}?view=designer&v=1&style=vinyl-privacy&finish=sand&height=4&gate=walk`)
  await button(page, 'Get estimate').click()
  const field = page.getByLabel(/Approximate length/)
  for (const wrong of ['-20', '0', 'abc', '3', '99999']) {
    await field.fill(wrong)
    await button(page, 'Preview estimate request').click()
    assert.ok(await page.locator('#fence-length-error').isVisible(), `${wrong} was accepted`)
  }
  assert.equal((await inbox(page)).length, 0)
  await field.fill('80')
  await page.getByLabel('I need help measuring').check({ force: true })
  await page.getByLabel('I need help measuring').uncheck({ force: true })
  assert.equal(await field.inputValue(), '')
  await page.context().close()
})

await test('every style, finish, height and gate survives a copied link and the request', async () => {
  const styles = { 'vinyl-privacy': ['white', 'sand'], 'horizontal-wood': ['cedar', 'walnut'], 'flat-top-aluminum': ['black', 'bronze'] }
  const page = await open(desktop, `${page_}?view=designer`)
  for (const [style, finishes] of Object.entries(styles)) for (const finish of finishes) for (const height of [4, 6]) for (const gate of ['none', 'walk']) {
    await page.goto(`${page_}?view=designer&v=1&style=${style}&finish=${finish}&height=${height}&gate=${gate}`)
    await live(page)
    await button(page, 'Copy design link').click()
    await page.getByText('Link copied.').waitFor()
    const link = new URL(await page.evaluate(() => navigator.clipboard.readText()))
    assert.deepEqual(Object.fromEntries(link.searchParams), { view: 'designer', v: '1', style, finish, height: String(height), gate })
    await button(page, 'Get estimate').click()
    await button(page, 'Preview estimate request').click()
    const [request] = await inbox(page)
    assert.deepEqual([request.design.style.id, request.design.finish.id, request.design.heightFt, request.design.gate.type], [style, finish, height, gate])
  }
  await page.context().close()
})

await test('broken links fall back and can not switch on anything live', async () => {
  const page = await open(desktop, `${page_}?view=designer&v=1&style=vinyl-privacy&finish=purple&height=9&gate=double&mode=live&live=1`)
  await page.getByText('closest match').waitFor()
  assert.match(await summary(page), /6 ft white vinyl privacy, no gate/)
  await button(page, 'Get estimate').click()
  await button(page, 'Preview estimate request').click()
  assert.equal((await inbox(page))[0].mode, 'sample')
  await page.goto(`${page_}?view=designer&v=7&style=nope`)
  assert.match(await summary(page), /6 ft white vinyl privacy, no gate/)
  await page.context().close()
})

await test('style change resets the finish, keeps a picked height and can be undone', async () => {
  const page = await open(desktop, `${page_}?view=designer`)
  await pick(page, 'Finish', 'Sand')
  await pick(page, 'Style', /aluminum/)
  assert.match(await summary(page), /4 ft black flat-top aluminum/)
  await page.getByText('Finish set to black and height to 4 ft for this style.').waitFor()
  await button(page, 'Undo').click()
  assert.match(await summary(page), /6 ft sand vinyl privacy/)
  await pick(page, 'Height', '4 ft')
  await pick(page, 'Style', /Horizontal wood/)
  assert.match(await summary(page), /4 ft horizontal cedar/)
  await page.context().close()
})

await test('choices tapped while the 3D loads are in it when it appears', async () => {
  const page = await open(phone, `${page_}?view=designer`)
  await pick(page, 'Style', /aluminum/)
  await pick(page, 'Style', /Horizontal wood/)
  await pick(page, 'Finish', 'Walnut')
  await live(page)
  await settle(page)
  assert.match(await summary(page), /walnut/)
  await shot(page, 'fast-change-walnut')
  await page.context().close()
})

await test('privacy check changes only the height, then goes back', async () => {
  for (const [size, options] of [['desktop', desktop], ['phone', phone]]) {
    const page = await open(options, `${page_}?view=designer&v=1&style=vinyl-privacy&finish=white&height=6&gate=none`)
    await live(page)
    await button(page, 'Check privacy').click()
    await settle(page)
    await shot(page, `privacy-${size}-6ft`)
    await page.getByRole('group', { name: 'Privacy comparison' }).getByRole('button', { name: '4 ft' }).click()
    await settle(page)
    await shot(page, `privacy-${size}-4ft`)
    await button(page, 'Done').click()
    assert.match(await summary(page), /6 ft white vinyl privacy/)
    await page.context().close()
  }
})

await test('front, back and gate detail', async () => {
  const page = await open(desktop, `${page_}?view=designer&v=1&style=flat-top-aluminum&finish=black&height=4&gate=walk`)
  await live(page)
  for (const view of ['Front', 'Back', 'Gate detail']) {
    await button(page, view).click()
    await page.waitForTimeout(1900)
    await settle(page)
    await shot(page, `view-${view.toLowerCase().replace(' ', '-')}`)
  }
  await page.context().close()
})

await test('browser Back closes sheet, then designer, and keeps the design', async () => {
  const page = await open(phone, page_)
  await page.evaluate(() => window.scrollTo(0, 700))
  await page.getByRole('button', { name: /Try this style: Horizontal/ }).click()
  assert.match(await summary(page), /6 ft horizontal cedar/)
  await pick(page, 'Finish', 'Walnut')
  await pick(page, 'Height', '4 ft')
  await button(page, 'Get estimate').click()
  await page.getByText('Your fence so far').waitFor()
  await page.goBack()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  assert.match(await summary(page), /4 ft horizontal walnut/)
  await page.goBack()
  await page.getByRole('heading', { level: 1, name: /See your fence/ }).waitFor()
  assert.ok(await page.evaluate(() => window.scrollY) > 300, 'the page jumped to the top')
  await page.goForward()
  assert.match(await summary(page), /4 ft horizontal walnut/)
  await page.goto(page_)
  await page.locator('main [class*="hero"] button').first().click()
  assert.match(await summary(page), /Our example 6 ft white vinyl/)
  await page.context().close()
})

await test('without WebGL every choice still works and the picture matches', async () => {
  const page = await open(phone, `${page_}?view=designer`, () => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : get.call(this, type, ...rest) }
  })
  await page.getByText('Simplified view.').waitFor()
  problems.splice(0, problems.length, ...problems.filter((item) => !/WebGL/i.test(item)))
  await pick(page, 'Style', /aluminum/)
  await pick(page, 'Gate', /Walk gate/)
  assert.match(await page.locator('[class*="stage"] img').getAttribute('src'), /black-4-gate\.webp$/)
  await page.waitForTimeout(600)
  await shot(page, 'no-webgl')
  await button(page, 'Get estimate').click()
  await button(page, 'Preview estimate request').click()
  const [request] = await inbox(page)
  assert.deepEqual(request.picture, { src: '/fence/designs/black-4-gate.webp', kind: 'matching-render' })
  await page.context().close()
})

await test('lost graphics come back with the same design', async () => {
  const page = await open(desktop, `${page_}?view=designer&v=1&style=horizontal-wood&finish=walnut&height=4&gate=walk`)
  await live(page)
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas[data-live]')
    canvas.dataset.old = '1'
    canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
  })
  await page.waitForSelector('canvas[data-live]:not([data-old])', { timeout: 60_000 })
  assert.match(await summary(page), /4 ft horizontal walnut-stained wood, 4 ft walk gate/)
  await page.context().close()
})

await test('touch targets are at least 44 px and nothing is cut off', async () => {
  for (const options of [phone, short]) {
    const page = await open(options, `${page_}?view=designer&v=1&style=flat-top-aluminum&finish=bronze&height=6&gate=walk`)
    await live(page)
    for (const sheet of [false, true]) {
      if (sheet) await button(page, 'Get estimate').click()
      if (sheet) await page.waitForTimeout(500)
      const small = await page.evaluate((inSheet) => {
        const root = inSheet ? document.querySelector('[role=dialog]') : document.querySelector('[class*="designer"]')
        return [...root.querySelectorAll('button, label')].filter((node) => node.offsetParent && !node.closest('[class*="contact"]')).map((node) => ({ name: node.textContent.trim() || node.ariaLabel, box: node.getBoundingClientRect() }))
          .filter(({ box }) => box.height < 43.5 || box.width < 43.5 || box.left < -1 || box.right > innerWidth + 1 || (!inSheet && box.bottom > innerHeight + 1)).map(({ name, box }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)} at ${Math.round(box.left)},${Math.round(box.top)}`)
      }, sheet)
      assert.deepEqual(small, [])
    }
    await page.context().close()
  }
})

await test('keyboard only', async () => {
  const page = await open(desktop, `${page_}?view=designer`)
  await live(page)
  await page.getByRole('radio', { name: /Vinyl full privacy/ }).focus()
  await page.keyboard.press('ArrowDown')
  assert.match(await summary(page), /horizontal cedar/)
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement.closest('label')).outlineStyle)
  assert.equal(ring, 'solid', 'no visible focus')
  await page.locator('canvas').focus()
  await page.keyboard.press('ArrowRight')
  await button(page, 'Get estimate').focus()
  await page.keyboard.press('Enter')
  await page.getByText('Your fence so far').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.context().close()
})

await test('reduced motion opens the gate without swinging it', async () => {
  const page = await open({ ...phone, reducedMotion: 'reduce' }, page_)
  await page.getByRole('button', { name: 'Try a walk gate' }).click()
  await live(page)
  await button(page, 'Close gate').waitFor()
  await settle(page)
  await shot(page, 'walk-gate-entry')
  await page.context().close()
})

await browser.close()
console.log(`\n${passed.length} passed${process.exitCode ? ', see the failures above' : ''}`)
