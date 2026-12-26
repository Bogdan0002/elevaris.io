import type { Metadata } from 'next'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { industryBySlug } from '@/lib/growth/industries'
import { growthMetadata } from '@/lib/growth/metadata'

const industry = industryBySlug('car-detailing')!

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata(industry.title, industry.subhead, '/car-detailing')
  : {
      title: 'Car Detailing Business Websites & CRM | Auto Detailing Software',
      description: 'Professional car detailing business websites with automated lead capture, booking systems, and client management.',
      alternates: { canonical: 'https://elevaris.app/car-detailing' },
    }

export default function CarDetailingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
