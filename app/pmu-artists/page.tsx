import type { Metadata } from 'next'
import { IndustryPage } from '@/components/growth/IndustryPage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { industryBySlug } from '@/lib/growth/industries'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyPmuPage from './legacy-page'

const industry = industryBySlug('pmu-artists')!

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata(industry.title, industry.subhead, '/pmu-artists')
  : { title: 'Permanent Makeup Websites' }

export default function PmuPage() {
  if (!growthSiteEnabled()) return <LegacyPmuPage />
  return <IndustryPage industry={industry} />
}
