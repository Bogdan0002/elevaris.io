// Prints a one-time link for choosing the ops password (first time, or when it's forgotten).
// Usage: node scripts/ops-login-link.mjs [path to .env.local] [site address]
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'

const [file = '.env.local', site = 'https://www.elevaris.app'] = process.argv.slice(2)
const env = Object.fromEntries(readFileSync(file, 'utf8').split(/\r?\n/).map((line) => /^([A-Z0-9_]+)=(.*)$/.exec(line)).filter(Boolean).map(([, name, value]) => [name, value.trim().replace(/^["']|["']$/g, '')]))
const ACCOUNT = '5e1e0a15-0b5e-4c0a-9a11-e1e7a2150001' // the same as in lib/ops/login.ts
const HOURS = 48

const call = (path, method, body) => fetch(`${env.SUPABASE_URL}/auth/v1/admin/users${path}`, {
  method, body: body && JSON.stringify(body),
  headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'content-type': 'application/json' },
})

const link = randomBytes(24).toString('base64url')
const app_metadata = { setup_hash: createHash('sha256').update(link).digest('hex'), setup_until: Date.now() + HOURS * 3_600_000 }
const exists = (await call(`/${ACCOUNT}`, 'GET')).ok
const saved = exists
  ? await call(`/${ACCOUNT}`, 'PUT', { app_metadata })
  : await call('', 'POST', { id: ACCOUNT, email: 'ops@login.elevaris.app', email_confirm: true, password: randomBytes(32).toString('base64url'), app_metadata })
const user = await saved.json()
if (!saved.ok || user.id !== ACCOUNT) throw new Error(`Supabase answered ${saved.status}: ${user.msg || user.message || 'unexpected account'}`)
// After the #, so it never reaches a server log.
console.log(`${site}/preview/login#setup=${link}\nWorks once, for ${HOURS} hours.`)
