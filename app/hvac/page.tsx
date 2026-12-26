import type { Metadata } from 'next'
import { IndustryPage } from '@/components/growth/IndustryPage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { industryBySlug } from '@/lib/growth/industries'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyHvacPage from './legacy-page'

const industry = industryBySlug('hvac')!

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata(industry.title, industry.subhead, '/hvac')
  : { title: 'HVAC Websites' }

export default function HvacPage() {
  if (!growthSiteEnabled()) return <LegacyHvacPage />
  return <IndustryPage industry={industry} />
}
