import { LAUNCH_MONTHLY_PRICE } from '@/lib/constants/pricing'

// Public Growth copy uses the current safe checkout price until the founding ledger is activated.
// Do not show a remaining founding count until verified awards exist.
export const GROWTH_OFFER = {
  name: 'Elevaris Growth',
  monthlyPrice: LAUNCH_MONTHLY_PRICE,
  price: `$${LAUNCH_MONTHLY_PRICE}`,
  checkoutPlan: 'launch' as const,
  foundingActive: false,
  regularPriceReady: false,
  supportingLine: 'From the first search to the follow-up after the job, we set it up and keep it running for you.',
  terms: ['No setup fee', 'Cancel anytime'],
  nextStep: "After you subscribe, we'll collect your business details, agree on changes and connect your domain before launch.",
  included: [
    'A custom website with hosting, maintenance and routine updates',
    'Local search setup for your services and area',
    'Quote forms, website chat and a mobile app for conversations',
    'A customer record and job tracker from first inquiry to booked work',
    'Automated follow-ups on open requests, with consent',
    'Automatic replies to missed calls on your connected number',
    'Review requests after completed jobs',
  ],
  dependencies: [
    'Missed-call texts need a connected business number.',
    'SMS follow-ups need customer consent.',
    'Google Business Profile connection needs owner access.',
  ],
} as const

export function growthCheckoutHref(attributionId?: string): string {
  const params = new URLSearchParams({ plan: GROWTH_OFFER.checkoutPlan, ui: 'v3', src: 'offer_panel' })
  if (attributionId) params.set('ref', attributionId)
  return `/api/checkout?${params.toString()}`
}
