import type { Metadata } from 'next'
import { ServicePage } from '@/components/growth/ServicePage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacySupportPage from './legacy-page'

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata('Changed your hours? Send us the update.', 'When you add a service, change your hours or have new photos, send us the details. We handle routine edits and maintenance.', '/ongoing-support')
  : { title: 'Ongoing Support' }

export default function SupportPage() {
  if (!growthSiteEnabled()) return <LegacySupportPage />
  return (
    <ServicePage
      h1="Changed your hours? Send us the update."
      opening="When you add a service, change your hours or have new photos, send us the details. We handle routine edits and maintenance."
      example="You close early on Friday. You send the new hours. We update the website so customers see the change."
      scope="Small edits cover hours, services, photos and form questions. New integrations, extra pages and redesigns are scoped before work starts. Published support hours and response times are not confirmed yet."
      faqQ="Is every change included?"
      faqA="Routine content edits are included. Larger builds are quoted before we start."
      cta="Contact support"
      ctaHref="/contact-us?intent=support"
    />
  )
}
