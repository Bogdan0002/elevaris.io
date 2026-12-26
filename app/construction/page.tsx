import type { Metadata } from 'next'
import { IndustryPage } from '@/components/growth/IndustryPage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { industryBySlug } from '@/lib/growth/industries'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyConstructionPage from './legacy-page'

const industry = industryBySlug('construction')!

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata(industry.title, industry.subhead, '/construction')
  : { title: 'Construction Websites' }

export default function ConstructionPage() {
  if (!growthSiteEnabled()) return <LegacyConstructionPage />
  return <IndustryPage industry={industry} />
}
