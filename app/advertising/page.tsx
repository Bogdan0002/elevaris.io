import type { Metadata } from 'next'
import { ServicePage } from '@/components/growth/ServicePage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyAdvertisingPage from './legacy-page'

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata('Want more requests for a particular kind of job?', 'Elevaris Accelerator is available to businesses using Elevaris Growth. We can plan a Google or Facebook campaign around the jobs you want more of.', '/advertising')
  : { title: 'Advertising' }

export default function AdvertisingPage() {
  if (!growthSiteEnabled()) return <LegacyAdvertisingPage />
  return (
    <ServicePage
      h1="Want more requests for a particular kind of job?"
      opening="Elevaris Accelerator is available to businesses using Elevaris Growth. We can plan a Google or Facebook campaign around the jobs you want more of."
      example="An ad opens the matching service page. The customer asks for a quote. The owner follows up from the same inbox used for other inquiries. Booked work is recorded by the owner, not assumed from a click."
      scope="Advertising is optional. Management fees and ad spend are separate. Results are not guaranteed. New visitors should start with Elevaris Growth."
      faqQ="Do I need ads to use Elevaris Growth?"
      faqA="No. Advertising is optional and priced separately."
      cta="Ask about advertising"
      ctaHref="/contact-us?intent=advertising"
      secondaryCta="Explore Elevaris Growth"
      secondaryHref="/"
    />
  )
}
