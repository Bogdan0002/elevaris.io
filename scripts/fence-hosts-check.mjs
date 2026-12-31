// Two made-up companies behind two made-up addresses, asked over real HTTP against the local app and database.
//   node scripts/fence-db.mjs start && node scripts/fence-db.mjs app 3241 && node scripts/fence-standalone-check.mjs
//   node scripts/fence-hosts-check.mjs
// The addresses are switched on in the local database only. Nothing here says anything about real DNS or real https.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes, createHash } from 'node:crypto'
import http from 'node:http'

const PORT = Number(process.argv[2] ?? 3241), run = Date.now().toString(36)
const env = Object.fromEntries([...execFileSync(process.execPath, ['scripts/fence-db.mjs', 'env'], { encoding: 'utf8' }).matchAll(/\$env:(\w+)='([^']*)'/g)].map((found) => [found[1], found[2]]))
assert.match(env.SUPABASE_URL, /^http:\/\/127\.0\.0\.1:/, 'only the local copy')
const rest = async (path, init = {}) => { const answer = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'content-type': 'application/json', prefer: 'return=representation', ...init.headers } }); const body = await answer.json().catch(() => null); if (!answer.ok) throw new Error(JSON.stringify(body)); return body }
const ask = (host, path, { method = 'GET', headers = {}, body } = {}) => new Promise((done, fail) => {
  const call = http.request({ host: '127.0.0.1', port: PORT, path, method, headers: { ...(host === null ? {} : { host }), ...headers } }, (answer) => { const parts = []; answer.on('data', (part) => parts.push(part)); answer.on('end', () => done({ status: answer.statusCode, headers: answer.headers, text: Buffer.concat(parts).toString('utf8') })) })
  call.on('error', fail); call.end(body)
})
let passed = 0
const failed = []
const step = async (name, body) => { try { await body(); passed += 1; console.log(`ok    ${name}`) } catch (error) { failed.push(name); console.log(`FAIL  ${name}\n      ${String(error.message).slice(0, 500)}`) } }

const [one] = await rest('fence_configurators?slug=like.oak-ridge-fence-*&status=eq.live&mode=eq.live&order=created_at.desc&limit=1&select=id,slug,name')
const [two] = await rest('fence_configurators?slug=eq.mangrove-line-fence-tampa-demo&select=id,slug,name')
assert.ok(one && two, 'run scripts/fence-standalone-check.mjs first')
const A = `design.one-${run}.com`, B = `fences.two-${run}.com`, WAITING = `design.three-${run}.com`, token = randomBytes(18).toString('base64url')
const add = (company, host, status, proof = randomBytes(18).toString('base64url')) => rest('fence_domains', { method: 'POST', body: JSON.stringify({ configurator_id: company.id, host, status, token: proof, target: 'made-up.example', ...(status === 'active' ? { verified_at: new Date().toISOString(), tls_at: new Date().toISOString(), activated_at: new Date().toISOString() } : {}) }) })
await add(one, A, 'active', token); await add(two, B, 'active'); await add(one, WAITING, 'tls-ready')

