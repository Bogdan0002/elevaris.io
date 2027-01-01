// The way of a real contractor who only wants the designer next to his own website, in a real browser, on this computer:
// create, set up, confirm the mailbox, publish, get a request by email, bounce, try again, measure, own web address.
//   node scripts/fence-db.mjs start
//   node scripts/fence-db.mjs app 3241      (leave it running, it brings the test mailbox along)
//   node scripts/fence-standalone-check.mjs [folder for pictures]
// Nothing leaves the computer: emails go to scripts/fence-mailbox.mjs.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import http from 'node:http'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const SITE = process.env.FENCE_CHECK_URL ?? 'http://localhost:3241', BOX = 'http://127.0.0.1:3243', OPS = '/preview/configurators', DEMO = 'mangrove-line-fence-tampa-demo'
const folder = process.argv.slice(2).find((item) => !item.startsWith('--')) ?? '.preview-shots/fence-phase-4/standalone'
// --example leaves one company with a plain name behind, to look at. Only on a fresh copy.
const example = process.argv.includes('--example')
const run = Date.now().toString(36), company = example ? 'Oak Ridge Fence' : `Oak Ridge Fence ${run}`, slug = company.toLowerCase().replace(/ /g, '-'), office = `office-${run}@example.com`
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const ip = () => `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`
mkdirSync(folder, { recursive: true })
const failed = []
let passed = 0
async function step(name, body) {
  try { await body(); passed += 1; console.log(`ok    ${name}`) } catch (error) { failed.push(name); console.log(`FAIL  ${name}\n      ${String(error.message).split('\n').slice(0, 8).join('\n      ')}`); await page.screenshot({ path: join(folder, `fail-${failed.length}.png`) }).catch(() => {}); if (process.argv.includes('--stop')) { console.log('stopped'); process.exit(1) } }
}
const box = async () => (await (await fetch(`${BOX}/state`)).json()).filter((mail) => mail.to.includes(office))
const post = (path) => fetch(BOX + path, { method: 'POST', headers: { accept: 'application/json' }, redirect: 'manual' }).then((answer) => (answer.status === 303 ? null : answer.json()))
const until = async (what, fits) => { for (let i = 0; i < 40; i++) { const value = await what(); if (fits(value)) return value; await new Promise((done) => setTimeout(done, 250)) } throw new Error('Waited too long') }

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const from = (target) => { const address = ip(); return target.route(`${SITE}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-forwarded-for': address } })) }
const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, userAgent: UA, permissions: ['clipboard-read', 'clipboard-write'] }); await from(context)
const page = await context.newPage(); page.setDefaultTimeout(15_000)
const complaints = []
page.on('pageerror', (error) => complaints.push(error.message))
page.on('console', (message) => { if (message.type() === 'error' && !/React DevTools|Failed to load resource/.test(message.text())) complaints.push(message.text().slice(0, 300)) })
const visit = (path) => page.goto(SITE + path, { waitUntil: 'networkidle', timeout: 120_000 })
const shot = async (name) => {
  for (const [size, width, height] of [['desktop', 1366, 768], ['phone', 390, 844]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(250)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(wide <= 0, `${name} is ${wide}px too wide at ${size}`)
    await page.screenshot({ path: join(folder, `${name}-${size}.png`), fullPage: true })
  }
  await page.setViewportSize({ width: 1366, height: 768 })
}
await post('/next?what=clear')
// A server that has just started compiles on the first visit.
await visit('/preview/login'); await page.waitForTimeout(1500); complaints.length = 0
const save = async () => { await page.getByRole('button', { name: 'Save draft' }).click(); await page.getByRole('status').filter({ hasText: /^Draft saved/ }).waitFor() }
const launch = `${OPS}/${slug}/launch`

await step('create a company that only wants the designer', async () => {
  await visit(`/preview/login?next=${OPS}`); await page.locator('#password').fill('local-fence-test-login'); await page.getByRole('button', { name: 'Log in' }).click(); await page.waitForURL(SITE + OPS)
  await page.getByRole('button', { name: 'New configurator' }).click()
  await page.getByLabel('Company', { exact: true }).fill(company); await page.getByLabel('Area').fill('Pasco County, FL'); await page.getByRole('textbox', { name: /^Their own website/ }).fill('www.example.com')
  assert.equal(await page.getByRole('combobox', { name: /^What they get/ }).inputValue(), 'landing', 'the designer alone is the first choice')
  await page.getByText(`/design/${slug}`).waitFor(); await shot('create')
  await page.getByRole('button', { name: 'Create draft' }).click(); await page.waitForURL(`${SITE}${OPS}/${slug}`)
  assert.equal(await page.locator('#pages').getByRole('textbox', { name: /^Their own website/ }).inputValue(), 'https://www.example.com')
})
await step('settings: colors, products, email, and it can not go live before someone gets the requests', async () => {
  await page.locator('#look').getByLabel('Buttons, color code').fill('#7A3B1D')
  await page.locator('#products').getByRole('checkbox', { name: 'Horizontal' }).first().uncheck()
  await page.locator('#products').getByRole('button', { name: /Take out examples/ }).click()
  assert.equal(await page.locator('#pages').getByLabel('End of the address').count(), 2, 'the campaign for a style that is not offered is gone')
  await page.locator('#business').getByLabel('Mode').selectOption('live'); await page.locator('#business').getByLabel('Phone').fill('(813) 555-0100')
  await page.locator('#delivery').getByLabel('Email new requests to').fill(office)
  assert.equal(await page.locator('#delivery').getByLabel(/^CRM/).inputValue(), 'none')
  await save(); await shot('editor')
  await page.locator('#delivery').getByRole('button', { name: /Preview the email/ }).click(); await page.locator('#delivery iframe').waitFor(); await page.waitForTimeout(700)
  await page.locator('#delivery').screenshot({ path: join(folder, 'sandbox-email.png') })
  assert.equal((await box()).length, 0, 'the preview sends nothing')
  await page.getByRole('button', { name: 'Publish' }).click(); await page.getByRole('button', { name: 'Yes, publish' }).click(); await page.getByText('No email address has been confirmed with a code yet.').waitFor()
  assert.equal((await fetch(`${SITE}/design/${slug}`)).status, 404)
})
await step('confirm the mailbox with the code from the email', async () => {
  await visit(launch); await shot('setup-open')
  await page.getByRole('button', { name: 'Send a code' }).click(); await page.getByText('The code is on its way').waitFor()
  const [mail] = await until(box, (list) => list.length === 1), code = mail.subject.match(/^\d{6}/)[0]
  await page.getByLabel(`Code for ${office}`).fill(code === '000000' ? '000001' : '000000'); await page.getByRole('button', { name: 'Confirm', exact: true }).click(); await page.getByText('This code is not right.').waitFor()
  await page.getByLabel(`Code for ${office}`).fill(code); await page.getByRole('button', { name: 'Confirm', exact: true }).click(); await page.getByText(/^Confirmed .*20\d\d/).waitFor()
})
await step('publish, and only the landing page is public', async () => {
  await visit(`${OPS}/${slug}`); await page.getByRole('button', { name: 'Publish' }).click(); await page.getByRole('button', { name: 'Yes, publish' }).click(); await page.getByText('· Takes real requests').waitFor()
  assert.equal((await fetch(`${SITE}/design/${slug}`)).status, 200); assert.equal((await fetch(`${SITE}/design/${slug}/vinyl-privacy`)).status, 200)
  assert.equal((await fetch(`${SITE}/design/${slug}/horizontal-cedar`)).status, 404, 'not offered'); assert.equal((await fetch(`${SITE}/design/${slug}/a/b`)).status, 404)
  const other = await fetch(`${SITE}/f/${slug}?utm_source=google`, { redirect: 'manual' }); assert.equal(other.status, 307); assert.equal(other.headers.get('location'), `/design/${slug}?utm_source=google`)
  await visit(launch); await shot('setup-done'); assert.match(await page.locator('li', { hasText: /^CRM/ }).innerText(), /Optional/)
})
await step('links and buttons for their website', async () => {
  await page.getByLabel(/^Where will you put it/).fill('Google Ads'); await page.getByLabel('Open in a new tab').check()
  await page.locator('li', { hasText: 'Campaign: Design your vinyl fence' }).getByRole('button', { name: 'Copy button code' }).click()
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), `<a href="${SITE}/design/${slug}/vinyl-privacy?utm_source=google-ads" target="_blank" rel="noopener" aria-label="Try vinyl colors (opens in a new tab)">Try vinyl colors</a>`)
  await page.getByLabel('Open in a new tab').uncheck(); await page.locator('li', { hasText: 'Yard plan' }).getByRole('button', { name: 'Copy button code' }).click()
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), `<a href="${SITE}/design/${slug}?view=plan&amp;utm_source=google-ads">Plan your backyard</a>`)
})

// A browser of its own, because a page in the background only gets a frame now and then.
const guestIn = async (options = {}) => { const own = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), guest = await own.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: UA, ...options }); await from(guest); await guest.addInitScript(() => localStorage.setItem('fence-track-test', '1')); const home = await guest.newPage(); home.setDefaultTimeout(15_000); home.on('pageerror', (error) => complaints.push(`guest: ${error.message}`)); return { guest: { close: () => own.close(), storageState: () => guest.storageState() }, home } }
let number = ''
await step('a homeowner comes from an ad, changes the fence and sends it with only an email address', async () => {
  const { guest, home } = await guestIn()
  await home.goto(`${SITE}/design/${slug}/vinyl-privacy?utm_source=google&utm_campaign=vinyl-pasco&gclid=SHOULD-NOT-BE-KEPT`, { waitUntil: 'load' }); await home.waitForTimeout(1500)
  await home.getByRole('button', { name: 'Tan', exact: true }).first().click(); await home.waitForTimeout(500)
  await home.screenshot({ path: join(folder, 'homeowner-landing.png') })
  await home.getByRole('button', { name: /^(Request|Send)/ }).last().click()
  const dialog = home.getByRole('dialog'), field = (id) => dialog.locator(`#request-${id}`), send = dialog.locator('button[type=submit]')
  await dialog.waitFor(); assert.doesNotMatch(await dialog.innerText(), /\$\s?\d|simulated|sample|will call|within/i)
  await field('firstName').fill('Robin'); await field('zip').fill('33525'); await field('email').fill(`robin-${run}@example.com`)
  await send.dblclick(); await dialog.getByText('Request received').waitFor(); await home.waitForTimeout(500)
  const text = await dialog.innerText(); number = text.match(/F-[A-Z0-9]+/)[0]
  assert.doesNotMatch(text, /email (was|has been) sent|delivered|will get back/i)
  assert.equal(await dialog.getByRole('link', { name: /Back to the .* website/ }).getAttribute('href'), 'https://www.example.com')
  await home.screenshot({ path: join(folder, 'homeowner-received.png') })
  assert.doesNotMatch(home.url() + JSON.stringify(await guest.storageState()), /Robin|example\.com|33525|SHOULD-NOT/)
  await guest.close()
})
let first
await step('one email arrives, readable, with an answer address and no login', async () => {
  const mails = await until(async () => (await box()).slice(1), (list) => list.length >= 1); await page.waitForTimeout(1500)
  assert.equal((await box()).length, 2, 'the code and one request')
  ;[first] = mails
  assert.equal(first.subject, 'New fence request · 6 ft tan vinyl privacy · 33525'); assert.equal(first.reply_to, `robin-${run}@example.com`); assert.equal(first.from, 'Fence requests <requests@example.com>')
  assert.match(first.text, /Robin/); assert.doesNotMatch(first.text, /gclid|SHOULD-NOT|utm_/)
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } }); await phone.goto(`${BOX}/mail/${first.id}`); await phone.waitForTimeout(400); await phone.screenshot({ path: join(folder, 'email-phone.png'), fullPage: true })
  assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const links = await phone.locator('a').evaluateAll((list) => list.map((item) => item.href)); assert.ok(!links.some((href) => /robin|33525/i.test(href.replace(/^mailto:.*/, ''))), 'no person in an address')
  const project = links.find((href) => href.includes('/fence/shared/')), pdf = links.find((href) => href.includes('/api/fence/document'))
  const opened = await fetch(pdf); assert.equal(opened.status, 200); assert.equal(Buffer.from(await opened.arrayBuffer()).subarray(0, 5).toString(), '%PDF-'); assert.match(opened.headers.get('cache-control') ?? '', /no-store/)
  await phone.goto(project); await phone.getByRole('heading', { name: `Fence project ${number}` }).waitFor(); await phone.close()
})
await step('delivered, bounced and a repeated report', async () => {
  const see = async (text) => { await visit(`${OPS}/${slug}/requests`); await page.getByText(number).click(); await page.waitForURL(/requests\/[0-9a-f-]{36}/); await page.getByText(text, { exact: true }).waitFor() }
  await see('Accepted by the email service'); await page.getByText(/Google Ads or tagged Google link, page vinyl-privacy, campaign vinyl-pasco/).waitFor()
  assert.equal((await post(`/mail/${first.id}/delivered`)).result, '200 noted'); await see('Delivered')
  assert.equal((await post(`/mail/${first.id}/delivered?again`)).result, '200 repeat', 'the same message counts once')
  assert.equal((await post(`/mail/${first.id}/bounced`)).result, '200 noted'); await see('Bounced'); await shot('request-bounced')
  await visit(OPS); await page.locator('li', { hasText: slug.replace(/-/g, ' ').slice(0, 5) }).first().waitFor(); assert.match(await page.locator('li', { has: page.getByRole('link', { name: company, exact: true }) }).innerText(), /1 bounced/)
  await see('Bounced'); await page.getByRole('button', { name: 'Send again' }).click(); await page.getByRole('button', { name: 'Send it again' }).click(); await page.getByText('Accepted by the email service', { exact: true }).waitFor()
  const again = (await box()).filter((mail) => mail.subject === first.subject); assert.equal(again.length, 2, 'a person decided to send it once more')
})
await step('the email service is down: the homeowner is done, the email comes later, once', async () => {
  await post('/next?what=fault')
  const { guest, home } = await guestIn({ viewport: { width: 1366, height: 768 }, isMobile: false, hasTouch: false })
  await home.goto(`${SITE}/design/${slug}?utm_source=site`, { waitUntil: 'load' }); await home.waitForTimeout(1200)
  await home.getByRole('button', { name: 'Request an estimate' }).first().click()
  const dialog = home.getByRole('dialog'); await dialog.waitFor(); await dialog.getByRole('radio', { name: 'Call me' }).check()
  await dialog.locator('#request-firstName').fill('Kim'); await dialog.locator('#request-zip').fill('33602'); await dialog.locator('#request-phone').fill('(813) 555-0142')
  await dialog.locator('button[type=submit]').click(); await dialog.getByText('Request received').waitFor(); const mine = (await dialog.innerText()).match(/F-[A-Z0-9]+/)[0]; await guest.close()
  await visit(`${OPS}/${slug}/requests`); await page.getByText(mine).click(); await page.getByText('Waiting for the next try', { exact: true }).waitFor()
  assert.equal((await box()).length, 3)
  await page.getByRole('button', { name: 'Try now' }).click(); await page.getByText('Accepted by the email service', { exact: true }).waitFor()
  const mail = (await box()).at(-1); assert.match(mail.text, /\(813\) 555-0142/); assert.equal(mail.reply_to, undefined, 'without an email address nobody gets the answers'); assert.equal((await box()).length, 4)
  let code = 0; try { execFileSync(process.execPath, ['scripts/fence-deliver.mjs'], { env: { ...process.env, FENCE_SITE_URL: SITE, CRON_SECRET: 'wrong' }, stdio: 'pipe' }) } catch (error) { code = error.status; assert.doesNotMatch(String(error.stderr) + String(error.stdout), /wrong/) }
  assert.equal(code, 1, 'the timer needs the secret')
})
await step('what a browser sends can not change who gets it', async () => {
  const answer = await fetch(`${SITE}/api/fence/submit`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE, 'user-agent': UA, 'x-forwarded-for': ip() }, body: JSON.stringify({ slug, key: randomUUID(), website: '', to: 'thief@example.com', recipients: ['thief@example.com'], from: 'thief@example.com', request: { version: 2, mode: 'live', reference: 'F-000000', design: null, gates: [], yard: { lengthFt: null, lengthStatus: 'not-given', removal: null, timing: null, comments: '' }, plan: null, contact: { firstName: 'Max\r\nBcc: thief@example.com', lastName: '', zip: '33602', email: 'max@example.com', phone: '', address: '', method: 'email', marketing: false }, picture: null } }) })
  const body = await answer.json(); await new Promise((done) => setTimeout(done, 1500))
  const all = await (await fetch(`${BOX}/state`)).json()
  assert.ok(!all.some((mail) => JSON.stringify([mail.to, mail.from, mail.reply_to, mail.subject]).includes('thief')), JSON.stringify(body))
  // The demo refuses, whatever is sent.
  assert.equal((await fetch(`${SITE}/api/fence/submit`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE, 'user-agent': UA, 'x-forwarded-for': ip() }, body: JSON.stringify({ slug: DEMO, key: randomUUID(), website: '', mode: 'live', request: {} }) })).status, 403)
})
await step('statistics: by source, page and campaign, real and own visits apart', async () => {
  // A browser that is steered by a program counts as our own visit, so real ones are made up here.
  const send = (event, session, details, device) => fetch(`${SITE}/api/fence/event`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': UA, origin: SITE, 'x-forwarded-for': ip() }, body: JSON.stringify({ slug, event, id: randomUUID(), session, visitor: session, device, details }) })
  for (let i = 0; i < 6; i++) {
    const session = randomUUID(), details = i < 4 ? { source: 'google', page: 'vinyl-privacy', utm_campaign: 'vinyl-pasco' } : { source: 'main-site' }
    for (const event of ['landing_viewed', 'first_change', 'request_started'].slice(0, [1, 2, 3, 1, 2, 1][i])) assert.ok((await send(event, session, details, i % 2 ? 'phone' : 'desktop')).ok)
    if (i === 3) await send('phone_clicked', session, details, 'phone')
  }
  await visit(`${OPS}/${slug}/stats`); await shot('stats')
  const row = async (section, name) => (await page.locator('section', { has: page.getByRole('heading', { name: section, exact: true }) }).locator('tr', { hasText: name }).innerText()).replace(/\s+/g, ' ')
  const text = await row('Where visits came from', 'Google'); console.log(`      ${text}`); await page.getByText('Emails to the company').waitFor()
  assert.match(await row('By campaign page', 'vinyl-privacy'), /vinyl-privacy/); assert.match(await page.locator('main, body').first().innerText(), /A tap on the phone number is not a call/)
})
await step('their own web address: refused names, honest states, never switched on without proof', async () => {
  await visit(launch)
  const add = async (host) => { await page.getByLabel('New address').fill(host); await page.getByRole('button', { name: 'Add', exact: true }).click() }
  await add('example-fences.com'); await page.getByText(/Use a new name in front/).waitFor(); await add('www.example-fences.com'); await page.getByText(/usually belongs to their website/).waitFor()
  const host = `design.oak-${run}.com`; await add(host); await page.getByRole('heading', { name: host }).waitFor(); await page.getByText('Waiting for the DNS records').waitFor()
  await page.getByRole('button', { name: 'Check now' }).click(); await page.getByText('Copy the CNAME value from the hosting panel first.').waitFor()
  await page.getByLabel('CNAME value from the hosting panel').fill('d1d4fc829fe7bc7c.vercel-dns-017.com'); await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByRole('button', { name: 'Copy value' }).nth(1).waitFor()
  await page.getByRole('button', { name: 'Check now' }).click(); await page.getByText('Not working', { exact: true }).waitFor({ timeout: 30_000 }); await shot('domain')
  assert.equal(await page.getByRole('button', { name: 'Switch on' }).count(), 0)
  const answer = await new Promise((done, fail) => http.get({ host: '127.0.0.1', port: new URL(SITE).port, path: '/', headers: { host } }, (response) => { response.resume(); done(response) }).on('error', fail))
  assert.equal(answer.statusCode, 404, 'an address without proof shows nothing')
})
await step('no errors in the browser console', async () => { assert.deepEqual([...new Set(complaints)], []) })
await browser.close()
console.log(`\n${passed} ok, ${failed.length} failed${failed.length ? `: ${failed.join('; ')}` : ''}`)
process.exit(failed.length ? 1 : 0)
