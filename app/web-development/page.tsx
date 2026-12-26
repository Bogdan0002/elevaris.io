import type { Metadata } from 'next'
import { ServicePage } from '@/components/growth/ServicePage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyWebPage from './legacy-page'

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata('Give customers a way to ask for a quote after hours.', 'We build your pages, connect the forms to your inbox and look after hosting and updates.', '/web-development')
  : { title: 'Web Development' }

export default function WebPage() {
  if (!growthSiteEnabled()) return <LegacyWebPage />
  return (
    <ServicePage
      h1="Give customers a way to ask for a quote after hours."
      opening="We build your pages, connect the forms to your inbox and look after hosting and updates."
      example="A homeowner sends a test inquiry after close. The request lands in the owner inbox with the job details and a way to reply."
      scope="We connect your domain, test the forms and confirm the site works on a phone before launch. Hosting and routine updates stay with Elevaris while the subscription is active."
      faqQ="Do I need a new domain?"
      faqA="No. We can connect a domain you already own, or help you get one."
      cta="Get a free preview"
      ctaHref="/contact-us?intent=preview"
    />
  )
}
