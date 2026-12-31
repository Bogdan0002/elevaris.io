// A throwaway database for tests, so the real @supabase/supabase-js client and the real Ops login can be tried without
// any real key. Everything lives in one folder in the temp directory. The installed Postgres is only used for its programs.
//
//   node scripts/fence-db.mjs start        starts it, applies supabase/migrations and prints the settings
//   node scripts/fence-db.mjs reset        empties it and applies the migrations again
//   node scripts/fence-db.mjs stop         stops it
//   node scripts/fence-db.mjs env          prints the settings again
//   node scripts/fence-db.mjs test         runs the server tests against it
//   node scripts/fence-db.mjs app [port]   runs `next dev` with these settings (default 3241)
import { execFileSync, spawn } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { createWriteStream, existsSync, mkdirSync, openSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const HOME = join(tmpdir(), 'elevaris-fence-db')
const DATA = join(HOME, 'data')
const STATE = join(HOME, 'state.json')
const PG = process.env.FENCE_PG_BIN || 'C:\\Program Files\\PostgreSQL\\17\\bin'
const PORTS = { db: 55432, rest: 55433, api: 55434 }
const DB = 'elevaris_fence_test'
/** 18.0 for Windows comes without one of its own libraries and does not start. */
const POSTGREST = 'https://github.com/PostgREST/postgrest/releases/download/v16.8/postgrest-v16.8-windows-x86-64.zip'
/** The fixed account in lib/ops/login.ts. The password only opens this local copy. */
const ACCOUNT = '5e1e0a15-0b5e-4c0a-9a11-e1e7a2150001'
const PASSWORD = 'local-fence-test-login'

const pg = (program, args, options = {}) => execFileSync(join(PG, `${program}.exe`), args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', ...options })
const psql = (database, ...args) => pg('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-p', String(PORTS.db), '-U', 'postgres', '-d', database, ...args], { env: { ...process.env, PGCLIENTENCODING: 'UTF8', PGOPTIONS: '-c client_min_messages=warning' } })
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
const readState = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : null)
const running = () => { try { pg('pg_ctl', ['status', '-D', DATA]); return true } catch { return false } }
const answers = (port, path = '/') => fetch(`http://127.0.0.1:${port}${path}`, { signal: AbortSignal.timeout(1500) }).then((response) => response.status < 500, () => false)

function jwt(secret, role) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ role, iss: 'fence-local-test', exp: 4_102_444_800 })}`
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`
}

function settings(state) {
  return {
    SUPABASE_URL: `http://127.0.0.1:${PORTS.api}`,
    SUPABASE_SERVICE_ROLE_KEY: jwt(state.jwtSecret, 'service_role'),
    OPS_SESSION_SECRET: state.opsSecret,
    CRON_SECRET: state.cronSecret,
  }
}
/**
 * Email on this computer goes to a stand-in that can't send anything, see scripts/fence-mailbox.mjs. These win over
 * whatever is set outside, so a real key can never be used by accident.
 */
const MAILBOX = 3243
const mailbox = (state) => ({
  FENCE_DELIVERY: 'on', FENCE_CHANNELS: 'email', FENCE_EMAIL_KEY: 'local-stand-in', FENCE_EMAIL_FROM: 'Fence requests <requests@example.com>', FENCE_EMAIL_URL: `http://127.0.0.1:${MAILBOX}/emails`,
  FENCE_EMAIL_WEBHOOK_SECRET: `whsec_${createHmac('sha256', state.cronSecret).update('local-mail-events').digest('base64')}`,
})
function printSettings(state) {
  console.log('\nMade-up settings for this local copy only:')
  for (const [name, value] of Object.entries(settings(state))) console.log(`$env:${name}='${value}'`)
  console.log(`\nOps login password: ${PASSWORD}`)
}

async function tool() {
  const file = join(HOME, 'postgrest.exe')
  if (existsSync(file)) return file
  console.log('Fetching PostgREST from its GitHub release page')
  const zip = join(HOME, 'postgrest.zip')
  const response = await fetch(POSTGREST)
  if (!response.ok) throw new Error(`The download answered ${response.status}`)
  await pipeline(response.body, createWriteStream(zip))
  execFileSync('tar.exe', ['-xf', zip, '-C', HOME], { windowsHide: true })
  if (!existsSync(file)) throw new Error('The PostgREST zip had no postgrest.exe in it')
  return file
}

