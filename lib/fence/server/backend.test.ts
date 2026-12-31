import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { AsyncLocalStorage } from 'node:async_hooks'

/**
 * The server library and the API routes against the throwaway database. Run with: node scripts/fence-db.mjs test
 * Every request in here is made up, and no call can leave this machine.
 */
const API = 'http://127.0.0.1:55434'
if (process.env.SUPABASE_URL !== API) throw new Error('These tests only run against the local copy. Use: node scripts/fence-db.mjs test')
process.env.FENCE_DELIVERY = ''
process.env.FENCE_TEST_CRM = 'made-up-token'
process.env.FENCE_EMAIL_KEY = 'made-up-key'
process.env.FENCE_EMAIL_FROM = 'requests@example.com'
process.env.FENCE_EMAIL_WEBHOOK_SECRET = `whsec_${Buffer.from('made-up-signing-secret').toString('base64')}`
process.env.FENCE_CHANNELS = 'email,leadconnector'
const realFetch = globalThis.fetch
let blocked = 0
globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input)
  if (!url.startsWith(API)) { blocked += 1; throw new Error(`A test tried to reach ${new URL(url).host}`) }
  return realFetch(input, init)
}) as typeof fetch

Object.assign(globalThis, { AsyncLocalStorage })
const run = Date.now().toString(36)
let done = 0
async function test(name: string, body: () => Promise<void>) { await body(); done += 1; console.log(`ok  ${name}`) }

