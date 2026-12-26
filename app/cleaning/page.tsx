import type { Metadata } from 'next'
import { IndustryPage } from '@/components/growth/IndustryPage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { industryBySlug } from '@/lib/growth/industries'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyCleaningPage from './legacy-page'

const industry = industryBySlug('cleaning')!

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata(industry.title, industry.subhead, '/cleaning')
  : { title: 'Cleaning Business Websites' }

export default function CleaningPage() {
  if (!growthSiteEnabled()) return <LegacyCleaningPage />
  return <IndustryPage industry={industry} />
}
