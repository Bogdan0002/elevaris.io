import { LAUNCH_MONTHLY_PRICE, STRIPE_CHECKOUT_URLS } from './pricing'

/** What new shops pay once the launch price ends. */
export const NEXT_MONTHLY_PRICE = 197

// Both have to be set before anything changes: a Stripe payment link for the new price, and the last day
// of the old one (like 2027-01-31). Until then the page says the price is going up, without a date.
const NEXT_CHECKOUT_URL = process.env.NEXT_PUBLIC_STRIPE_NEXT_PRICE_URL || ''
const LAST_DAY = process.env.NEXT_PUBLIC_LAUNCH_PRICE_LAST_DAY || ''

export interface PreviewPrice {
  now: number
  /** Missing once the higher price is the real one. */
  next?: number
  /** "January 31", when the last day is set. */
  lastDay?: string
  checkoutUrl: string
}

/** The one place that knows the price, so the page and the checkout can't disagree. */
export function previewPrice(at: Date = new Date(), nextUrl = NEXT_CHECKOUT_URL, lastDay = LAST_DAY): PreviewPrice {
  const launch = { now: LAUNCH_MONTHLY_PRICE, next: NEXT_MONTHLY_PRICE, checkoutUrl: STRIPE_CHECKOUT_URLS.launch }
  if (!/^https:\/\/(buy|checkout)\.stripe\.com\//.test(nextUrl) || !/^\d{4}-\d{2}-\d{2}$/.test(lastDay)) return launch
  // The day ends at midnight on the West Coast, so nobody in the US loses a few hours of it.
  const ends = new Date(`${lastDay}T00:00:00Z`).getTime() + 32 * 3_600_000
  if (Number.isNaN(ends)) return launch
  if (at.getTime() >= ends) return { now: NEXT_MONTHLY_PRICE, checkoutUrl: nextUrl }
  return { ...launch, lastDay: new Date(`${lastDay}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' }) }
}
