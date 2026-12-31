// Walks through the Ops pages of the fence configurators in a real browser, against the throwaway database only.
//   node scripts/fence-db.mjs start
//   node scripts/fence-db.mjs app 3241      (leave it running)
//   node scripts/fence-ops-check.mjs [folder for pictures] [--no-public]
// --no-public leaves out the pages a homeowner sees, for when their files are being worked on.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import http from 'node:http'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const SITE = process.env.FENCE_CHECK_URL ?? 'http://localhost:3241', HOST = 'http://localhost:3242'
const withPublic = !process.argv.includes('--no-public')
const folder = process.argv.slice(2).find((item) => !item.startsWith('--')) ?? '.preview-shots/fence-phase-3/ops'
const OPS = '/preview/configurators', DEMO = 'mangrove-line-fence-tampa-demo'
const run = Date.now().toString(36), slug = `test-fence-${run}`
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const ip = () => `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`
mkdirSync(folder, { recursive: true })

const failed = []
let passed = 0
async function step(name, body) {
  try { await body(); passed += 1; console.log(`ok    ${name}`) } catch (error) { failed.push(name); console.log(`FAIL  ${name}\n      ${String(error.message).split('\n').slice(0, 6).join('\n      ')}`) }
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
/** Its own made-up address for every run, so the limits per caller don't add up over several runs. */
const from = (target) => { const address = ip(); return target.route(`${SITE}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-forwarded-for': address } })) }
const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, userAgent: UA })
await from(context)
await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: SITE })
const page = await context.newPage()
page.setDefaultTimeout(12_000)
const complaints = []
/** The chat widget of the Elevaris site is still loaded on company pages. Our own header stops it. Shown at the end. */
const widget = []
const watch = (target) => {
  target.on('pageerror', (error) => complaints.push(error.message))
  target.on('console', (message) => { if (message.type() === 'error' && !/React DevTools|Failed to load resource/.test(message.text())) (message.text().includes('widgets.leadconnectorhq.com/loader.js') ? widget : complaints).push(message.text().slice(0, 300)) })
}
watch(page)
/** Every server action the walk uses, to try them again without a login at the end. */
const actions = new Map()
page.on('request', (request) => { const id = request.headers()['next-action']; if (id) actions.set(id, { url: request.url(), body: request.postData() ?? '[]', type: request.headers()['content-type'] }) })

page.on('response', (response) => { if (response.status() >= 400) complaints.push(`${response.status()} ${new URL(response.url()).pathname}`) })

const visit = async (path) => { const response = await page.goto(SITE + path, { waitUntil: 'networkidle', timeout: 120_000 }); return response }
const shot = async (name, full = true) => {
  for (const [size, width, height] of [['desktop', 1366, 768], ['phone', 390, 844]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(250)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(wide <= 0, `${name} is ${wide}px too wide at ${size}`)
    await page.screenshot({ path: join(folder, `${name}-${size}.png`), fullPage: full })
  }
  await page.setViewportSize({ width: 1366, height: 768 })
}
const save = async () => { await page.getByRole('button', { name: 'Save draft' }).click(); await page.getByRole('status').filter({ hasText: /^Draft saved/ }).waitFor() }

const NOBODY = { 'user-agent': UA, 'x-forwarded-for': ip() }
const ONE = '00000000-0000-4000-8000-000000000000'
// A fault left over from another check would stop the first email. And a server that has just started compiles on the first visit.
await fetch('http://127.0.0.1:3243/next?what=clear', { method: 'POST', redirect: 'manual' })
await visit('/preview/login'); await visit('/preview/login')
await step('logged out: every page, the document and the timer are closed', async () => {
  for (const path of ['', `/${DEMO}`, `/${DEMO}/requests`, `/${DEMO}/requests/${ONE}`, `/${DEMO}/stats`, `/${DEMO}/versions`, `/${DEMO}/launch`, `/${DEMO}/draft`]) {
    const text = await (await fetch(`${SITE}${OPS}${path}`, { headers: NOBODY })).text()
    assert.ok(text.includes('Log in to open this page') || text.includes('id="password"'), path)
    assert.ok(!text.includes('Mangrove Line'), `${path} shows nothing about a company`)
  }
  assert.equal((await fetch(`${SITE}/api/fence/document?company=${DEMO}&lead=${ONE}`, { headers: NOBODY })).status, 401)
  assert.equal((await fetch(`${SITE}/api/fence/deliver`, { headers: NOBODY })).status, 401)
})

await step('log in and come back to the list', async () => {
  await visit(`/preview/login?next=${OPS}`)
  await page.locator('#password').fill('local-fence-test-login'); await page.getByRole('button', { name: 'Log in' }).click()
  await page.waitForURL(SITE + OPS); await page.getByRole('heading', { name: 'Configurators' }).waitFor()
  await page.getByRole('heading', { name: 'Mangrove Line Fence Co.' }).waitFor()
})
await step('create a company from a template', async () => {
  await page.getByRole('button', { name: 'New configurator' }).click()
  await page.getByLabel('Company', { exact: true }).fill(`Test Fence ${run}`); await page.getByLabel('Area').fill('Test County, FL'); await page.getByRole('combobox', { name: /^What they get/ }).selectOption('both')
  await page.getByRole('button', { name: 'Create draft' }).click(); await page.waitForURL(`${SITE}${OPS}/${slug}`)
  assert.equal((await fetch(`${SITE}/f/${slug}`, { headers: NOBODY })).status, 404, 'a draft is not public')
})
await step('problems show up in their place and stop publishing', async () => {
  await page.locator('#look').getByLabel('Text, color code').fill('#12')
  await page.locator('#look').getByText('Use a color like #115644').waitFor()
  assert.ok(await page.getByRole('button', { name: 'Publish' }).isDisabled())
  await page.locator('#look').getByLabel('Text, color code').fill('#0C302A')
  await page.locator('#products').getByRole('checkbox', { name: 'Horizontal' }).first().uncheck()
  await page.locator('#products').getByRole('button', { name: /Take out examples/ }).click()
  await page.locator('#products').getByRole('alert').waitFor({ state: 'detached' })
  await page.locator('#prices').getByLabel('Price mode').selectOption('instant-range')
  await page.locator('#prices').getByText('Prices are switched on, but there are no rates.').waitFor()
  await page.locator('#prices').getByLabel('Price mode').selectOption('request-only')
  await page.locator('#business').getByLabel('Mode').selectOption('live')
  await page.locator('#delivery').getByText('Choose where new requests go').waitFor()
})
await step('save, test the delivery with a stand-in, publish', async () => {
  await page.locator('#business').getByLabel('Phone').fill('(813) 555-0100')
  await page.locator('#delivery').getByLabel('Email new requests to').fill(`desk-${run}@example.com`)
  await page.locator('#delivery').getByLabel(/^CRM/).selectOption('leadconnector')
  await page.locator('#delivery').getByLabel('Name of the setting with the key').fill('FENCE_TEST_CRM')
  await page.locator('#delivery').getByLabel('Location ID').fill('loc'); await page.locator('#delivery').getByLabel('Pipeline ID').fill('pipe')
  await page.locator('#embed').getByLabel('Websites that may show it').fill(HOST)
  await save()
  await page.getByRole('button', { name: /run a test$/ }).click(); await page.locator('#delivery').getByText(/^\d+\. Done$/).nth(1).waitFor()
  await shot('editor')
  // The mailbox has to be confirmed first. The code is in the local test mailbox.
  await visit(`${OPS}/${slug}/launch`); await page.getByRole('button', { name: 'Send a code' }).click(); await page.getByText('The code is on its way').waitFor()
  const mail = (await (await fetch('http://127.0.0.1:3243/state')).json()).find((item) => item.to.includes(`desk-${run}@example.com`))
  await page.getByRole('textbox', { name: /^Code for/ }).fill(mail.subject.slice(0, 6)); await page.getByRole('button', { name: 'Confirm', exact: true }).click(); await page.getByText(/^Confirmed .*20\d\d/).waitFor()
  await visit(`${OPS}/${slug}`)
  await page.getByRole('button', { name: 'Publish' }).click(); await page.getByText('this page takes real requests').waitFor()
  await page.getByRole('button', { name: 'Yes, publish' }).click(); await page.getByText('· Takes real requests').waitFor()
})
await step('a second tab can not undo a newer save', async () => {
  const other = await context.newPage()
  await other.goto(`${SITE}${OPS}/${slug}`, { waitUntil: 'networkidle' })
  await page.locator('#look').getByLabel('Title', { exact: true }).first().fill('Second title'); await save()
  await other.locator('#look').getByLabel('Title', { exact: true }).first().fill('Older title'); await other.getByRole('button', { name: 'Save draft' }).click()
  await other.getByText('Someone saved a newer version').waitFor(); await other.close()
})

const contact = { firstName: 'Testina', lastName: 'Example', zip: '33602', email: 'testina@example.com', phone: '(813) 555-0188', address: '1 Example Way, Tampa', method: 'email', marketing: false }
const request = {
  version: 2, mode: 'live', reference: 'F-000000', design: { choice: { style: 'wood-dog-ear', finish: 'cedar', height: 6, cap: 'flat', light: 'none', topper: 'none', hardware: 'black', latch: 'lever' } },
  gates: [{ kind: 'walk', widthFt: 4, hinge: 'left', opens: 'in', slides: 'left', powered: false, position: { run: 'A–B', centerFt: 15 } }],
  yard: { lengthFt: 1, lengthStatus: 'drawn', removal: 'yes', timing: 'soon', comments: 'We have a dog.\nThe gate should close by itself.' },
  plan: { source: 'live-map', origin: 'drawn', closed: false, points: [{ eastFt: 0, northFt: 0 }, { eastFt: 0, northFt: 62 }, { eastFt: 84, northFt: 62 }, { eastFt: 84, northFt: 4 }], runs: [{ name: 'A–B' }, { name: 'B–C' }, { name: 'C–D' }], notes: [] }, contact, picture: null,
}
const submit = (body, headers = {}) => fetch(`${SITE}/api/fence/submit${body.query ?? ''}`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': UA, 'x-forwarded-for': ip(), origin: SITE, ...headers }, body: JSON.stringify(body) }).then(async (response) => ({ status: response.status, body: await response.json() }))
let reference = ''
await step('a double submission gives one request', async () => {
  const body = { slug, key: randomUUID(), website: '', request }
  const answers = await Promise.all([submit(body), submit(body)])
  assert.deepEqual(answers.map((answer) => answer.status), [200, 200], JSON.stringify(answers)); assert.equal(answers[0].body.reference, answers[1].body.reference)
  reference = answers[0].body.reference
  await visit(`${OPS}/${slug}/requests`); assert.equal(await page.getByText(reference).count(), 1)
})
await step('a demo can not be switched to live with the address', async () => {
  for (const query of ['?mode=live', '?view=designer&mode=live&demo=0']) assert.deepEqual([(await submit({ slug: DEMO, key: randomUUID(), website: '', request, query })).status], [403])
})
await step('inbox: search, stage filter, notes, owner', async () => {
  await page.getByRole('searchbox').fill('testina@'); await page.getByRole('button', { name: 'Search' }).click(); await page.waitForURL(/q=testina/)
  await page.getByText(reference).waitFor()
  await visit(`${OPS}/${slug}/requests?stage=won`); await page.getByText('Nothing matches this search.').waitFor()
  await visit(`${OPS}/${slug}/requests`); await shot('requests')
  await page.getByText(reference).click(); await page.getByRole('heading', { name: 'Testina Example' }).waitFor()
  await page.getByLabel('Stage').selectOption('contacted'); await page.getByRole('textbox', { name: 'Owner' }).fill('Sam'); await page.getByLabel('Notes').fill('Wants a visit on Tuesday')
  await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByText('Saved', { exact: true }).waitFor()
  await page.reload({ waitUntil: 'networkidle' }); assert.equal(await page.getByRole('textbox', { name: 'Owner' }).inputValue(), 'Sam'); assert.equal(await page.getByLabel('Stage').inputValue(), 'contacted')
})
let project = ''
await step('email goes out, the CRM stays off without its own switch and says why, the PDF opens', async () => {
  assert.equal(await page.getByText('Held back', { exact: true }).count(), 1); assert.equal(await page.getByText('Accepted by the email service', { exact: true }).count(), 1)
  await page.getByRole('button', { name: 'Try now' }).first().click(); await page.getByText('This way of sending is not switched on').first().waitFor()
  const href = await page.getByRole('link', { name: 'Open PDF' }).getAttribute('href')
  const pdf = await context.request.get(SITE + href); assert.equal(pdf.status(), 200); assert.equal((await pdf.body()).subarray(0, 5).toString(), '%PDF-')
  assert.equal((await fetch(SITE + href, { headers: NOBODY })).status, 401)
})
await step('private links: staff, homeowner, switched off', async () => {
  const guest = await browser.newContext({ viewport: { width: 1366, height: 768 }, userAgent: UA }); await from(guest); const view = await guest.newPage(); watch(view)
  for (const [audience, sees] of [['staff', true], ['customer', false]]) {
    await page.getByRole('combobox', { name: /^For/ }).selectOption(audience); await page.getByRole('button', { name: 'Make a link' }).click()
    await page.getByRole('button', { name: 'Copy link' }).waitFor()
    const path = await page.getByRole('link', { name: 'Open', exact: true }).getAttribute('href')
    const response = await view.goto(SITE + path, { waitUntil: 'networkidle' })
    assert.match(response.headers()['x-robots-tag'], /noindex/); assert.equal(response.headers()['referrer-policy'], 'no-referrer')
    await view.getByRole('heading', { name: `Fence project ${reference}` }).waitFor()
    assert.equal(await view.getByText('testina@example.com').count() > 0, sees); assert.equal((await view.content()).includes('1 Example Way'), sees, `address for ${audience}`)
    for (const [size, width] of [['desktop', 1366], ['phone', 390]]) { await view.setViewportSize({ width, height: 844 }); assert.ok(await view.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)); await view.screenshot({ path: join(folder, `shared-${audience}-${size}.png`), fullPage: true }) }
    if (audience === 'staff') project = path
    await page.getByRole('button', { name: 'Make a link' }).isEnabled(); await page.waitForTimeout(500)
  }
  await shot('request')
  for (let i = 0; i < 2; i++) { await page.locator('section', { hasText: 'Private links' }).getByRole('button', { name: 'Switch off' }).first().click(); await page.waitForTimeout(900) }
  await view.goto(SITE + project); await view.getByText('This link can’t be opened').waitFor(); await guest.close()
})
await step('a made-up request stays in its own list', async () => {
  await visit(`${OPS}/${DEMO}/requests?kind=walkthrough`); const before = await page.getByText(/^DEMO-/).count()
  await page.getByRole('button', { name: 'Add a made-up request' }).click(); await page.waitForFunction((count) => [...document.querySelectorAll('span')].filter((item) => /^DEMO-/.test(item.textContent)).length > count, before)
  await shot('walkthrough'); await page.getByText(/^DEMO-/).first().click(); await page.getByText('Made up, no real person').waitFor(); await shot('walkthrough-request')
  await visit(`${OPS}/${DEMO}/requests`); await page.getByText('No requests yet.').waitFor()
})
await step('statistics show a known funnel, and none of it for another kind of traffic', async () => {
  await visit(`${OPS}/${slug}/stats`); await page.getByText('No real visitors in these days.').waitFor(); await shot('stats-empty')
  const steps = ['homepage_viewed', 'designer_started', 'first_change', 'request_started']
  for (let i = 0; i < 8; i++) {
    const session = randomUUID()
    for (const event of steps.slice(0, [1, 1, 2, 3, 3, 3, 4, 4][i])) {
      const response = await fetch(`${SITE}/api/fence/event`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': UA, origin: SITE, 'x-forwarded-for': ip() }, body: JSON.stringify({ slug, event, id: randomUUID(), session, visitor: session, device: i % 2 ? 'phone' : 'desktop', details: { entry: 'home', address: '1 Example Way' } }) })
      assert.ok(response.status < 300, String(response.status))
    }
  }
  await submit({ slug, key: randomUUID(), website: '', request, visit: { session: randomUUID() } })
  await page.reload({ waitUntil: 'networkidle' })
  // Eight browsers from above and one that only sent. The first request came without a visit, like from someone who opted out.
  const funnel = page.locator('section', { hasText: 'From visit to request' }).locator('li')
  const counts = (await funnel.allInnerTexts()).map((text) => Number(/\n?(\d+)/.exec(text.replace(/^[^\d]+/, ''))?.[1]))
  assert.deepEqual(counts, [9, 6, 3, 1], 'visited, did something, opened the request, sent it')
  await page.getByText('Only 9 visits').waitFor(); await shot('stats')
  await visit(`${OPS}/${slug}/stats?traffic=internal`); await page.getByText('None of our own visits in these days.').waitFor()
})
await step('go back to an earlier version', async () => {
  await visit(`${OPS}/${slug}`); await page.locator('#look').getByLabel('Title', { exact: true }).first().fill('Third title'); await save()
  await page.getByRole('button', { name: 'Publish' }).click(); await page.getByRole('button', { name: 'Yes, publish' }).click(); await page.getByRole('status').filter({ hasText: /^(Published|Version \d+ is live)$/ }).waitFor()
  await visit(`${OPS}/${slug}/versions`); await page.getByRole('button', { name: 'Go back to this' }).nth(1).click(); await page.getByRole('button', { name: 'Go back', exact: true }).click()
  await page.getByText(/Back to version/).waitFor(); await shot('versions')
  assert.match(await page.locator('li', { hasText: 'Public now' }).innerText(), /Back to version/)
})
await step('duplicate, switch off and on', async () => {
  await visit(OPS); await shot('list')
  const card = page.locator('li', { has: page.getByRole('link', { name: `Test Fence ${run}` }) })
  await card.getByRole('button', { name: 'Copy first message' }).click(); assert.match(await page.evaluate(() => navigator.clipboard.readText()), new RegExp(`/design/${slug}`))
  await card.getByRole('button', { name: 'Duplicate' }).click(); await card.getByLabel('Name of the new company').fill(`Copy Fence ${run}`); await card.getByRole('button', { name: 'Copy to a new draft' }).click()
  await page.waitForURL(`${SITE}${OPS}/copy-fence-${run}`)
  assert.equal(await page.locator('#delivery').getByLabel('Email new requests to').inputValue(), ''); assert.equal(await page.locator('#business').getByLabel('Phone').inputValue(), '')
  await visit(`${OPS}/${slug}/versions`); await page.getByRole('button', { name: 'Switch off' }).click(); await page.getByRole('button', { name: 'Switch off' }).last().click(); await page.getByRole('button', { name: 'Switch on' }).waitFor()
  assert.equal((await submit({ slug, key: randomUUID(), website: '', request })).status, 403); assert.equal((await fetch(`${SITE}/f/${slug}`, { headers: NOBODY })).status, 404)
  await page.getByRole('button', { name: 'Switch on' }).click(); await page.getByRole('button', { name: 'Switch off' }).waitFor()
})
await step('logged out: every action used above is refused', async () => {
  assert.ok(actions.size >= 9, `only ${actions.size} actions seen`)
  for (const [id, { url, body, type }] of actions) {
    if (url.includes('/login')) continue
    const response = await fetch(url, { method: 'POST', headers: { ...NOBODY, 'next-action': id, 'content-type': type ?? 'text/plain;charset=UTF-8', accept: 'text/x-component', origin: SITE }, body })
    const text = await response.text(); assert.ok(text.includes('Please log in again'), `${url} answered ${response.status} ${text.slice(0, 200)}`)
  }
  console.log(`      ${actions.size - 1} actions`)
})

if (withPublic) {
  await step('public pages open: homepage, designer, planner, draft preview', async () => {
    for (const path of [`/f/${slug}`, `/f/${slug}?view=designer`, `/f/${slug}/plan`, `/f/${slug}?view=plan`, `/p/${DEMO}`, `/p/${DEMO}/plan`, `${OPS}/${slug}/draft`]) {
      const before = complaints.length, response = await page.goto(SITE + path, { waitUntil: 'load', timeout: 120_000 }); await page.waitForTimeout(1500)
      assert.equal(response.status(), 200, path); assert.deepEqual(complaints.slice(before), [], path)
      await page.screenshot({ path: join(folder, `public${path.replace(/\W+/g, '-').replace(run, '')}.png`) })
    }
  })
  await step('a homeowner fills in the real form on a phone: mistakes, no connection, double tap, then one request in Ops', async () => {
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: UA }); await from(phone); const home = await phone.newPage(); watch(home); home.setDefaultTimeout(12_000)
    const press = async (name) => { await home.getByRole('button', { name }).first().click(); await home.waitForTimeout(400) }
    await home.goto(`${SITE}/f/${slug}?view=plan`, { waitUntil: 'load' }); await home.waitForTimeout(1200)
    await press(/^Backyard/); await press('Adjust and use this route'); await home.getByText('Add a gate', { exact: true }).click(); await press(/walk gate/i); await press(/^Put it in/)
    await home.getByLabel(/^Feet from A/).fill('15'); await home.keyboard.press('Enter'); await press('Use this plan'); await press('Send my design')
    const dialog = home.getByRole('dialog'), send = dialog.locator('button[type=submit]'), field = (id) => dialog.locator(`#request-${id}`)
    const text = await dialog.innerText(); assert.doesNotMatch(text, /\$\s?\d|simulated|sample request/i)
    await send.click(); await home.waitForTimeout(400); assert.ok(await dialog.locator('[aria-invalid=true]').count() >= 2, 'empty fields are pointed out'); assert.ok(await home.evaluate(() => document.activeElement?.getAttribute('aria-invalid') === 'true'), 'the first one gets the focus')
    await field('firstName').fill('Testina'); await field('zip').fill('00000-1234'); await field('email').fill('not an address'); await send.click(); await home.waitForTimeout(400); assert.ok(await dialog.locator('[aria-invalid=true]').count() >= 1)
    await field('zip').fill('33602'); await field('email').fill(`homeowner-${run}@example.com`); await field('comments').fill('A long note. '.repeat(20))
    await home.route('**/api/fence/submit', (route) => route.abort()); await send.click(); await dialog.getByText(/^No connection/).waitFor(); assert.equal(await field('firstName').inputValue(), 'Testina'); await home.unroute('**/api/fence/submit')
    await send.dblclick(); await dialog.getByText('Request received').waitFor()
    const number = (await dialog.innerText()).match(/F-[A-Z0-9]+/)?.[0]; assert.ok(number, 'the homeowner gets a number'); await home.screenshot({ path: join(folder, 'homeowner-sent-phone.png') })
    assert.doesNotMatch(home.url() + JSON.stringify(await phone.storageState()), /Testina|example\.com|33602/)
    await phone.close()
    await visit(`${OPS}/${slug}/requests`); assert.equal(await page.getByText(number).count(), 1); await page.getByText(number).click(); await page.waitForURL(/requests\/[0-9a-f-]{36}/); await page.waitForTimeout(800)
    const lead = await page.locator('main').innerText(); for (const part of [/Testina/, /200 ft/, /196 ft/, /15 ft from/]) assert.match(lead, part)
    await shot('request-from-a-homeowner')
  })
  await step('a page view is counted once, as our own visit, and not at all when someone asked for that', async () => {
    // The browser tools can't read what sendBeacon sends, so the page writes it down before it goes out.
    const spy = () => { const real = navigator.sendBeacon.bind(navigator); window.beacons = []; navigator.sendBeacon = (url, blob) => { blob.text().then((text) => window.beacons.push(JSON.parse(text))); return real(url, blob) } }
    const beacons = (target) => target.evaluate(() => window.beacons)
    await page.addInitScript(spy)
    await visit(`/f/${slug}`); await page.waitForTimeout(800); assert.deepEqual(await beacons(page), [], 'nothing is counted on localhost without the switch')
    await page.evaluate(() => localStorage.setItem('fence-track-test', '1')); await visit(`/f/${slug}`); await page.waitForTimeout(1500)
    const sent = await beacons(page); assert.equal(sent.filter((item) => item.event === 'homepage_viewed').length, 1); assert.deepEqual(await context.cookies().then((list) => list.filter((item) => /fence/.test(item.name))), [])
    await visit(`${OPS}/${slug}/stats?traffic=internal`); await page.getByText(/^Only 1 visit\./).waitFor()
    const shy = await browser.newContext({ userAgent: UA }); await shy.addInitScript(() => { localStorage.setItem('fence-track-test', '1'); Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }) })
    await shy.addInitScript(spy); const quiet = await shy.newPage(); await quiet.goto(`${SITE}/f/${slug}`, { waitUntil: 'networkidle' }); await quiet.waitForTimeout(1000); assert.deepEqual(await beacons(quiet), []); await shy.close()
  })
  await step('embed: only on a listed website, grows with its content, ignores other senders', async () => {
    const server = http.createServer((incoming, outgoing) => {
      const name = new URL(incoming.url, HOST).searchParams.get('fence')
      outgoing.writeHead(200, { 'content-type': 'text/html' }); outgoing.end(`<!doctype html><meta name="viewport" content="width=device-width"><title>A contractor website</title><h1>Our website</h1><script async src="${SITE}/fence/embed.js" data-fence="${name}" data-title="Design your fence"></script><p>Text below</p>`)
    }).listen(3242)
    try {
      const guest = await browser.newPage({ viewport: { width: 1366, height: 768 }, userAgent: UA })
      const refused = []; guest.on('console', (message) => { if (/frame-ancestors/.test(message.text())) refused.push(message.text()) })
      await guest.goto(`${HOST}/?fence=${DEMO}`); await guest.locator('iframe').waitFor(); await guest.waitForTimeout(4000)
      assert.ok(refused.length, 'a website that is not listed gets nothing')
      await guest.goto(`${HOST}/?fence=${slug}`); const frame = guest.locator('iframe'); await frame.waitFor(); assert.equal(await frame.getAttribute('title'), 'Design your fence')
      // The designer fills its frame, so what matters is that it shows up, fits and stands still.
      await guest.frameLocator('iframe').getByRole('tab', { name: 'Fence', exact: true }).waitFor({ timeout: 60_000 }); await guest.waitForTimeout(1500)
      const heights = []; for (let i = 0; i < 5; i++) { heights.push(await frame.evaluate((item) => item.offsetHeight)); await guest.waitForTimeout(700) }
      assert.ok(Math.abs(heights[4] - heights[1]) < 12, `the height keeps moving: ${heights}`)
      await guest.evaluate(() => { window.postMessage({ type: 'elevaris-fence:height', height: 1999 }, '*') }); await guest.waitForTimeout(300)
      assert.notEqual(await frame.evaluate((item) => item.offsetHeight), 1999)
      await guest.screenshot({ path: join(folder, 'embed-desktop.png'), fullPage: true }); await guest.close()
    } finally { server.close() }
  })
}
await step('no errors in the browser console', async () => { assert.equal(complaints.length, 0, JSON.stringify([...new Set(complaints)])) })
await browser.close()
if (widget.length) console.log(`note  the chat widget was stopped by our header ${widget.length} times. ConditionalNavbar and AgencyChat should leave these pages out.`)
console.log(`\n${passed} ok, ${failed.length} failed${failed.length ? `: ${failed.join('; ')}` : ''}`)
process.exit(failed.length ? 1 : 0)
