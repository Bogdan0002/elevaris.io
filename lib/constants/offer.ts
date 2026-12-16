import { LAUNCH_MONTHLY_PRICE } from './pricing'

// Bump when the preview sales UI changes meaningfully; stored on funnel events for before/after comparison.
// v1 = small collapsed widget (events without a version), v2 = sticky sales bar + offer panel.
export const OFFER_UI_VERSION = 'v2'

export type OfferSource = 'mobile_bar' | 'desktop_card' | 'end_section' | 'offer_panel'

export const OFFER_SOURCES: readonly OfferSource[] = ['mobile_bar', 'desktop_card', 'end_section', 'offer_panel']

// The standard subscription shown on every personalized preview. Features must stay within the
// Launch plan (see getBasePricingTiers) — Growth-only items like SMS automation are excluded on purpose.
export const PREVIEW_OFFER = {
  plan: 'launch',
  monthlyPrice: LAUNCH_MONTHLY_PRICE,
  price: `$${LAUNCH_MONTHLY_PRICE}`,
  terms: ['No setup fee', 'Cancel anytime'],
  included: [
    'Professionally designed website, customized for your business',
    'Optimized for mobile and desktop',
    'Hosting, SSL security and maintenance',
    'Connected to your own domain',
    'Quote and contact forms with email alerts',
    'CRM to keep track of every lead',
    'Google reviews button, service-area map and local SEO basics',
    'Updates within the standard plan scope and ongoing support',
  ],
  steps: [
    { title: 'Subscribe', text: `Activate your $${LAUNCH_MONTHLY_PRICE}/month plan through secure Stripe checkout.` },
    { title: 'Customize', text: 'Tell us about your business and any changes you want through our short onboarding form.' },
    { title: 'Go live', text: 'We finalize the website, connect your domain and handle all of the technical setup.' },
  ],
  trust: ['Secure checkout by Stripe', 'Hosting & management included'],
  contact: {
    name: 'Dan',
    phoneLabel: '(855) 532-7511',
    phoneHref: 'tel:+18555327511',
    path: '/contact-us',
  },
} as const

export function previewCheckoutHref(attributionId: string | undefined, source: OfferSource): string {
  const params = new URLSearchParams({ plan: PREVIEW_OFFER.plan, ui: OFFER_UI_VERSION, src: source })
  if (attributionId) params.set('ref', attributionId)
  return `/api/checkout?${params.toString()}`
}
