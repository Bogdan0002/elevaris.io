import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { assertOpsAccess } from '@/lib/ops/guard'
import { MIGRATION_HINT } from '@/lib/fence/server/db'
import { readiness, siteAddress } from '@/lib/fence/server/readiness'
import { companyBySlug, draftOf, isFictional, versionsOf } from '@/lib/fence/server/store'
import { box, CompanyHead, Locked, Page } from '../ui'
import { Editor } from './Editor'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Configurator settings' }, robots: { index: false, follow: false } }

export default async function ConfiguratorPage({ params }: { params: { slug: string } }) {
  try { await assertOpsAccess() } catch { return <Locked /> }
  const company = await companyBySlug(params.slug).catch(() => undefined)
  if (company === undefined) return <Page><p role="alert" className={box}>{MIGRATION_HINT}</p></Page>
  if (!company) notFound()
  const [settings, versions] = await Promise.all([draftOf(company).catch(() => null), versionsOf(company)])
  const number = (id: string | null) => versions.find((version) => version.id === id)?.number ?? null
  return (
    <Page>
      <CompanyHead company={company} tab="" />
      {settings
        ? <Editor company={company} initial={settings} draft={number(company.draft_id)} published={number(company.published_id)} settingsReady={readiness(settings)} fictional={isFictional(company.slug)} site={siteAddress()} />
        : <p role="alert" className={box}>The last saved settings can not be read. Go to “Links and versions” and go back to an earlier version.</p>}
    </Page>
  )
}
