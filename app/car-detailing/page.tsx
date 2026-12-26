import type { Metadata } from 'next'
import { IndustryPage } from '@/components/growth/IndustryPage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { industryBySlug } from '@/lib/growth/industries'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyCarDetailingPage from './legacy-page'

const industry = industryBySlug('car-detailing')!

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata(industry.title, industry.subhead, '/car-detailing')
  : { title: 'Car Detailing Websites' }

export default function CarDetailingPage() {
  if (!growthSiteEnabled()) return <LegacyCarDetailingPage />
  return <IndustryPage industry={industry} />
}
