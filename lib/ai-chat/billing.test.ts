import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { billingEnabled, createTrialCheckout, hasInstallKey, signatureFits } from './billing'
import type { Demo } from './store'

async function run() {
  // Off unless every switch is set
  assert.equal(billingEnabled(), false)
  await assert.rejects(() => createTrialCheckout({ id: 'x' } as Demo, 'https://www.elevaris.app', false), /switched off/)
  process.env.AI_CHAT_BILLING = 'on'
  assert.equal(billingEnabled(), false)

  const secret = 'whsec_test', now = Date.now(), time = Math.floor(now / 1000), payload = '{"type":"invoice.paid"}'
  const sign = (at: number, key = secret, body = payload) => createHmac('sha256', key).update(`${at}.${body}`).digest('hex')
  assert.equal(signatureFits(payload, `t=${time},v1=${sign(time)}`, secret, now), true)
  assert.equal(signatureFits(payload, `t=${time},v1=${'0'.repeat(64)},v1=${sign(time)}`, secret, now), true)
  assert.equal(signatureFits(`${payload} `, `t=${time},v1=${sign(time)}`, secret, now), false)
  assert.equal(signatureFits(payload, `t=${time},v1=${sign(time, 'other')}`, secret, now), false)
  assert.equal(signatureFits(payload, `t=${time - 900},v1=${sign(time - 900)}`, secret, now), false)
  assert.equal(signatureFits(payload, null, secret, now), false)
  assert.equal(signatureFits(payload, `t=${time},v1=${sign(time, '')}`, '', now), false)

  const key = `evc_${'a1'.repeat(16)}`
  assert.equal(hasInstallKey(`<script src="https://x" data-elevaris-chat="${key}"></script>`, key), true)
  assert.equal(hasInstallKey(`<!-- <script data-elevaris-chat="${key}"></script> -->`, key), false)
  assert.equal(hasInstallKey(`<script data-elevaris-chat="evc_${'b2'.repeat(16)}"></script>`, key), false)
  assert.equal(hasInstallKey('<p>hello</p>', '.*'), false)
  console.log('billing.test.ts: all passed')
}
void run()
