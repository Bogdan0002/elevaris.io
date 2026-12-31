// Calls the protected delivery run: tries waiting emails again and deletes requests that are past their time.
//   node scripts/fence-deliver.mjs                    once, for a scheduler
//   node scripts/fence-deliver.mjs --every 300        again and again, every 300 seconds
// FENCE_SITE_URL is the address of the app, CRON_SECRET the secret both sides know. The secret is never printed.
// Ends with 1 when the run itself failed and with 2 when something needs a person, so a scheduler can raise an alarm.
// `node scripts/fence-db.mjs deliver` does the same against the local copy.

const site = (process.env.FENCE_SITE_URL ?? '').replace(/\/$/, ''), secret = process.env.CRON_SECRET
const every = process.argv.includes('--every') ? Number(process.argv[process.argv.indexOf('--every') + 1]) : 0
if (!secret || !site) { console.error('Set FENCE_SITE_URL and CRON_SECRET first'); process.exit(1) }
// Anything else would send the secret in the clear.
if (!site.startsWith('https://') && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(site)) { console.error('FENCE_SITE_URL has to start with https://'); process.exit(1) }
if (every && !(every >= 30)) { console.error('Use at least 30 seconds'); process.exit(1) }

async function run() {
  const time = new Date().toISOString()
  try {
    const answer = await fetch(`${site}/api/fence/deliver`, { headers: { authorization: `Bearer ${secret}` }, redirect: 'error', signal: AbortSignal.timeout(65_000) })
    if (!answer.ok) { console.error(`${time} the run answered ${answer.status}`); return 1 }
    const { sent, again, failed, held, deleted, attention } = await answer.json()
    const open = Object.entries(attention).filter(([, count]) => count)
    console.log(`${time} sent ${sent}, again later ${again}, failed ${failed}, held ${held}, deleted ${deleted}${open.length ? `. NEEDS A LOOK: ${open.map(([name, count]) => `${count} ${name}`).join(', ')}` : ''}`)
    return open.length ? 2 : 0
  } catch (error) { console.error(`${time} no answer: ${error?.name ?? 'error'}`); return 1 }
}

let last = await run()
if (!every) process.exit(last)
for (;;) { await new Promise((done) => setTimeout(done, every * 1000)); last = await run() }