await step('each address shows its own company at / and nothing of the other one', async () => {
  const [a, b] = [await ask(A, '/'), await ask(B, '/')]
  assert.equal(a.status, 200); assert.equal(b.status, 200)
  assert.ok(a.text.includes('Oak Ridge') && !a.text.includes('Mangrove'), 'one'); assert.ok(b.text.includes('Mangrove') && !b.text.includes('Oak Ridge'), 'two')
  assert.ok(!/ops\.elevaris|leadconnector/i.test(a.text), 'nothing of our own site')
})
await step('nobody in between may keep a page', async () => { for (const host of [A, B]) { const { headers } = await ask(host, '/'); assert.match(headers['cache-control'], /no-store/); } })
await step('campaigns, tracking words and deep links work, unknown ones do not', async () => {
  for (const path of ['/vinyl-privacy', '/vinyl-privacy/', '/vinyl-privacy?utm_source=google', '/?view=plan', '/?view=designer', '/?style=vinyl-privacy&finish=tan']) assert.ok([200, 308].includes((await ask(A, path)).status), path)
  for (const path of ['/horizontal-cedar', '/nothing', '/a/b']) assert.equal((await ask(A, path)).status, 404, path)
})
await step('the address is the canonical one, campaigns stay out of search', async () => {
  const [home, campaign, spare] = [await ask(A, '/?utm_source=google'), await ask(A, '/vinyl-privacy?gclid=x'), await ask(`localhost:${PORT}`, `/design/${one.slug}`)]
  const canonical = (page) => page.text.match(/rel="canonical" href="([^"]+)"/)?.[1], robots = (page) => page.text.match(/name="robots" content="([^"]+)"/)?.[1]
  assert.equal(canonical(home).replace(/\/$/, ''), `https://${A}`); assert.equal(canonical(campaign), `https://${A}/vinyl-privacy`); assert.equal(canonical(spare).replace(/\/$/, ''), `https://${A}`)
  assert.match(robots(campaign), /noindex/); assert.doesNotMatch(robots(home) ?? '', /noindex/); assert.match(robots(await ask(B, '/')), /noindex/, 'a demo never')
})
await step('no way to Ops, previews, other companies, drafts or private projects', async () => {
  for (const path of ['/preview', '/preview/configurators', '/preview/login', `/p/${two.slug}`, `/f/${two.slug}`, `/design/${two.slug}`, `/design/${one.slug}`, '/fence/shared/abc', '/dev/contractor-site', '/dev/fence-lab', '/embed/fence/x', '/index.html', '/%2e%2e/preview']) assert.equal((await ask(A, path)).status, 404, path)
  for (const path of ['/api/fence/document?company=x', '/api/fence/deliver', '/api/fence/mail-events', '/api/ops/login', '/api/preview']) assert.equal((await ask(A, path)).status, 404, path)
})
await step('the page can do its work: events and requests pass', async () => {
  const headers = { 'content-type': 'application/json', origin: `https://${A}` }
  assert.notEqual((await ask(A, '/api/fence/event', { method: 'POST', headers, body: '{}' })).status, 404); assert.notEqual((await ask(A, '/api/fence/submit', { method: 'POST', headers, body: '{}' })).status, 404)
})
await step('unknown, waiting and odd addresses get nothing', async () => {
  for (const host of ['nobody.example.com', WAITING, `${A}.evil.com`, `evil-${A}`, 'a b', 'elevaris.app.evil.com']) for (const path of ['/', '/api/fence/submit', '/preview']) { const answer = await ask(host, path); assert.ok([400, 404].includes(answer.status), `${host} ${path} ${answer.status}`); assert.ok(!answer.text.includes('Oak Ridge')) }
})
await step('upper case, a port and a dot at the end are the same address', async () => { for (const host of [A.toUpperCase(), `${A}:443`, `${A}.`]) assert.equal((await ask(host, '/')).status, 200, host) })
await step('a forwarded header does not change the company', async () => {
  for (const name of ['x-forwarded-host', 'x-original-host', 'forwarded']) { const answer = await ask(B, '/', { headers: { [name]: name === 'forwarded' ? `host=${A}` : A } }); assert.ok(!answer.text.includes('Oak Ridge'), name); assert.equal((await ask('nobody.example.com', '/', { headers: { [name]: A } })).status, 404, name) }
})
await step('the proof is told, and only for a known address', async () => {
  const proof = createHash('sha256').update(`fence-domain:${token}`).digest('hex')
  assert.equal((await ask(A, '/.well-known/fence-domain')).text, proof); assert.equal((await ask(WAITING, '/.well-known/fence-domain')).status, 200); assert.equal((await ask('nobody.example.com', '/.well-known/fence-domain')).status, 404)
})
await step('nobody can take an address twice', async () => { await assert.rejects(add(two, A, 'pending'), /23505|duplicate/) })
await step('switched off ends within half a minute, the hosted page goes on', async () => {
  await rest(`fence_domains?host=eq.${A}`, { method: 'PATCH', body: JSON.stringify({ status: 'disabled', activated_at: null, tls_at: null, verified_at: null }) })
  const until = Date.now() + 45_000; let status = 200
  while (status === 200 && Date.now() < until) { await new Promise((done) => setTimeout(done, 2000)); status = (await ask(A, '/')).status }
  assert.equal(status, 404); const spare = await ask(`localhost:${PORT}`, `/design/${one.slug}`); assert.equal(spare.status, 200); assert.ok(!spare.text.includes(A), 'the canonical address is the hosted one again')
})
for (const host of [A, B, WAITING]) await rest(`fence_domains?host=eq.${host}`, { method: 'DELETE' })
console.log(`\n${passed} ok, ${failed.length} failed`)
process.exit(failed.length ? 1 : 0)
