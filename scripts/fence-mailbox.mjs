// A stand-in for the email service, only on this computer. It takes emails in Resend's format, shows them in the browser
// and reports back like the real one, with signed messages. Nothing can leave: it only listens on 127.0.0.1.
//   node scripts/fence-mailbox.mjs [port] [address of the app]
// `node scripts/fence-db.mjs app` starts it by itself. Open http://127.0.0.1:3243 to read the emails.
import { createHmac, randomUUID } from 'node:crypto'
import http from 'node:http'

const port = Number(process.argv[2] ?? 3243), app = process.argv[3] ?? 'http://localhost:3241'
const secret = process.env.FENCE_EMAIL_WEBHOOK_SECRET ?? '', key = process.env.FENCE_EMAIL_KEY ?? ''
const mails = new Map(), keys = new Map()
/** What the next calls get: `fault` is a server error, `silent` takes the email and never answers. */
let next = []

const text = (value) => String(value ?? '').replace(/[&<>"]/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[sign])
const read = (request) => new Promise((done, fail) => { const parts = []; request.on('data', (part) => parts.push(part)); request.on('end', () => done(Buffer.concat(parts).toString('utf8'))); request.on('error', fail) })
const html = (mail) => (mail.attachments ?? []).reduce((page, file) => page.replaceAll(`cid:${file.content_id}`, `data:${file.content_type};base64,${file.content}`), mail.html ?? `<pre>${text(mail.text)}</pre>`)

/** The same signed message twice has the same id, so a repeat can be tried too. */
async function report(mail, what, again = false) {
  const id = again && mail.last ? mail.last.id : `msg_${randomUUID()}`, time = String(Math.floor(Date.now() / 1000))
  const body = again && mail.last ? mail.last.body : JSON.stringify({ type: `email.${what}`, created_at: new Date().toISOString(), data: { email_id: mail.id, to: mail.to, tags: Object.fromEntries((mail.tags ?? []).map((tag) => [tag.name, tag.value])) } })
  mail.last = { id, body }
  const signature = createHmac('sha256', Buffer.from(secret.replace(/^whsec_/, ''), 'base64')).update(`${id}.${time}.${body}`).digest('base64')
  const answer = await fetch(`${app}/api/fence/mail-events`, { method: 'POST', headers: { 'content-type': 'application/json', 'svix-id': id, 'svix-timestamp': time, 'svix-signature': `v1,${signature}` }, body }).catch(() => null)
  const result = answer ? `${answer.status} ${(await answer.json().catch(() => ({}))).result ?? ''}` : 'no answer'
  mail.events.push({ what, result: result.trim(), again })
  return result
}

const page = () => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Local test mailbox</title>
<style>body{margin:0;background:#edeae4;color:#1d2a26;font:16px/1.5 system-ui,sans-serif}main{max-width:1000px;margin:auto;padding:24px 16px 80px;display:grid;gap:24px}article{background:#fff;border:1px solid #d5cfc3;padding:20px;display:grid;gap:12px;min-width:0}h1,h2,p{margin:0}h2{font-size:18px}iframe{width:min(430px,100%);height:640px;border:1px solid #d5cfc3;background:#fff}form{display:inline}button{font:inherit;min-height:44px;padding:0 16px;border:1px solid #1d2a26;background:#fff;cursor:pointer;margin:0 8px 8px 0}small{color:#5a655f}</style>
<main><header><h1>Local test mailbox</h1><p>A stand-in on this computer. No email was sent to anybody.</p></header>
<form method="post" action="/next?what=fault"><button>Fail the next email once</button></form>
${[...mails.values()].reverse().map((mail) => `<article><h2>${text(mail.subject)}</h2><p>To ${text(mail.to.join(', '))}<br>From ${text(mail.from)}${mail.reply_to ? `<br>Answers go to ${text(mail.reply_to)}` : ''}</p>
<iframe title="${text(mail.subject)}" sandbox="allow-popups allow-popups-to-escape-sandbox" src="/mail/${mail.id}"></iframe>
<div>${['delivered', 'bounced', 'delivery_delayed', 'complained'].map((what) => `<form method="post" action="/mail/${mail.id}/${what}"><button>Report: ${what.replace('_', ' ')}</button></form>`).join('')}</div>
${mail.events.length ? `<small>${mail.events.map((event) => `${event.what}: ${text(event.result)}`).join('<br>')}</small>` : ''}</article>`).join('') || '<p>No emails yet.</p>'}</main></html>`

http.createServer(async (request, response) => {
  const reply = (status, value) => { response.writeHead(status, { 'content-type': 'application/json' }); response.end(JSON.stringify(value)) }
  const show = (body) => { response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); response.end(body) }
  const url = new URL(request.url, 'http://127.0.0.1')
  try {
    if (request.method === 'POST' && url.pathname === '/emails') {
      const body = await read(request)
      if (!key || request.headers.authorization !== `Bearer ${key}`) return reply(401, { name: 'missing_api_key' })
      const what = next.shift()
      if (what === 'fault') return reply(503, { name: 'internal_server_error' })
      const given = request.headers['idempotency-key'], known = given && keys.get(given)
      if (known) return known.body === body ? reply(200, { id: known.id }) : reply(409, { name: 'invalid_idempotent_request' })
      const mail = { ...JSON.parse(body), id: randomUUID(), at: new Date().toISOString(), events: [] }
      mails.set(mail.id, mail)
      if (given) keys.set(given, { id: mail.id, body })
      return what === 'silent' ? request.socket.destroy() : reply(200, { id: mail.id })
    }
    if (url.pathname === '/state') return reply(200, [...mails.values()].map(({ attachments, html: _html, ...mail }) => ({ ...mail, files: (attachments ?? []).map((file) => file.filename) })))
    if (request.method === 'POST' && url.pathname === '/next') { if (url.searchParams.get('what') === 'clear') next = []; else next.push(url.searchParams.get('what')); response.writeHead(303, { location: '/' }); return response.end() }
    const [, id, what] = /^\/mail\/([0-9a-f-]{36})(?:\/([a-z_]+))?$/.exec(url.pathname) ?? []
    const mail = id && mails.get(id)
    if (mail && what && request.method === 'POST') {
      const result = await report(mail, what, url.searchParams.has('again'))
      if (request.headers.accept?.includes('json')) return reply(200, { result })
      response.writeHead(303, { location: '/' }); return response.end()
    }
    if (mail && !what) return show(html(mail))
    if (url.pathname === '/') return show(page())
    reply(404, { error: 'Not here' })
  } catch (error) { reply(500, { error: String(error?.message ?? error) }) }
}).listen(port, '127.0.0.1', () => console.log(`Test mailbox on http://127.0.0.1:${port}`))
  .on('error', (error) => { console.log(error.code === 'EADDRINUSE' ? 'The test mailbox is already running' : error.message); process.exit(error.code === 'EADDRINUSE' ? 0 : 1) })
