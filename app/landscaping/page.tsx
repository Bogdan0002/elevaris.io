import type { Metadata } from 'next'
import { IndustryPage } from '@/components/growth/IndustryPage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { industryBySlug } from '@/lib/growth/industries'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyLandscapingPage from './legacy-page'

const industry = industryBySlug('landscaping')!

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata(industry.title, industry.subhead, '/landscaping')
  : { title: 'Landscaping Websites' }

export default function LandscapingPage() {
  if (!growthSiteEnabled()) return <LegacyLandscapingPage />
  return <IndustryPage industry={industry} />
}
