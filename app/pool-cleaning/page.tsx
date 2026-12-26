import type { Metadata } from 'next'
import { IndustryPage } from '@/components/growth/IndustryPage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { industryBySlug } from '@/lib/growth/industries'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyPoolCleaningPage from './legacy-page'

const industry = industryBySlug('pool-cleaning')!

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata(industry.title, industry.subhead, '/pool-cleaning')
  : { title: 'Pool Cleaning Websites' }

export default function PoolCleaningPage() {
  if (!growthSiteEnabled()) return <LegacyPoolCleaningPage />
  return <IndustryPage industry={industry} />
}
