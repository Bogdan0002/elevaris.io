import type { Metadata } from 'next'
import { IndustryPage } from '@/components/growth/IndustryPage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { industryBySlug } from '@/lib/growth/industries'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyRoofingPage from './legacy-page'

const industry = industryBySlug('roofing')!

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata(industry.title, industry.subhead, '/roofing')
  : { title: 'Roofing Websites' }

export default function RoofingPage() {
  if (!growthSiteEnabled()) return <LegacyRoofingPage />
  return <IndustryPage industry={industry} />
}
