import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import LandingEntry from '@/components/templates/fence/v1/LandingEntry'
import WebsiteEntry from '@/components/templates/fence/v1/WebsiteEntry'
import { assertOpsAccess } from '@/lib/ops/guard'
import { campaignOf } from '@/lib/fence/business'
import { companyBySlug, draftOf } from '@/lib/fence/server/store'
import { Locked } from '../../ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Draft preview' }, robots: { index: false, follow: false } }

/** The last saved draft, only for people who are logged in. It always runs as a demo, so nothing can be sent from here. */
export default async function DraftPage({ params, searchParams }: { params: { slug: string }; searchParams: { view?: string; page?: string; campaign?: string } }) {
  try { await assertOpsAccess() } catch { return <Locked /> }
  const company = await companyBySlug(params.slug)
  if (!company) notFound()
  const { site } = await draftOf(company)
  const view: 'home' | 'designer' | 'planner' = searchParams.view === 'designer' ? 'designer' : searchParams.view === 'plan' && site.features.planner ? 'planner' : 'home'
  // Without a full homepage the landing page is the page. With both, the address says which one.
  const landing = (site.pages === 'landing' || (site.pages === 'both' && (searchParams.page === 'landing' || searchParams.campaign))) ? { campaign: campaignOf(site, searchParams.campaign), mainSite: site.mainSite } : undefined
  const props = { business: { ...site, ads: undefined, mode: 'demo' as const, pricing: 'request-only' as const, notice: 'Draft preview. Nothing is sent.' }, view, analytics: false, mapKey: null }
  return landing ? <LandingEntry {...props} landing={landing} /> : <WebsiteEntry {...props} />
}
