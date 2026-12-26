import type { Metadata } from 'next'
import { ServicePage } from '@/components/growth/ServicePage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyUxPage from './legacy-page'

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata('Can customers find the right service in a few taps?', 'We put your work, service area and contact options where customers can see them on a phone.', '/ux-ui-design')
  : { title: 'UX/UI Design' }

export default function UxPage() {
  if (!growthSiteEnabled()) return <LegacyUxPage />
  return (
    <ServicePage
      h1="Can customers find the right service in a few taps?"
      opening="We put your work, service area and contact options where customers can see them on a phone."
      example="A visitor opens the service list, taps the job they need, and lands on a quote form where they can add photos."
      scope="Send us the services, photos and wording you want customers to see. Routine page edits are part of the managed website. A full redesign is scoped separately."
      faqQ="How do I request a change?"
      faqA="Send the new photos or service details. We update the page and confirm what customers will see."
      cta="See a mobile example"
      ctaHref="/auto-repair"
    />
  )
}
