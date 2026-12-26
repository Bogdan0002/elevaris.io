import type { Metadata } from 'next'
import { ServicePage } from '@/components/growth/ServicePage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacySeoPage from './legacy-page'

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata('Help nearby customers find the services you offer.', 'We describe what you do and where you work, then help connect your website to your Google Business Profile.', '/seo-strategies')
  : { title: 'SEO Strategies' }

export default function SeoPage() {
  if (!growthSiteEnabled()) return <LegacySeoPage />
  return (
    <ServicePage
      h1="Help nearby customers find the services you offer."
      opening="We describe what you do and where you work, then help connect your website to your Google Business Profile."
      example="A service page lists the work you take, the towns you cover and a clear way to call or request a quote. The contact details match the business."
      scope="You keep control of the Google Business Profile and grant access when you are ready. Recurring work is keeping service and location pages accurate as the business changes. Search results vary, and rankings are not guaranteed."
      faqQ="Can you promise a ranking?"
      faqA="No. Search results vary by location, competition and what someone searches for."
      cta="See what's included"
      ctaHref="/#pricing"
    />
  )
}