/** The same roles and default rights a Supabase project starts with, so a missing revoke shows up here too. */
const ROLES = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then create role authenticator login noinherit; end if;
end $$;
grant anon, authenticated, service_role to authenticator;`
const RIGHTS = `
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`

function fill() {
  psql('postgres', '-c', `drop database if exists ${DB} with (force)`)
  psql('postgres', '-c', `create database ${DB}`)
  psql(DB, '-c', RIGHTS)
  const folder = join(ROOT, 'supabase', 'migrations')
  const files = readdirSync(folder).filter((name) => /^\d+.*\.sql$/.test(name)).sort()
  for (const name of files) psql(DB, '-f', join(folder, name))
  console.log(`Applied ${files.length} migrations, ${files[0].slice(0, 3)} to ${files[files.length - 1].slice(0, 3)}`)
}

function background(file, args, log, env = {}) {
  const out = openSync(join(HOME, log), 'a')
  const child = spawn(file, args, { detached: true, windowsHide: true, stdio: ['ignore', out, out], env: { ...process.env, ...env } })
  child.unref()
  return child.pid
}

async function ready() {
  for (let i = 0; i < 60; i++) {
    const response = await fetch(`http://127.0.0.1:${PORTS.api}/rest/v1/client_previews?select=id&limit=1`, { headers: { authorization: `Bearer ${jwt(readState().jwtSecret, 'service_role')}` }, signal: AbortSignal.timeout(1500) }).catch(() => null)
    if (response?.ok) return
    await wait(500)
  }
  throw new Error(`The database did not come up. See the logs in ${HOME}`)
}

