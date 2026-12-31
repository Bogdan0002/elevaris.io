// Tries migration 010 in databases of its own, next to the local test copy: empty, on top of 009 with data in it, twice,
// taken back, and put in again. Needs `node scripts/fence-db.mjs start`. Never talks to anything but this computer.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

const PG = process.env.FENCE_PG_BIN || 'C:\\Program Files\\PostgreSQL\\17\\bin', NAME = 'elevaris_fence_migrate'
const psql = (database, ...args) => execFileSync(join(PG, 'psql.exe'), ['-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-p', '55432', '-U', 'postgres', '-d', database, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PGCLIENTENCODING: 'UTF8', PGOPTIONS: '-c client_min_messages=warning' } }).trim()
const sql = (text) => psql(NAME, '-c', text), file = (path) => psql(NAME, '-f', path)
const refused = (text, why) => assert.throws(() => sql(text), why)
const files = readdirSync('supabase/migrations').filter((name) => /^\d+.*\.sql$/.test(name)).sort()
const NEW = 'supabase/migrations/010_fence_standalone.sql', UNDO = 'docs/fence-010-rollback.sql'
/** Every table, column, check, index, right and function in words, so two databases can be compared. */
const shape = () => sql(`select string_agg(line, E'\\n' order by line) from (
  select 'column ' || table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable || ' ' || coalesce(column_default, '') as line from information_schema.columns where table_schema = 'public' and table_name like 'fence%'
  union all select 'check ' || conrelid::regclass || ' ' || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace and conrelid::regclass::text like 'fence%'
  union all select 'index ' || indexdef from pg_indexes where schemaname = 'public' and tablename like 'fence%'
  union all select 'right ' || table_name || ' ' || grantee || ' ' || privilege_type from information_schema.role_table_grants where table_schema = 'public' and table_name like 'fence%'
  union all select 'function ' || oid::regprocedure || ' ' || md5(prosrc) || ' ' || coalesce(proacl::text, '') from pg_proc where pronamespace = 'public'::regnamespace and proname like 'fence%'
  union all select 'rls ' || relname || ' ' || relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relname like 'fence%'
) all_lines`)
const fresh = (upTo) => {
  psql('postgres', '-c', `drop database if exists ${NAME} with (force)`); psql('postgres', '-c', `create database ${NAME}`)
  sql(`grant usage on schema public to anon, authenticated, service_role; alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant all on functions to anon, authenticated, service_role`)
  for (const name of files.filter((item) => Number(item.slice(0, 3)) <= upTo)) file(join('supabase/migrations', name))
}
let passed = 0
const step = (name, body) => { body(); passed += 1; console.log(`ok    ${name}`) }

let whole = '', nine = ''
step('an empty database takes 001 to 010', () => { fresh(10); whole = shape() })
step('010 can run twice and changes nothing the second time', () => { file(NEW); assert.equal(shape(), whole) })

