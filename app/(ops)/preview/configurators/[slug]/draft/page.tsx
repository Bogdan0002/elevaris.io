import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import FenceSite from '@/components/templates/fence/v1/FenceSite'
import { assertOpsAccess } from '@/lib/ops/guard'
import { companyBySlug, draftOf } from '@/lib/fence/server/store'
import { Locked } from '../../ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Draft preview' }, robots: { index: false, follow: false } }

/** The last saved draft, only for people who are logged in. It always runs as a demo, so nothing can be sent from here. */
export default async function DraftPage({ params, searchParams }: { params: { slug: string }; searchParams: { view?: string } }) {
  try { await assertOpsAccess() } catch { return <Locked /> }
  const company = await companyBySlug(params.slug)
  if (!company) notFound()
  const { site } = await draftOf(company)
  const view = searchParams.view === 'designer' ? 'designer' : searchParams.view === 'plan' && site.features.planner ? 'planner' : 'home'
  return <FenceSite business={{ ...site, mode: 'demo', pricing: 'request-only', notice: 'Draft preview. Nothing is sent.' }} view={view} analytics={false} mapKey={null} />
}
