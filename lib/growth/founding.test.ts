import assert from 'node:assert/strict'
import {
  canReserve,
  foundingLabel,
  occupiedSlots,
  publicRemaining,
  qualifiesPayment,
  type FoundingLedgerRow,
} from './founding'

function award(businessKey: string, extra: Partial<FoundingLedgerRow> = {}): FoundingLedgerRow {
  return {
    businessKey,
    campaign: 'growth-founding-20',
    state: 'awarded',
    livemode: true,
    amountCents: 9900,
    product: 'launch',
    ...extra,
  }
}

assert.equal(publicRemaining([]), 20)
assert.equal(publicRemaining([award('a'), award('b'), award('c'), award('d')]), 16)
assert.equal(publicRemaining(Array.from({ length: 19 }, (_, index) => award(`biz-${index}`))), 1)
assert.equal(publicRemaining(Array.from({ length: 20 }, (_, index) => award(`biz-${index}`))), 0)
assert.equal(publicRemaining([award('a'), award('a')]), 19)
assert.equal(publicRemaining([award('test', { livemode: false })]), 20)
assert.equal(foundingLabel(null), null)
assert.equal(foundingLabel(1), '1 founding spot left')
assert.equal(foundingLabel(0), 'Founding spots are currently reserved. Check again shortly.')

const held = Array.from({ length: 19 }, (_, index) => award(`biz-${index}`))
held.push({ ...award('hold-19'), state: 'held' })
assert.equal(occupiedSlots(held), 20)
assert.equal(canReserve(held, 'new-buyer'), false)
assert.equal(canReserve(held, 'hold-19'), true)
assert.equal(publicRemaining(held), 1)

assert.equal(qualifiesPayment({ livemode: true, paid: true, amountCents: 9900, expectedAmountCents: 9900, product: 'launch', expectedProduct: 'launch' }), true)
assert.equal(qualifiesPayment({ livemode: false, paid: true, amountCents: 9900, expectedAmountCents: 9900, product: 'launch', expectedProduct: 'launch' }), false)
assert.equal(qualifiesPayment({ livemode: true, paid: true, amountCents: 9900, expectedAmountCents: 9900, product: 'launch', expectedProduct: 'launch', renewal: true }), false)
assert.equal(qualifiesPayment({ livemode: true, paid: false, amountCents: 9900, expectedAmountCents: 9900, product: 'launch', expectedProduct: 'launch' }), false)

console.log('founding tests passed')
