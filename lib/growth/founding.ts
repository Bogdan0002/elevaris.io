export const FOUNDING_CAMPAIGN = 'growth-founding-20'
export const FOUNDING_CAP = 20

export type FoundingAwardState = 'held' | 'awarded' | 'released' | 'refunded' | 'disputed'

export interface FoundingLedgerRow {
  businessKey: string
  campaign: string
  state: FoundingAwardState
  providerEventId?: string
  livemode: boolean
  amountCents: number
  product: string
}

export function publicRemaining(rows: FoundingLedgerRow[], campaign = FOUNDING_CAMPAIGN, cap = FOUNDING_CAP): number {
  const awarded = new Set(
    rows
      .filter((row) => row.campaign === campaign && row.state === 'awarded' && row.livemode)
      .map((row) => row.businessKey),
  )
  return Math.max(0, Math.min(cap, cap - awarded.size))
}

export function occupiedSlots(rows: FoundingLedgerRow[], campaign = FOUNDING_CAMPAIGN): number {
  const keys = new Set(
    rows
      .filter((row) => row.campaign === campaign && (row.state === 'awarded' || row.state === 'held') && row.livemode)
      .map((row) => row.businessKey),
  )
  return keys.size
}

export function canReserve(rows: FoundingLedgerRow[], businessKey: string, campaign = FOUNDING_CAMPAIGN, cap = FOUNDING_CAP): boolean {
  const existing = rows.find((row) => row.campaign === campaign && row.businessKey === businessKey && (row.state === 'held' || row.state === 'awarded'))
  if (existing) return true
  return occupiedSlots(rows, campaign) < cap
}

export function qualifiesPayment(input: {
  livemode: boolean
  paid: boolean
  amountCents: number
  expectedAmountCents: number
  product: string
  expectedProduct: string
  renewal?: boolean
  trial?: boolean
}): boolean {
  if (!input.livemode || !input.paid || input.renewal || input.trial) return false
  if (input.amountCents !== input.expectedAmountCents) return false
  return input.product === input.expectedProduct
}

export function foundingLabel(remaining: number | null): string | null {
  if (remaining === null) return null
  if (remaining <= 0) return 'Founding spots are currently reserved. Check again shortly.'
  if (remaining === 1) return '1 founding spot left'
  return `${remaining} founding spots left`
}