async function start() {
  mkdirSync(HOME, { recursive: true })
  if (!readState()) writeFileSync(STATE, JSON.stringify({ jwtSecret: randomBytes(32).toString('hex'), opsSecret: randomBytes(24).toString('hex'), cronSecret: randomBytes(24).toString('hex') }))
  const state = readState()
  const rest = await tool()
  const fresh = !existsSync(join(DATA, 'PG_VERSION'))
  if (fresh) pg('initdb', ['-D', DATA, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C'])
  if (!running()) pg('pg_ctl', ['start', '-w', '-D', DATA, '-l', join(HOME, 'postgres.log'), '-o', `-p ${PORTS.db} -c listen_addresses=127.0.0.1 -c fsync=off -c max_connections=40`], { stdio: 'ignore' })
  psql('postgres', '-c', ROLES)
  if (!psql('postgres', '-At', '-c', `select 1 from pg_database where datname = '${DB}'`).trim()) fill()
  if (!(await answers(PORTS.rest))) state.restPid = background(rest, [], 'postgrest.log', {
    PATH: `${PG};${process.env.PATH}`,
    PGRST_DB_URI: `postgres://authenticator@127.0.0.1:${PORTS.db}/${DB}`, PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_DB_MAX_ROWS: '1000',
    PGRST_JWT_SECRET: state.jwtSecret, PGRST_SERVER_HOST: '127.0.0.1', PGRST_SERVER_PORT: String(PORTS.rest), PGRST_DB_POOL: '10',
  })
  if (!(await answers(PORTS.api, '/health'))) state.apiPid = background(process.execPath, [fileURLToPath(import.meta.url), 'proxy'], 'proxy.log')
  writeFileSync(STATE, JSON.stringify(state))
  await ready()
  console.log(`Running from ${HOME}`)
  printSettings(state)
}

/** Kills a recorded process only while it still is the program we started, because numbers get reused. */
function end(pid, name) {
  if (!pid) return
  const found = execFileSync('tasklist.exe', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true })
  if (found.toLowerCase().includes(`"${name}"`)) execFileSync('taskkill.exe', ['/PID', String(pid), '/F'], { stdio: 'ignore', windowsHide: true })
}
function stop() {
  const state = readState()
  if (!state) return console.log('Nothing to stop')
  end(state.apiPid, 'node.exe')
  end(state.restPid, 'postgrest.exe')
  if (running()) pg('pg_ctl', ['stop', '-w', '-m', 'fast', '-D', DATA], { stdio: 'ignore' })
  writeFileSync(STATE, JSON.stringify({ ...state, apiPid: null, restPid: null }))
  console.log('Stopped')
}
async function reset() {
  if (!running()) return start()
  fill()
  psql(DB, '-c', `notify pgrst, 'reload schema'`)
  await ready()
  console.log('Empty again')
}

/** What Supabase puts in front of its database: the /rest/v1 prefix and the login. Knows exactly one synthetic operator. */
function proxy() {
  http.createServer((request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1')
    const reply = (status, body) => { response.writeHead(status, { 'content-type': 'application/json' }); response.end(JSON.stringify(body)) }
    if (url.pathname === '/health') return reply(200, { ok: true })
    if (url.pathname === '/auth/v1/token') {
      let text = ''
      request.on('data', (chunk) => { text += chunk }).on('end', () => {
        let given = {}
        try { given = JSON.parse(text) } catch { /* Answered as a wrong login below. */ }
        if (given.password === PASSWORD) reply(200, { access_token: 'local-test', user: { id: ACCOUNT } })
        else reply(400, { error: 'invalid_grant' })
      })
      return
    }
    if (!url.pathname.startsWith('/rest/v1/')) return reply(404, { message: 'Not part of the local copy' })
    const { host: _host, ...headers } = request.headers
    const inner = http.request({ host: '127.0.0.1', port: PORTS.rest, method: request.method, path: url.pathname.slice('/rest/v1'.length) + url.search, headers }, (answer) => { response.writeHead(answer.statusCode, answer.headers); answer.pipe(response) })
    inner.on('error', () => { if (!response.headersSent) reply(503, { message: 'The database is not running' }); else response.end() })
    request.pipe(inner)
  }).listen(PORTS.api, '127.0.0.1')
}

function app(port = '3241') {
  const state = readState()
  if (!state) throw new Error('Run "node scripts/fence-db.mjs start" first')
  const site = process.env.FENCE_SITE_URL || `http://localhost:${port}`, mail = process.argv.includes('--no-mail') ? { FENCE_DELIVERY: 'off' } : mailbox(state)
  if (!process.argv.includes('--no-mail')) {
    const box = spawn(process.execPath, [join(ROOT, 'scripts', 'fence-mailbox.mjs'), String(MAILBOX), `http://localhost:${port}`], { stdio: 'inherit', windowsHide: true, env: { ...process.env, ...mail } })
    process.on('exit', () => box.kill())
  }
  const child = spawn(process.execPath, [join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next'), 'dev', '-p', port], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...settings(state), ...mail, FENCE_SITE_URL: site, NEXT_DIST_DIR: process.env.NEXT_DIST_DIR || `.next/${port}` } })
  child.on('exit', (code) => process.exit(code ?? 0))
}

/** One run of the timer against the local app. */
function deliver(port = '3241') {
  const state = readState()
  if (!state) throw new Error('Run "node scripts/fence-db.mjs start" first')
  const child = spawn(process.execPath, [join(ROOT, 'scripts', 'fence-deliver.mjs')], { stdio: 'inherit', env: { ...process.env, FENCE_SITE_URL: `http://localhost:${port}`, CRON_SECRET: state.cronSecret } })
  child.on('exit', (code) => process.exit(code ?? 1))
}

function test() {
  const state = readState()
  if (!state) throw new Error('Run "node scripts/fence-db.mjs start" first')
  for (const name of ['stats', 'backend']) execFileSync('npx.cmd', ['-y', 'tsx', `lib/fence/server/${name}.test.ts`], { cwd: ROOT, stdio: 'inherit', shell: true, env: { ...process.env, ...settings(state) } })
}

const [command, argument] = process.argv.slice(2)
if (command === 'start') await start()
else if (command === 'stop') stop()
else if (command === 'reset') await reset()
else if (command === 'env') printSettings(readState() ?? (() => { throw new Error('Run "node scripts/fence-db.mjs start" first') })())
else if (command === 'proxy') proxy()
else if (command === 'test') test()
else if (command === 'app') app(argument)
else if (command === 'deliver') deliver(argument)
else console.log('Use: node scripts/fence-db.mjs start | stop | reset | env | test | app [port] [--no-mail] | deliver [port]')
