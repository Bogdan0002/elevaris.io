import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { IndustryPage } from '@/components/growth/IndustryPage'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { industryBySlug } from '@/lib/growth/industries'
import { growthMetadata } from '@/lib/growth/metadata'
import { getPreviewSummaryByAttribution } from '@/lib/previews/repo'
import { AutoRepairSales } from './AutoRepairSales'

const industry = industryBySlug('auto-repair')!

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata(industry.title, industry.subhead, '/auto-repair')
  : {
      title: 'Auto Repair Shop Websites & Missed-Call Text-Back | Mechanic Marketing',
      description: 'Booking-first websites for auto repair shops and mechanics.',
    }

export default async function AutoRepairPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  if (growthSiteEnabled()) return <IndustryPage industry={industry} />
  const ref = (await searchParams).ref || (await cookies()).get('elevaris_ref')?.value || ''
  const preview = ref ? await getPreviewSummaryByAttribution(ref).catch(() => null) : null
  return <AutoRepairSales preview={preview} />
}
