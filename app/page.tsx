import type { Metadata } from 'next'
import { GrowthHome } from '@/components/growth/GrowthHome'
import { growthSiteEnabled } from '@/lib/growth/flag'
import LegacyHomePage from './home/legacy-page'

export const metadata: Metadata = growthSiteEnabled()
  ? {
      title: { absolute: 'Elevaris Growth for Local Service Businesses | Elevaris' },
      description: 'Help local customers find you and turn more inquiries into booked work with a managed website, missed-call texts and follow-ups from Elevaris Growth.',
      alternates: { canonical: 'https://elevaris.app/' },
      openGraph: {
        title: 'Elevaris Growth for Local Service Businesses | Elevaris',
        description: 'Help local customers find you and turn more inquiries into booked work with a managed website, missed-call texts and follow-ups from Elevaris Growth.',
        url: 'https://elevaris.app/',
      },
      twitter: {
        title: 'Elevaris Growth for Local Service Businesses | Elevaris',
        description: 'Help local customers find you and turn more inquiries into booked work with a managed website, missed-call texts and follow-ups from Elevaris Growth.',
      },
    }
  : {}

export default function HomeAliasPage() {
  if (!growthSiteEnabled()) return <LegacyHomePage />
  return <GrowthHome />
}