async function main() {
  const { db } = await import('./db')
  const { companyBySlug, createCompany, draftOf, published, publishVersion, restoreVersion, saveDraft, setDisabled, versionsOf } = await import('./store')
  const { copyOf, fromTemplate, withMode } = await import('./templates')
  const { deleteOldRequests, leadOf, leadsOf, saveWalkthrough, updateLead } = await import('./leads')
  const { attention, retryDelivery, runDeliveries, tryInSandbox } = await import('./delivery')
  const { confirmCode, sendCode, verifiedEmails } = await import('./recipients')
  const mailEvents = (await import('@/app/api/fence/mail-events/route')).POST
  const { createLink, linksOf, openLink, revokeLink } = await import('./tokens')
  const { takeUse } = await import('./usage')
  const { statsFor } = await import('./stats')
  const { walkthroughRequest } = await import('./leads')
  const { plainDesign, designQuery } = await import('../design')
  const { buildRequest, emptyYard } = await import('../request')
  const { mangroveLine } = await import('../business')
  const submit = (await import('@/app/api/fence/submit/route')).POST
  const event = (await import('@/app/api/fence/event/route')).POST
  const share = (await import('@/app/api/fence/share/route')).POST
  const document = (await import('@/app/api/fence/document/route')).GET
  const deliver = (await import('@/app/api/fence/deliver/route')).GET

  let caller = 0
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) => new Request(`http://localhost:3241${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:3241', host: 'localhost:3241', 'x-forwarded-for': `10.${Date.now() % 250}.${Math.floor(caller / 250)}.${caller++ % 250}`, 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537.36', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body),
  })

  // ---- Two companies with different catalogs -------------------------------------------------
  /** Reads the code out of the email, like someone at the company would. */
  async function confirm(company: { id: string; name: string }, email: string) {
    const made = await sendCode(company, email)
    assert.equal(made.sent, false, 'sending is off, so the code comes back as a preview')
    if (!made.sent) await confirmCode(company.id, email, /\d{6}/.exec(made.preview.subject)![0])
  }
  async function make(name: string, template: 'full' | 'small', change: (settings: ReturnType<typeof fromTemplate>) => void) {
    const company = await createCompany(fromTemplate(template, { name, slug: `${name.toLowerCase().replace(/\W+/g, '-')}-${run}`, area: 'Test County, FL' }))
    const settings = await draftOf(company)
    change(settings)
    settings.site = withMode(settings.site, settings.site.mode)
    const version = await saveDraft(company, settings)
    for (const email of settings.office.delivery.emails) await confirm(company, email)
    process.env.FENCE_DELIVERY = 'on'
    assert.deepEqual((await publishVersion(company, version.id)).problems, [])
    process.env.FENCE_DELIVERY = ''
    return (await companyBySlug(company.slug))!
  }
  const a = await make('Alder Fence', 'full', ({ site, office }) => { site.mode = 'live'; office.delivery = { emails: ['office@example.com'], crm: 'leadconnector', crmSecretName: 'FENCE_TEST_CRM', crmLocation: 'loc', crmPipeline: 'pipe', crmStage: null } })
  const b = await make('Birch Fence', 'small', ({ site, office }) => { site.mode = 'live'; office.delivery.emails = ['birch@example.com']; office.limits.requests = 2; office.limits.lotLookups = 3 })
  assert.equal(a.mode, 'live')

  const contact = { firstName: 'Test', lastName: 'Person', zip: '33602', email: 'test.person@example.com', phone: '(813) 555-0199', address: '1 Example Way' }
  type Site = Parameters<typeof buildRequest>[0]['business']
  const siteOf = async (slug: string) => { const site = await published(slug); assert.equal(site.state, 'open'); return (site as { settings: { site: Site } }).settings.site }
  const requestFor = async (slug: string, style = 'horizontal-wood' as Parameters<typeof plainDesign>[0], form = {}) => ({ ...buildRequest({ business: await siteOf(slug), design: plainDesign(style), form: { ...emptyYard, length: '120', contact, ...form }, picture: null }) })
  const send = async (body: unknown, headers?: Record<string, string>) => { const response = await submit(post('/api/fence/submit', body, headers)); return { status: response.status, body: await response.json() } }

  await test('two companies keep their own catalogs', async () => {
    const [one, two] = [await siteOf(a.slug), await siteOf(b.slug)]
    assert.ok(one.styles.includes('vinyl-privacy')); assert.ok(!two.styles.includes('vinyl-privacy'))
    const wrong = await send({ slug: b.slug, key: crypto.randomUUID(), website: '', request: await requestFor(a.slug, 'vinyl-privacy') })
    assert.equal(wrong.status, 400); assert.equal(wrong.body.code, 'invalid')
  })

  // ---- Submitting ----------------------------------------------------------------------------
  const key = crypto.randomUUID()
  let leadId = '', reference = ''
  await test('a double tap and a retry give one request and one reference', async () => {
    const body = { slug: a.slug, key, website: '', request: await requestFor(a.slug) }
    const answers = await Promise.all([send(body), send(body), send(body)])
    answers.push(await send(body))
    for (const answer of answers) { assert.equal(answer.status, 200, JSON.stringify(answer.body)); assert.equal(answer.body.ok, true) }
    assert.equal(new Set(answers.map((answer) => answer.body.reference)).size, 1)
    reference = answers[0].body.reference
    const { leads, total } = await leadsOf(a.id, { search: 'test.person@' })
    assert.equal(total, 1); leadId = leads[0].id
    assert.equal(leads[0].reference, reference)
    assert.equal(answers[0].body.delivery, 'saved', 'sending is off, so nothing is queued')
    assert.ok(!('estimate' in answers[0].body), 'request-only says nothing about a price')
    assert.deepEqual(leads[0].deliveries.map((job) => [job.channel, job.status]).sort(), [['email', 'held'], ['leadconnector', 'held']])
  })
  await test('lengths and labels come from the server, not from the browser', async () => {
    const good = await requestFor(a.slug)
    const plan = { source: 'live-map', origin: 'drawn', closed: false, points: [{ name: 'A', eastFt: 0, northFt: 0 }, { name: 'B', eastFt: 60, northFt: 0 }, { name: 'C', eastFt: 60, northFt: 80 }], runs: [{ name: 'A–B', lengthFt: 1 }, { name: 'B–C', lengthFt: 1 }], totalFt: 2, netFt: 2, notes: ['Check the pool'] }
    const lied = { ...good, reference: 'F-FAKE00', source: { company: 'Someone else', slug: b.slug, entry: 'designer' }, plan, yard: { ...good.yard, lengthFt: 2, lengthStatus: 'drawn' }, design: { ...good.design!, style: { id: 'horizontal-wood', label: '<script>alert(1)</script>' } } }
    const answer = await send({ slug: a.slug, key: crypto.randomUUID(), website: '', request: lied })
    assert.equal(answer.status, 200, JSON.stringify(answer.body))
    const saved = (await leadsOf(a.id, { search: answer.body.reference })).leads[0].request
    assert.equal(Math.round(saved.plan!.totalFt), 140); assert.equal(Math.round(saved.yard.lengthFt!), 140)
    assert.notEqual(saved.reference, 'F-FAKE00'); assert.equal(saved.source.slug, a.slug); assert.ok(!JSON.stringify(saved).includes('<script>'))
  })
  await test('a picture is only kept when it really is a small photo', async () => {
    const jpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]).toString('base64')}`
    for (const [src, kind] of [[jpeg, 'live'], ['data:image/svg+xml;base64,PHN2Zz4=', 'matching-render'], ['https://example.com/track.png', 'matching-render'], [`data:image/jpeg;base64,${Buffer.from('<script>').toString('base64')}`, 'matching-render']] as const) {
      const answer = await send({ slug: a.slug, key: crypto.randomUUID(), website: '', request: { ...(await requestFor(a.slug)), picture: { src, kind: 'live' } } })
      const { leads } = await leadsOf(a.id, { search: answer.body.reference })
      assert.equal((await leadOf(a.id, leads[0].id))!.picture?.kind, kind)
    }
  })
  await test('wrong contact details, a filled trap, a huge body and another website are refused', async () => {
    const good = await requestFor(a.slug), before = (await leadsOf(a.id)).total
    const wrong = await send({ slug: a.slug, key: crypto.randomUUID(), website: '', request: { ...good, contact: { ...good.contact, zip: '1', email: 'nope' } } })
    assert.deepEqual([wrong.status, Object.keys(wrong.body.fields).sort()], [400, ['email', 'zip']])
    assert.equal((await send({ slug: a.slug, key: crypto.randomUUID(), website: 'https://spam.example', request: good })).status, 200)
    assert.equal((await send({ slug: a.slug, key: crypto.randomUUID(), website: '', request: { ...good, padding: 'x'.repeat(1_000_000) } })).status, 400)
    assert.equal((await send({ slug: a.slug, key: crypto.randomUUID(), website: '', request: good }, { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' })).status, 400)
    assert.equal((await leadsOf(a.id)).total, before, 'none of them was saved')
  })
  await test('a company has a limit per day, and one caller has one per hour', async () => {
    const codes = []
    for (let i = 0; i < 3; i++) codes.push((await send({ slug: b.slug, key: crypto.randomUUID(), website: '', request: await requestFor(b.slug) })).status)
    assert.deepEqual(codes, [200, 200, 429])
    const same = { 'x-forwarded-for': `10.9.${Date.now() % 250}.7` }, tries = []
    for (let i = 0; i < 13; i++) tries.push((await send({ slug: 'no-such-company', key: crypto.randomUUID(), website: '', request: {} }, same)).status)
    assert.deepEqual([tries[11], tries[12]], [403, 429])
    assert.deepEqual(await Promise.all([1, 2, 3, 4, 5].map(() => takeUse(b.slug, 'lot'))).then((list) => list.filter(Boolean).length), 3)
  })
  await test('a demo takes no request, whatever the address or the body says', async () => {
    const request = { ...(await requestFor(a.slug)), mode: 'live' }
    for (const extra of [{}, { mode: 'live' }, { company: { mode: 'live' } }]) {
      const answer = await submit(post(`/api/fence/submit?mode=live`, { slug: mangroveLine.slug, key: crypto.randomUUID(), website: '', request, ...extra }))
      assert.deepEqual([answer.status, (await answer.json()).code], [403, 'closed'])
    }
    const demo = (await companyBySlug(mangroveLine.slug))!
    assert.equal((await leadsOf(demo.id)).total, 0)
    // Not even a saved version can turn the made-up company into a live one.
    const settings = await draftOf(demo)
    const version = await saveDraft(demo, { ...settings, site: { ...settings.site, mode: 'live' } })
    assert.equal((await draftOf((await companyBySlug(mangroveLine.slug))!)).site.mode, 'demo')
    assert.ok(version.number >= 1)
  })

  // ---- Tenants ---------------------------------------------------------------------------------
  await test('one company can not reach another by changing ids', async () => {
    assert.ok(await leadOf(a.id, leadId)); assert.equal(await leadOf(b.id, leadId), null)
    await assert.rejects(updateLead(b.id, leadId, { stage: 'lost' }))
    const job = (await leadOf(a.id, leadId))!.deliveries[0].id
    await assert.rejects(retryDelivery(b.id, leadId, job))
    await assert.rejects(createLink(b.id, leadId, 'staff', 7))
    const [first] = await versionsOf(a)
    await assert.rejects(publishVersion(b, first.id)); await assert.rejects(restoreVersion(b, first.id))
    assert.ok((await db.rpc('fence_publish', { p_configurator: b.id, p_version: first.id })).error, 'the database refuses it too')
    assert.ok((await db.from('fence_configurators').update({ published_id: first.id }).eq('id', b.id)).error)
    assert.equal((await leadsOf(b.id, { search: 'F-' })).leads.some((lead) => lead.id === leadId), false)
    assert.equal((await leadOf(a.id, leadId))!.stage, 'new')
  })
  await test('the public keys can not read or call anything', async () => {
    for (const table of ['fence_configurators', 'fence_versions', 'fence_leads', 'fence_deliveries', 'fence_tokens', 'fence_events', 'fence_usage', 'fence_recipients', 'fence_mail_events', 'fence_domains']) assert.ok([401, 403].includes((await realFetch(`${API}/rest/v1/${table}?limit=1`)).status), table)
    assert.ok([401, 403, 404].includes((await realFetch(`${API}/rest/v1/rpc/fence_use`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ p_configurator: a.id, p_provider: 'lot', p_amount: 1, p_limit: 5 }) })).status))
  })
  await test('a sent request and a saved version can not be changed', async () => {
    assert.ok((await db.from('fence_leads').update({ request: {} }).eq('id', leadId)).error)
    assert.ok((await db.from('fence_versions').update({ settings: {} }).eq('configurator_id', a.id)).error)
    await updateLead(a.id, leadId, { stage: 'contacted', notes: 'Called, wants a visit', owner: 'Sam' })
    const lead = (await leadOf(a.id, leadId))!
    assert.deepEqual([lead.stage, lead.owner], ['contacted', 'Sam'])
  })

  // ---- Delivery ----------------------------------------------------------------------------------
  /** A stand-in for the CRM and the email service that remembers what it made. */
  function stand() {
    const made = { contacts: new Map<string, string>(), opportunities: [] as { id: string; name: string; contactId: string }[], notes: [] as { contactId: string; body: string }[], mails: new Map<string, unknown>(), upserts: [] as Record<string, unknown>[] }
    let mode: 'down' | 'lost-answer' | 'up' = 'up'
    const send = (async (input: string, init: RequestInit = {}) => {
      const url = new URL(String(input)), body = init.body ? JSON.parse(String(init.body)) : {}
      if (mode === 'down') throw new TypeError('connection refused')
      if (url.host === 'api.resend.com') { made.mails.set((init.headers as Record<string, string>)['Idempotency-Key'], body); return Response.json({ id: 'mail' }) }
      assert.equal(url.host, 'services.leadconnectorhq.com')
      if (url.pathname === '/contacts/upsert') { made.upserts.push(body); const id = made.contacts.get(body.email) ?? `c${made.contacts.size + 1}`; made.contacts.set(body.email, id); return Response.json({ contact: { id } }) }
      if (url.pathname === '/opportunities/search') return Response.json({ opportunities: made.opportunities.filter((item) => item.contactId === url.searchParams.get('contact_id')) })
      if (url.pathname === '/opportunities/') { const item = { id: `o${made.opportunities.length + 1}`, name: body.name, contactId: body.contactId }; made.opportunities.push(item); if (mode === 'lost-answer') { mode = 'up'; return new Response('', { status: 502 }) } return Response.json({ opportunity: item }) }
      const contactId = url.pathname.split('/')[2]
      if (init.method === 'POST') { made.notes.push({ contactId, body: body.body }); return Response.json({ note: { id: 'n' } }) }
      return Response.json({ notes: made.notes.filter((note) => note.contactId === contactId) })
    }) as typeof fetch
    return { made, send, set: (next: typeof mode) => { mode = next } }
  }
  const crm = stand()
  const job = async (channel: string, id = leadId) => (await leadOf(a.id, id))!.deliveries.find((item) => item.channel === channel)!

  await test('nothing is sent while the switch is off', async () => {
    await runDeliveries({ leadId, send: crm.send })
    await retryDelivery(a.id, leadId, (await job('leadconnector')).id, crm.send)
    assert.equal((await job('leadconnector')).status, 'held')
    assert.equal(crm.made.upserts.length + crm.made.mails.size, 0)
  })
  await test('CRM down, then an answer that got lost, then a retry: exactly one contact and one opportunity', async () => {
    process.env.FENCE_DELIVERY = 'on'
    crm.set('down')
    await retryDelivery(a.id, leadId, (await job('leadconnector')).id, crm.send)
    let state = await job('leadconnector')
    assert.deepEqual([state.status, state.attempts, state.last_error], ['pending', 1, 'offline'])
    assert.ok(Date.parse(state.next_try_at) > Date.now() + 30_000, 'waits before the next try')
    await runDeliveries({ leadId, send: crm.send })
    assert.equal((await job('leadconnector')).attempts, 1, 'the timer leaves it alone until then')
    assert.ok(await leadOf(a.id, leadId), 'the request itself is safe')
    crm.set('lost-answer')
    await retryDelivery(a.id, leadId, state.id, crm.send)
    state = await job('leadconnector')
    assert.deepEqual([state.status, state.attempts, state.last_error], ['pending', 2, 'server'])
    assert.equal(crm.made.opportunities.length, 1, 'it was made, but we did not hear back')
    // Several people press the button while the timer runs too.
    await Promise.all([retryDelivery(a.id, leadId, state.id, crm.send), runDeliveries({ leadId, send: crm.send }), runDeliveries({ leadId, send: crm.send })])
    state = await job('leadconnector')
    assert.equal(state.status, 'sent'); assert.equal(state.provider_id, 'o1')
    assert.deepEqual([crm.made.contacts.size, crm.made.opportunities.length, crm.made.notes.length], [1, 1, 1])
    await assert.rejects(retryDelivery(a.id, leadId, state.id, crm.send), 'a sent job stays sent')
    assert.equal(crm.made.opportunities.length, 1)
  })
  await test('a second project of the same person gets its own opportunity and leaves the first alone', async () => {
    process.env.FENCE_DELIVERY = ''
    const answer = await send({ slug: a.slug, key: crypto.randomUUID(), website: '', request: await requestFor(a.slug, 'chain-link') })
    process.env.FENCE_DELIVERY = 'on'
    const second = (await leadsOf(a.id, { search: answer.body.reference })).leads[0]
    for (const item of second.deliveries) await retryDelivery(a.id, second.id, item.id, crm.send)
    assert.deepEqual([crm.made.contacts.size, crm.made.opportunities.length, crm.made.notes.length], [1, 2, 2])
    assert.ok(crm.made.opportunities[0].name.startsWith(reference)); assert.ok(crm.made.opportunities[1].name.startsWith(answer.body.reference))
    for (const sent of crm.made.upserts) assert.deepEqual(Object.keys(sent).sort(), ['email', 'firstName', 'lastName', 'locationId', 'phone', 'source'], 'no project and no address on the person')
    assert.equal(crm.made.mails.size, 1)
  })
  await test('a wrong key fails at once and waits for a person', async () => {
    const email = await job('email')
    await retryDelivery(a.id, leadId, email.id, (async () => new Response('secret details', { status: 401 })) as unknown as typeof fetch)
    const after = await job('email')
    assert.deepEqual([after.status, after.last_error], ['failed', 'not-allowed'])
    assert.equal((await retryDelivery(a.id, leadId, email.id, crm.send)).status, 'sent')
    process.env.FENCE_DELIVERY = ''
  })
  // ---- Email without a CRM -----------------------------------------------------------------------
  const m = await make('Maple Fence', 'full', ({ site, office }) => { site.mode = 'live'; office.delivery.emails = ['Office@maple.example'] })
  const ask = async (contactWith = {}, extra = {}) => {
    const answer = await send({ slug: m.slug, key: crypto.randomUUID(), website: '', request: await requestFor(m.slug, 'vinyl-privacy', { contact: { ...contact, ...contactWith } }), ...extra })
    assert.equal(answer.status, 200, JSON.stringify(answer.body))
    return (await leadsOf(m.id, { search: answer.body.reference })).leads[0]
  }
  const mailJob = async (id: string) => (await leadOf(m.id, id))!.deliveries.find((item) => item.channel === 'email')!
  type Sent = { key: string; body: { to: string[]; from: string; subject: string; html: string; text: string; reply_to?: string; attachments?: unknown[]; tags: { name: string; value: string }[] } }
  /** An email service that keeps keys like the real one does, and can lose an answer on the way. */
  function post2(status: (n: number) => number | 'lost' = () => 200) {
    const sent: Sent[] = [], calls: string[] = []
    const fetcher = (async (url: string, init: RequestInit) => {
      assert.equal(new URL(url).host, 'api.resend.com')
      const key = (init.headers as Record<string, string>)['Idempotency-Key'], answer = status(calls.push(key))
      if (typeof answer === 'number' && answer !== 200) return new Response('{"name":"made-up"}', { status: answer })
      let at = sent.findIndex((mail) => mail.key === key)
      if (at < 0) at = sent.push({ key, body: JSON.parse(String(init.body)) }) - 1
      if (answer === 'lost') throw Object.assign(new Error('late'), { name: 'TimeoutError' })
      return Response.json({ id: `mail-${key.slice(0, 8)}-${at}` })
    }) as unknown as typeof fetch
    return { sent, calls, fetcher }
  }
  const age = (id: string, patch: object) => db.from('fence_deliveries').update(patch).eq('id', id)
  await test('switching on leaves old requests alone, and each can be sent by hand', async () => {
    const old = [await ask(), await ask()], mail = post2()
    assert.deepEqual([old[0].deliveries[0].status, old[0].deliveries[0].last_error], ['held', 'delivery-off'])
    process.env.FENCE_DELIVERY = 'on'
    await runDeliveries({ send: mail.fetcher, most: 50 })
    for (const lead of old) assert.equal((await mailJob(lead.id)).status, 'held')
    assert.equal(mail.sent.length, 0)
    assert.equal((await retryDelivery(m.id, old[0].id, (await mailJob(old[0].id)).id, mail.fetcher)).status, 'sent')
    assert.equal(mail.sent.length, 1)
    const { body } = mail.sent[0]
    assert.deepEqual(body.to, ['office@maple.example']); assert.equal(body.from, 'requests@example.com'); assert.equal(body.reply_to, contact.email)
    assert.match(body.subject, /^New fence request · 6 ft white vinyl privacy · 33602$/)
    assert.ok(body.html.includes('/api/fence/document?token=')); assert.ok(body.text.includes('/fence/shared/')); assert.ok(!body.html.includes('undefined'))
  })
  await test('email on never means CRM on, and an unknown address gets nothing', async () => {
    process.env.FENCE_CHANNELS = ''
    delete process.env.FENCE_CHANNELS
    const { waitsFor } = await import('./readiness')
    const settings = await draftOf(a), verified = await verifiedEmails(a.id, settings.office.delivery.emails)
    assert.equal(waitsFor('email', settings, verified), null)
    for (const channel of ['leadconnector', 'webhook', 'estimate-email'] as const) assert.equal(waitsFor(channel, settings, verified), 'channel-off')
    assert.equal(waitsFor('email', settings, []), 'recipient-open')
    assert.deepEqual(await verifiedEmails(b.id, ['office@maple.example']), [], 'confirmed for one company is not confirmed for another')
    process.env.FENCE_CHANNELS = 'email,leadconnector'
  })
  await test('a homeowner can choose neither the recipient nor the sender', async () => {
    process.env.FENCE_DELIVERY = ''
    const lead = await ask({}, { to: 'evil@example.com', emails: ['evil@example.com'], from: 'evil@example.com', office: { delivery: { emails: ['evil@example.com'] } } }), mail = post2()
    process.env.FENCE_DELIVERY = 'on'
    await retryDelivery(m.id, lead.id, (await mailJob(lead.id)).id, mail.fetcher)
    assert.ok(!JSON.stringify(mail.sent).includes('evil@'))
  })
  await test('a lost answer is tried again with the same key and gives one email', async () => {
    process.env.FENCE_DELIVERY = ''
    const lead = await ask(), mail = post2((n) => (n === 1 ? 'lost' : 200))
    process.env.FENCE_DELIVERY = 'on'
    const job = await mailJob(lead.id)
    assert.equal((await retryDelivery(m.id, lead.id, job.id, mail.fetcher)).last_error, 'timeout')
    await age(job.id, { next_try_at: new Date().toISOString() })
    await Promise.all([1, 2, 3].map(() => runDeliveries({ leadId: lead.id, send: mail.fetcher })))
    assert.equal((await mailJob(lead.id)).status, 'sent')
    assert.equal(mail.sent.length, 1); assert.equal(new Set(mail.calls).size, 1)
  })
  await test('when it is too late to ask, a person decides', async () => {
    process.env.FENCE_DELIVERY = ''
    const lead = await ask(), mail = post2((n) => (n === 1 ? 'lost' : 200))
    process.env.FENCE_DELIVERY = 'on'
    const job = await mailJob(lead.id)
    await retryDelivery(m.id, lead.id, job.id, mail.fetcher)
    await age(job.id, { next_try_at: new Date().toISOString(), first_try_at: new Date(Date.now() - 25 * 3_600_000).toISOString() })
    await runDeliveries({ leadId: lead.id, send: mail.fetcher })
    assert.deepEqual([(await mailJob(lead.id)).status, (await mailJob(lead.id)).last_error, mail.calls.length], ['failed', 'maybe-sent', 1])
    await assert.rejects(retryDelivery(m.id, lead.id, job.id, mail.fetcher), /may have arrived/)
    assert.equal((await retryDelivery(m.id, lead.id, job.id, mail.fetcher, true)).status, 'sent')
  })
  await test('it gives up after the last try and shows up for us', async () => {
    process.env.FENCE_DELIVERY = ''
    const lead = await ask(), mail = post2(() => 503), before = (await attention(m.id)).failed
    process.env.FENCE_DELIVERY = 'on'
    const job = await mailJob(lead.id)
    await retryDelivery(m.id, lead.id, job.id, mail.fetcher)
    for (let i = 0; i < 9; i += 1) { await age(job.id, { next_try_at: new Date(Date.now() - 1000).toISOString() }); await runDeliveries({ leadId: lead.id, send: mail.fetcher }) }
    assert.deepEqual([(await mailJob(lead.id)).status, mail.calls.length, mail.sent.length], ['failed', 6, 0])
    assert.equal((await attention(m.id)).failed, before + 1); assert.equal((await attention(b.id)).failed, 0)
  })
  const signed = (id: string, event: object, options: { secret?: string; at?: number } = {}) => {
    const body = JSON.stringify(event), time = String(Math.floor((options.at ?? Date.now()) / 1000))
    const signature = createHmac('sha256', options.secret ?? 'made-up-signing-secret').update(`${id}.${time}.${body}`).digest('base64')
    return new Request('http://localhost:3241/api/fence/mail-events', { method: 'POST', headers: { 'svix-id': id, 'svix-timestamp': time, 'svix-signature': `v1,AAAA v1,${signature}` }, body })
  }
  await test('only signed messages of the provider count, once each, and never backwards', async () => {
    process.env.FENCE_DELIVERY = ''
    const lead = await ask(), mail = post2()
    process.env.FENCE_DELIVERY = 'on'
    const job = await mailJob(lead.id)
    await retryDelivery(m.id, lead.id, job.id, mail.fetcher)
    const { provider_id } = await mailJob(lead.id)
    const say = (type: string) => ({ type, created_at: new Date().toISOString(), data: { email_id: provider_id, to: ['office@maple.example'], tags: { job: job.id } } })
    assert.equal((await mailEvents(signed('msg_wrong_secret', say('email.bounced'), { secret: 'other' }))).status, 401)
    assert.equal((await mailEvents(signed('msg_copied_later', say('email.bounced'), { at: Date.now() - 600_000 }))).status, 401)
    assert.equal((await mailJob(lead.id)).outcome, null)
    const result = async (request: Request) => (await (await mailEvents(request)).json()).result
    assert.equal(await result(signed(`msg_${run}_1`, say('email.delivered'))), 'noted'); assert.equal((await mailJob(lead.id)).outcome, 'delivered')
    assert.equal(await result(signed(`msg_${run}_1`, say('email.bounced'))), 'repeat'); assert.equal((await mailJob(lead.id)).outcome, 'delivered')
    assert.equal(await result(signed(`msg_${run}_2`, say('email.delivery_delayed'))), 'noted'); assert.equal((await mailJob(lead.id)).outcome, 'delivered', 'a late message does not undo it')
    assert.equal(await result(signed(`msg_${run}_3`, say('email.opened'))), 'ignored', 'nobody is watched while reading')
    assert.equal(await result(signed(`msg_${run}_4`, { ...say('email.bounced'), data: { email_id: 'someone-else', tags: { job: job.id } } })), 'unknown', 'a foreign email can not touch this one')
    assert.equal(await result(signed(`msg_${run}_5`, say('email.bounced'))), 'noted')
    assert.equal((await mailJob(lead.id)).outcome, 'bounced'); assert.equal((await attention(m.id)).bounced, 1)
    await assert.rejects(retryDelivery(m.id, lead.id, job.id, mail.fetcher), /bounced/)
    assert.equal((await retryDelivery(m.id, lead.id, job.id, mail.fetcher, true)).status, 'sent')
    process.env.FENCE_DELIVERY = ''
  })
  await test('a code is needed for an address, and guessing does not work', async () => {
    const made = await sendCode(b, 'new@birch.example')
    assert.equal(made.sent, false)
    const code = made.sent ? '' : /\d{6}/.exec(made.preview.subject)![0], wrong = code === '000000' ? '000001' : '000000'
    await assert.rejects(sendCode(b, 'new@birch.example'), /minute/)
    await assert.rejects(confirmCode(a.id, 'new@birch.example', code), /no code/)
    for (let i = 0; i < 5; i += 1) await assert.rejects(confirmCode(b.id, 'new@birch.example', wrong))
    await assert.rejects(confirmCode(b.id, 'new@birch.example', code), /Too many/)
    assert.deepEqual(await verifiedEmails(b.id, ['new@birch.example']), [])
    await assert.rejects(sendCode(b, 'a@b.example\r\nBcc: c@d.example'), /complete/)
  })
  await test('nobody goes live before a request can reach someone', async () => {
    const company = await createCompany(fromTemplate('small', { name: 'Early Fence', slug: `early-${run}`, area: 'Test County, FL' })), settings = await draftOf(company)
    settings.site = withMode({ ...settings.site, mode: 'live' }, 'live'); settings.office.delivery.emails = ['early@example.com']
    const version = await saveDraft(company, settings)
    assert.match((await publishVersion(company, version.id)).problems.join(' '), /FENCE_DELIVERY/)
    process.env.FENCE_DELIVERY = 'on'
    assert.match((await publishVersion(company, version.id)).problems.join(' '), /confirmed with a code/)
    assert.equal((await published(company.slug)).state, 'missing')
    process.env.FENCE_DELIVERY = ''
    await confirm(company, 'early@example.com')
    process.env.FENCE_DELIVERY = 'on'
    assert.deepEqual((await publishVersion(company, version.id)).problems, [])
    process.env.FENCE_DELIVERY = ''
  })
  await test('where a request came from stays with it, and only as approved words', async () => {
    const visit = { session: crypto.randomUUID(), visitor: crypto.randomUUID(), from: { source: 'google', page: 'vinyl-privacy', utm_source: 'google', utm_campaign: 'spring-vinyl', utm_content: 'someone@example.com', gclid: 'secret-id', utm_term: 'fence near 12 example way' } }
    const lead = await ask({}, { visit }), saved = (await leadOf(m.id, lead.id))!
    assert.deepEqual(saved.visit, { source: 'google', page: 'vinyl-privacy', utm_source: 'google', utm_campaign: 'spring-vinyl' })
    assert.ok((await db.from('fence_leads').update({ visit: { source: 'other' } }).eq('id', lead.id)).error, 'it can not be changed later')
    assert.equal((await leadOf(m.id, (await ask()).id))!.visit, null)
  })

  // ---- Own addresses -------------------------------------------------------------------------------
  const { activateDomain, activeHost, addDomain, checkDomain, disableDomain, domainProblem, domainsOf, fingerprint, PROOF_NAME, proofOf, reopenDomain, removeDomain, setTarget } = await import('./domains')
  const { hostRoute } = await import('./host-route')
  const gone = (code: string) => Object.assign(new Error(code), { code })
  await test('only a new name below a domain can be set up, once', async () => {
    for (const bad of ['example.com', 'www.example.com', 'mail.example.com', 'example.co.uk', '10.0.0.1', 'localhost', 'design.elevaris.app', 'x.vercel.app', 'design.example.com:99999999', 'a b.example.com', 'design.internal', 'ex_ample.example.com']) assert.ok('problem' in domainProblem(bad), bad)
    assert.deepEqual(domainProblem('https://Design.Maple-Fence.com/path?x=1'), { host: 'design.maple-fence.com' })
    assert.deepEqual(domainProblem('design.maple.co.uk'), { host: 'design.maple.co.uk' })
    const host = `design.${run}-one.com`, made = await addDomain(m.id, host)
    assert.equal(made.status, 'pending')
    for (const who of [m.id, a.id]) await assert.rejects(addDomain(who, host.toUpperCase()), /already/)
    await assert.rejects(setTarget(a.id, made.id, 'x.vercel-dns.com'), /does not exist/, 'not from another company')
    await removeDomain(a.id, made.id); assert.equal((await domainsOf(m.id)).length, 1); await removeDomain(m.id, made.id)
  })
  await test('an address goes live step by step and never from a guess', async () => {
    const host = `design.${run}-two.com`, { id, token } = await addDomain(m.id, host)
    const world = { txt: null as string | null, cname: null as string | null, probe: null as string | null, asked: [] as string[] }
    const outside = {
      txt: async (name: string) => { world.asked.push(name); if (!world.txt) throw gone('ENOTFOUND'); return [[world.txt.slice(0, 5), world.txt.slice(5)]] },
      cname: async () => { if (!world.cname) throw gone('ENODATA'); return [world.cname] }, probe: async () => { if (world.probe === null) throw new Error('no certificate'); return world.probe },
    }
    const look = async () => { const { status, last_error } = await checkDomain(m.id, id, outside); return [status, last_error] }
    assert.deepEqual(await look(), ['pending', 'no-target'])
    await setTarget(m.id, id, 'abc123.vercel-dns-017.com.')
    assert.deepEqual(await look(), ['failed', 'proof-missing']); assert.equal(world.asked[0], `${PROOF_NAME}.${host}`)
    world.txt = 'fence-verify=someone-else'; assert.deepEqual(await look(), ['failed', 'proof-wrong'])
    world.txt = proofOf(token); assert.deepEqual(await look(), ['failed', 'not-pointing'])
    world.cname = 'other.example.net'; assert.deepEqual(await look(), ['failed', 'not-pointing'])
    world.cname = 'ABC123.vercel-dns-017.com.'; assert.deepEqual(await look(), ['verified', 'no-tls'])
    await assert.rejects(activateDomain(m.id, id), /current state/)
    world.probe = 'a parked page'; assert.deepEqual(await look(), ['failed', 'not-ours'])
    world.probe = fingerprint(token); assert.deepEqual(await look(), ['tls-ready', null])
    // Checked is not served. Someone switches it on.
    assert.equal((await hostRoute(host, '/')).type, 'none')
    await assert.rejects(activateDomain(a.id, id), /current state/)
    assert.equal((await activateDomain(m.id, id)).status, 'active'); assert.equal(await activeHost(m.id), host); assert.equal(await activeHost(a.id), null)
    world.txt = null; assert.deepEqual(await look(), ['failed', 'proof-missing'], 'an address that changed hands stops being served')
    world.txt = proofOf(token); assert.deepEqual(await look(), ['tls-ready', null])
    await disableDomain(m.id, id); await assert.rejects(checkDomain(m.id, id, outside), /switched off/)
    assert.equal((await reopenDomain(m.id, id)).status, 'pending')
  })
  await test('each address shows its own company, an unknown one shows nothing', async () => {
    const live = async (company: string, name: string) => { const host = `design.${run}-${name}.com`, { id } = await addDomain(company, host); await db.from('fence_domains').update({ status: 'active', activated_at: new Date().toISOString() }).eq('id', id); return { host, id } }
    const [one, two] = [await live(m.id, 'maple'), await live(a.id, 'alder')]
    assert.deepEqual(await hostRoute(one.host, '/'), { type: 'page', pathname: `/design/${m.slug}` })
    assert.deepEqual(await hostRoute(`${one.host.toUpperCase()}:443`, '/vinyl-privacy'), { type: 'page', pathname: `/design/${m.slug}/vinyl-privacy` })
    assert.deepEqual(await hostRoute(two.host, '/'), { type: 'page', pathname: `/design/${a.slug}` })
    for (const path of ['/preview', '/preview/configurators', '/design/' + a.slug, '/f/' + a.slug, '/p/x', '/../x', '/fence/shared/abc', '/api/fence/deliver', '/api/fence/document', '/api/fence/mail-events', '/api/ops/x', '/api/leads']) {
      const found = await hostRoute(one.host, path)
      assert.ok(found.type === 'none' || (found.type === 'page' && found.pathname.startsWith(`/design/${m.slug}/`)), path)
    }
    assert.equal((await hostRoute(one.host, '/api/fence/submit')).type, 'pass')
    for (const strange of ['evil.example.com', '', null, 'design.example.com@evil.com', 'elevaris.app.evil.com', 'notelevaris.app', 'x'.repeat(300)]) assert.equal((await hostRoute(strange, '/')).type, 'none', String(strange))
    for (const own of ['www.elevaris.app', 'ops.elevaris.app', 'elevaris-git-main.vercel.app', 'localhost:3240', '127.0.0.1:3000']) assert.equal((await hostRoute(own, '/')).type, 'own', own)
  })

  await test('the sandbox shows every message and calls nobody', async () => {
    const settings = await draftOf(a), results = await tryInSandbox(settings, walkthroughRequest(settings).request)
    assert.deepEqual(results.map((result) => [result.channel, result.steps[result.steps.length - 1].text]), [['email', 'Done'], ['leadconnector', 'Done']])
    assert.ok(!JSON.stringify(results).includes('made-up-token'))
    assert.equal(blocked, 0)
  })

  // ---- Private links and the document -------------------------------------------------------------
  const get = (query: string, headers = {}) => document(new Request(`http://localhost:3241/api/fence/document?${query}`, { headers: { 'x-forwarded-for': `10.8.${Date.now() % 250}.${caller++ % 250}`, ...headers } }))
  await test('a private link opens one project, ends, and can be switched off', async () => {
    const token = await createLink(a.id, leadId, 'customer', 7)
    assert.equal((await openLink(token))?.leadId, leadId)
    const stored = await db.from('fence_tokens').select('*').eq('lead_id', leadId)
    assert.ok(!JSON.stringify(stored.data).includes(token), 'only a fingerprint is kept')
    const pdf = await get(`token=${token}`)
    assert.equal(pdf.status, 200); assert.equal(Buffer.from(await pdf.arrayBuffer()).toString('latin1', 0, 5), '%PDF-')
    assert.equal(pdf.headers.get('referrer-policy'), 'no-referrer'); assert.match(pdf.headers.get('x-robots-tag') ?? '', /noindex/)
    const link = (await linksOf(a.id, leadId)).find((item) => item.audience === 'customer')!
    await assert.rejects(revokeLink(b.id, link.id)); await revokeLink(a.id, link.id)
    assert.equal(await openLink(token), null); assert.equal((await get(`token=${token}`)).status, 404)
    const old = await createLink(a.id, leadId, 'staff', -1)
    assert.equal(await openLink(old), null)
    assert.equal(await openLink(`${old.slice(0, 42)}x`), null)
    assert.equal((await linksOf(b.id, leadId)).length, 0)
  })
  await test('the document and the timer need a login or a secret', async () => {
    assert.equal((await get(`company=${a.slug}&lead=${leadId}`)).status, 401)
    const call = (authorization?: string) => deliver(new Request('http://localhost:3241/api/fence/deliver', { headers: authorization ? { authorization } : {} }))
    assert.equal((await call()).status, 401); assert.equal((await call('Bearer wrong')).status, 401)
    assert.equal((await call(`Bearer ${process.env.CRON_SECRET}`)).status, 200)
  })

  // ---- Versions -------------------------------------------------------------------------------------
  await test('going back publishes the old content as a new version, and keeps requests', async () => {
    const before = (await versionsOf(a))[0], settings = await draftOf(a), total = (await leadsOf(a.id)).total
    const next = await saveDraft(a, { ...settings, site: { ...settings.site, hero: { ...settings.site.hero, title: 'A new title' } } })
    assert.notEqual((await siteOf(a.slug)).hero.title, 'A new title', 'a draft is not public')
    await publishVersion(a, next.id); assert.equal((await siteOf(a.slug)).hero.title, 'A new title')
    const back = await restoreVersion((await companyBySlug(a.slug))!, before.id)
    await publishVersion(a, back.id)
    assert.equal((await siteOf(a.slug)).hero.title, settings.site.hero.title)
    assert.deepEqual([back.number, back.restored_from], [next.number + 1, before.number])
    assert.equal((await leadsOf(a.id)).total, total)
  })
  await test('a broken draft can not be published', async () => {
    const settings = await draftOf(b)
    const version = await saveDraft(b, { ...settings, site: { ...settings.site, pricing: 'instant-range' } })
    assert.ok((await publishVersion(b, version.id)).problems.length)
    const shy = await saveDraft(b, { ...settings, site: { ...settings.site, notice: 'Interactive demo.' } })
    assert.deepEqual((await publishVersion(b, shy.id)).problems, ['The line above the header still says that this is a demo.'])
    assert.equal((await siteOf(b.slug)).pricing, 'request-only')
    await assert.rejects(saveDraft(b, { ...settings, office: { ...settings.office, delivery: { ...settings.office.delivery, crmSecretName: 'SUPABASE_SERVICE_ROLE_KEY' } } }), /FENCE_/)
  })
  await test('a copy takes the look, never requests, links, recipients or names of keys', async () => {
    const settings = await draftOf(a)
    settings.site.phone = '(813) 555-0100'; settings.site.license = 'ABC'; settings.office.embedHosts = ['https://alder.example']
    const copy = await createCompany(copyOf(settings, { name: 'Copy Fence', slug: `copy-${run}` })), made = await draftOf(copy)
    assert.deepEqual([copy.mode, copy.status, (await leadsOf(copy.id)).total], ['demo', 'draft', 0])
    assert.deepEqual([made.office.delivery.emails, made.office.delivery.crmSecretName, made.office.rates, made.office.embedHosts, made.site.phone, made.site.license], [[], null, null, [], undefined, undefined])
    assert.deepEqual(made.site.styles, settings.site.styles)
    assert.equal((await published(copy.slug)).state, 'missing', 'a draft is not public')
  })
  await test('a switched off company is closed for pages, requests and links', async () => {
    const token = await createLink(b.id, (await leadsOf(b.id)).leads[0].id, 'staff', 7)
    await setDisabled(b, true)
    assert.equal((await published(b.slug)).state, 'closed')
    assert.equal((await send({ slug: b.slug, key: crypto.randomUUID(), website: '', request: {} })).status, 403)
    assert.equal(await openLink(token), null)
    await setDisabled(b, false)
    assert.equal((await published(b.slug)).state, 'open'); assert.ok(await openLink(token))
  })

  // ---- Prices ----------------------------------------------------------------------------------------
  await test('a price is only told when the company switched it on, and never the rates', async () => {
    const c = await make('Cedar Fence', 'full', ({ site, office }) => {
      site.mode = 'live'; site.pricing = 'instant-range'; office.delivery.emails = ['c@example.com']
      office.rates = { version: 1, currency: 'USD', includes: '', perFoot: [{ style: 'horizontal-wood', height: 6, cents: 5000 }], gates: [], opener: null, solarLight: null, latticePerFoot: null, removalPerFoot: null, minimum: 100_000, adjustments: [], bandPercent: { below: 10, above: 20 }, roundToCents: 10_000, approvedBy: 'Owner', approvedOn: '2026-03-01' }
    })
    const ask = async (form: object) => (await send({ slug: c.slug, key: crypto.randomUUID(), website: '', request: await requestFor(c.slug, 'horizontal-wood', form) })).body
    const range = await ask({ removal: 'no' })
    assert.deepEqual(range.estimate, { lowCents: 540_000, highCents: 720_000 }, '120 ft at $50')
    assert.deepEqual(Object.keys(range).sort(), ['delivery', 'estimate', 'ok', 'reference'])
    assert.equal((await ask({ length: '', needsMeasuring: true })).estimate, null, 'not enough is known')
    assert.ok(!JSON.stringify((await siteOf(c.slug))).includes('perFoot'))
    // A line on the sample yard never becomes a length, so it can't become a price either.
    const good = await requestFor(c.slug)
    const sample = { ...good, yard: { ...good.yard, lengthStatus: 'drawn', lengthFt: 50 }, plan: { source: 'sample', origin: 'drawn', closed: false, points: [{ eastFt: 0, northFt: 0 }, { eastFt: 50, northFt: 0 }], runs: [{ name: 'A–B' }], notes: [] } }
    assert.equal((await send({ slug: c.slug, key: crypto.randomUUID(), website: '', request: sample })).body.estimate, null)
  })

  // ---- Events ------------------------------------------------------------------------------------------
  await test('events keep listed words only, once per visit, and split real, demo and own traffic', async () => {
    const session = crypto.randomUUID(), report = (slug: string, name: string, details: object = {}, extra: object = {}, headers = {}) => event(post('/api/fence/event', { slug, event: name, id: crypto.randomUUID(), session, visitor: session, device: 'phone', details, ...extra }, headers))
    await report(a.slug, 'homepage_viewed', { entry: 'home', address: '1 Example Way', note: 'call me', lat: 27.9, view: 'my address is 1 Example Way' })
    await report(a.slug, 'homepage_viewed'); await report(a.slug, 'material_selected', { style: 'horizontal-wood' }); await report(a.slug, 'material_selected', { style: 'made-up' })
    await report(a.slug, 'crm_delivered'); await report(a.slug, 'submit_succeeded'); await report(a.slug, 'not-an-event')
    await report(a.slug, 'designer_started', {}, {}, { 'sec-gpc': '1' }); await report(a.slug, 'designer_started', {}, {}, { 'user-agent': 'Googlebot/2.1' })
    const { data } = await db.from('fence_events').select('event, details, traffic').eq('session_id', session).order('occurred_at')
    assert.deepEqual(data!.map((row) => row.event), ['homepage_viewed', 'material_selected', 'material_selected'])
    assert.deepEqual(data![0].details, { entry: 'home' }); assert.deepEqual(data![2].details, {})
    assert.ok(data!.every((row) => row.traffic === 'live')); assert.ok(!JSON.stringify(data).includes('Example Way'))
    await report(a.slug, 'first_change', {}, { automated: true, session: `${session.slice(0, 30)}auto` })
    await report(mangroveLine.slug, 'submit_succeeded', {}, { session: `${session.slice(0, 30)}demo` })
    const other = await db.from('fence_events').select('traffic, session_id').in('session_id', [`${session.slice(0, 30)}auto`, `${session.slice(0, 30)}demo`]).order('session_id')
    assert.deepEqual(other.data!.map((row) => row.traffic), ['internal', 'demo'])
    const today = new Date().toISOString().slice(0, 10)
    const stats = await statsFor(a.id, { from: today, to: today, traffic: 'live' })
    assert.ok(stats.visits >= 1); assert.equal(stats.failures.crm.part, 2, 'the two failed tries'); assert.equal(stats.failures.crm.whole, 4)
    assert.equal(stats.leads, (await leadsOf(a.id)).total)
  })
  await test('sharing holds a style and nothing else', async () => {
    const answer = await (await share(post('/api/fence/share', { slug: a.slug, query: `${designQuery({ design: plainDesign('horizontal-wood'), gates: [] })}&address=1+Example+Way` }))).json()
    assert.equal(answer.ok, true); assert.ok(!answer.path.includes('Example')); assert.ok(answer.path.includes('horizontal-wood'))
  })

  // ---- Walkthrough, old requests, no database -------------------------------------------------------------
  await test('a walkthrough request stays apart and is never delivered', async () => {
    const before = await leadsOf(a.id), saved = await saveWalkthrough(a, await draftOf(a)), lead = (await leadOf(a.id, saved.id!))!
    assert.deepEqual([lead.kind, lead.deliveries.length, lead.request.mode, lead.request.contact.email], ['walkthrough', 0, 'sample', 'taylor@example.com'])
    assert.equal((await leadsOf(a.id)).total, before.total); assert.equal((await leadsOf(a.id, { kind: 'walkthrough' })).total, 1)
  })
  await test('requests are deleted after the time the company set, only for that company', async () => {
    const others = (await leadsOf(a.id)).total
    assert.equal(await deleteOldRequests(b, 7), 0)
    assert.equal(await deleteOldRequests(b, -1), 2); assert.equal((await leadsOf(a.id)).total, others)
  })
  await test('the public demo carries on without a table or a database, a live company says it is away', async () => {
    const answer = globalThis.fetch
    for (const broken of [async () => Response.json({ code: 'PGRST205', message: 'Could not find the table' }, { status: 404 }), async () => { throw new TypeError('no connection') }]) {
      globalThis.fetch = broken as typeof fetch
      const demo = await published(mangroveLine.slug)
      assert.equal(demo.state, 'open'); assert.equal((demo as { settings: { site: Site } }).settings.site.mode, 'demo')
      assert.equal((await published(a.slug)).state, 'unavailable')
      globalThis.fetch = answer
    }
  })
  assert.equal(blocked, 0, 'nothing tried to leave this machine')
  console.log(`backend: ${done} of ${done} ok`)
}
/** Next gives a route its cookies this way. Nobody is logged in here. */
async function withRequest(body: () => Promise<void>) {
  const { requestAsyncStorage } = await import('next/dist/client/components/request-async-storage.external')
  const { RequestCookies } = await import('next/dist/server/web/spec-extension/cookies')
  await requestAsyncStorage.run({ headers: new Headers(), cookies: new RequestCookies(new Headers()) } as never, body)
}
withRequest(main).then(() => process.exit(0), (error) => { console.error(error); process.exit(1) })
