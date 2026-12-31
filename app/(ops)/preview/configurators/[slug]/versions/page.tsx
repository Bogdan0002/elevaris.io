import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { assertOpsAccess } from '@/lib/ops/guard'
import { MIGRATION_HINT } from '@/lib/fence/server/db'
import { siteAddress } from '@/lib/fence/server/readiness'
import { companyBySlug, draftOf, publicPath, versionsOf } from '@/lib/fence/server/store'
import { goBack, switchOff } from '../../actions'
import { Copy, Do } from '../../buttons'
import { box, CompanyHead, Locked, Page, Section, soft, when } from '../../ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Configurator links and versions' }, robots: { index: false, follow: false } }

export default async function VersionsPage({ params }: { params: { slug: string } }) {
  try { await assertOpsAccess() } catch { return <Locked /> }
  const company = await companyBySlug(params.slug).catch(() => undefined)
  if (company === undefined) return <Page><p role="alert" className={box}>{MIGRATION_HINT}</p></Page>
  if (!company) notFound()
  const [versions, settings] = await Promise.all([versionsOf(company), draftOf(company).catch(() => null)])
  const address = siteAddress() + publicPath(company.slug)
  const links = [['Homepage', address], ['Designer', `${address}?view=designer`], ...(settings?.site.features.planner ? [['Yard plan', `${address}/plan`]] : [])]
  return (
    <Page>
      <CompanyHead company={company} tab="/versions" action={<Do run={switchOff.bind(null, company.slug, company.status !== 'disabled')} ask={company.status === 'disabled' ? undefined : 'The public page stops working. Requests stay here.'} yes="Switch off">{company.status === 'disabled' ? 'Switch on' : 'Switch off'}</Do>} />
      <Section title="Links" hint={company.status === 'live' ? undefined : 'These work after publishing.'}>
        <ul className="grid gap-3 text-sm">{links.map(([name, link]) => <li key={name} className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0"><span className="block">{name}</span><span className="break-all text-[#B4B1BB]">{link}</span></span><Copy label="Copy" text={link} /></li>)}</ul>
      </Section>
      <Section title="Versions" hint="A saved version never changes. Going back makes a new version with the old content and publishes it. Requests stay as they are.">
        {versions.length ? <ol className="grid gap-3 text-sm">{versions.map((version) => {
          const live = version.id === company.published_id
          return (
            <li key={version.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-3 last:border-0 last:pb-0">
              <div className="min-w-0"><p>Version {version.number}{live ? <span className="text-[#6FDC9C]"> · Public now</span> : version.id === company.draft_id ? <span className="text-[#F5C26B]"> · Draft</span> : null}</p>
                <p className="break-words text-[#B4B1BB]">Saved {when(version.created_at)}{version.published_at ? `, last published ${when(version.published_at)}` : ', never published'}{version.note ? `. ${version.note}` : ''}</p></div>
              {live || version.id === company.draft_id ? null : <Do run={goBack.bind(null, company.slug, version.id)} ask={`Publish the content of version ${version.number} again?${company.draft_id !== company.published_id ? ' The current draft stays in this list.' : ''}`} yes="Go back">Go back to this</Do>}
            </li>
          )
        })}</ol> : <p className={soft}>Nothing saved yet. The page uses the settings from the code. <Link className="underline underline-offset-4" href={`/preview/configurators/${company.slug}`}>Open the settings</Link> to make the first version.</p>}
      </Section>
    </Page>
  )
}
