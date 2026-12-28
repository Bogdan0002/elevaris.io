import { LAUNCH_MONTHLY_PRICE } from './pricing'

// Stored on funnel events for before/after comparison.
// v1 = small collapsed widget, v2 = price-first sticky bar + offer panel (former Variant A),
// v3 = value-first presentation (former Variant B), v4 = Smart Website demo with the price after the recap.
// Every preview shows v4. The A/B test between v2 and v3 has ended; its events keep their old version.
export const OFFER_UI_VERSION = 'v4'

export type OfferSource = 'mobile_bar' | 'desktop_card' | 'end_section' | 'offer_panel'

export const OFFER_SOURCES: readonly OfferSource[] = ['mobile_bar', 'desktop_card', 'end_section', 'offer_panel']

// The standard subscription shown on every personalized preview. Checkout stays at the $99 monthly price.
export const PREVIEW_OFFER = {
  plan: 'launch',
  monthlyPrice: LAUNCH_MONTHLY_PRICE,
  price: `$${LAUNCH_MONTHLY_PRICE}`,
  terms: ['No setup fee', 'Cancel anytime'],
  included: [
    'Smart Website, customized for your business',
    'Optimized for mobile and desktop',
    'Hosting, SSL security and maintenance',
    'Connected to your own domain',
    'Quote and contact forms with email alerts',
    'Missed-call text-back',
    'Mobile app and CRM to keep track of every lead',
    'Automatic Google review requests, service-area map and local SEO',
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
    phoneLabel: '+1 888-789-9621',
    phoneHref: 'tel:+18887899621',
    path: '/contact-us',
  },
} as const

export function previewCheckoutHref(attributionId: string | undefined, source: OfferSource, uiVersion: string = OFFER_UI_VERSION): string {
  const params = new URLSearchParams({ plan: PREVIEW_OFFER.plan, ui: uiVersion, src: source })
  if (attributionId) params.set('ref', attributionId)
  return `/api/checkout?${params.toString()}`
}