const ONE = '10000000-0000-4000-8000-000000000001', LEAD = '20000000-0000-4000-8000-000000000001', JOB = '30000000-0000-4000-8000-000000000001'
const rows = () => sql(`select (select count(*) from fence_configurators) || ' ' || (select count(*) from fence_versions) || ' ' || (select md5(string_agg(request::text || reference, '')) from fence_leads) || ' ' || (select string_agg(channel || status || attempts || coalesce(provider_id, ''), ',' order by channel) from fence_deliveries) || ' ' || (select count(*) from fence_events) || ' ' || (select count(*) from fence_tokens)`)
let before = ''
step('a database with 009 and data in it', () => {
  fresh(9); nine = shape()
  sql(`insert into fence_configurators (id, slug, name, mode, status) values ('${ONE}', 'upgrade-fence', 'Upgrade Fence', 'live', 'live');
    select fence_save_version('${ONE}', '{"site": {"mode": "live", "name": "Upgrade Fence"}, "office": {}}', '', null); select fence_publish('${ONE}', (select id from fence_versions limit 1));
    insert into fence_leads (id, configurator_id, version_id, idempotency_key, reference, request) values ('${LEAD}', '${ONE}', (select id from fence_versions limit 1), 'key-before-the-upgrade', 'F-OLD001', '{"contact": {"firstName": "Old"}}');
    insert into fence_deliveries (id, configurator_id, lead_id, channel, status, attempts, provider_id) values ('${JOB}', '${ONE}', '${LEAD}', 'email', 'sent', 1, 'old-mail'), (gen_random_uuid(), '${ONE}', '${LEAD}', 'webhook', 'held', 0, null);
    insert into fence_events (configurator_id, event, event_key, traffic) values ('${ONE}', 'homepage_viewed', 'k1', 'live');
    insert into fence_tokens (configurator_id, lead_id, audience, token_hash, expires_at) values ('${ONE}', '${LEAD}', 'staff', 'hash', now() + interval '1 day')`)
  before = rows()
})
step('010 on top keeps every row and ends in the same shape as an empty one', () => { file(NEW); assert.equal(rows(), before); assert.equal(shape(), whole) })
step('the code that is online now keeps working after 010', () => {
  const answer = JSON.parse(sql(`select fence_submit('${ONE}', (select id from fence_versions limit 1), 'live', false, 'key-of-the-old-code', 'F-OLD002', '{}', null, null, '[]', array['email'], 'pending', null, 100)`)); assert.equal(answer.state, 'saved')
})
step('new functions: one request with its jobs, a repeat, a report from the email service', () => {
  const save = () => JSON.parse(sql(`select fence_submit_jobs('${ONE}', (select id from fence_versions limit 1), 'live', false, 'key-after-the-upgrade', 'F-NEW001', '{}', null, null, '[]', '[{"channel": "email", "status": "held", "error": "delivery-off"}]', '{"source": "google"}', 100)`))
  assert.equal(save().state, 'saved'); assert.equal(save().state, 'known'); assert.equal(sql(`select count(*) from fence_deliveries d join fence_leads l on l.id = d.lead_id where l.reference = 'F-NEW001'`), '1')
  const report = (id, outcome) => sql(`select fence_mail_event('${id}', '${JOB}', 'old-mail', '${outcome}', now())`)
  assert.equal(report('message-1', 'delivered'), 'noted'); assert.equal(report('message-1', 'delivered'), 'repeat'); assert.equal(report('message-2', 'bounced'), 'noted'); assert.equal(report('message-3', 'delivered'), 'noted')
  assert.equal(sql(`select outcome from fence_deliveries where id = '${JOB}'`), 'bounced', 'a late “delivered” does not hide a bounce')
})
step('rules: no second claim, no odd values', () => {
  sql(`insert into fence_domains (configurator_id, host, token) values ('${ONE}', 'design.example.com', 't')`)
  refused(`insert into fence_domains (configurator_id, host, token) values ('${ONE}', 'design.example.com', 'x')`, /unique/); refused(`insert into fence_domains (configurator_id, host, token) values ('${ONE}', 'Design.Example.com', 'x')`, /check/)
  refused(`insert into fence_domains (configurator_id, host, token, status) values ('${ONE}', 'a.example.com', 'x', 'on')`, /check/); refused(`update fence_deliveries set outcome = 'opened'`, /check/)
  refused(`update fence_leads set visit = '{}' where reference = 'F-NEW001'`, /./)
})
step('a visitor with a public key sees and does nothing', () => {
  for (const role of ['anon', 'authenticated']) {
    for (const table of ['fence_recipients', 'fence_mail_events', 'fence_domains', 'fence_leads', 'fence_deliveries']) refused(`set role ${role}; select * from ${table}`, /permission denied/)
    refused(`set role ${role}; select fence_mail_event('message-9', null, 'x', 'delivered', now())`, /permission denied/)
    refused(`set role ${role}; select fence_submit_jobs('${ONE}', null, 'live', false, 'k', 'r', '{}', null, null, '[]', '[]', null, 1)`, /permission denied/)
  }
})
step('taken back: the shape of 009 again, requests and deliveries stay', () => {
  const kept = rows(); file(UNDO); assert.equal(shape(), nine); assert.equal(rows(), kept)
  assert.equal(JSON.parse(sql(`select fence_submit('${ONE}', (select id from fence_versions limit 1), 'live', false, 'key-after-going-back', 'F-OLD003', '{}', null, null, '[]', array['email'], 'pending', null, 100)`)).state, 'saved')
})
step('taking it back twice and putting it in again works', () => { file(UNDO); file(NEW); assert.equal(shape(), whole) })
psql('postgres', '-c', `drop database if exists ${NAME} with (force)`)
console.log(`\n${passed} ok`)
