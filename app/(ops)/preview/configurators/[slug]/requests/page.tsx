import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { assertOpsAccess } from '@/lib/ops/guard'
import { requestSentence } from '@/lib/fence/request'
import { MIGRATION_HINT } from '@/lib/fence/server/db'
import { leadsOf, PAGE, STAGES } from '@/lib/fence/server/leads'
import { companyBySlug } from '@/lib/fence/server/store'
import { addWalkthrough } from '../../actions'
import { Do } from '../../buttons'
import { CHANNELS, DELIVERY } from '../../names'
import { box, CompanyHead, field, Locked, Page, quiet, soft, when } from '../../ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Fence requests' }, robots: { index: false, follow: false } }

type Query = { q?: string; stage?: string; page?: string; kind?: string }
const one = (value: unknown) => (typeof value === 'string' ? value : '')

export default async function RequestsPage({ params, searchParams }: { params: { slug: string }; searchParams: Query }) {
  try { await assertOpsAccess() } catch { return <Locked /> }
  const company = await companyBySlug(params.slug).catch(() => undefined)
  if (company === undefined) return <Page><p role="alert" className={box}>{MIGRATION_HINT}</p></Page>
  if (!company) notFound()

  const search = one(searchParams.q), stage = one(searchParams.stage), kind = searchParams.kind === 'walkthrough' ? 'walkthrough' as const : 'live' as const
  const page = Math.min(1000, Math.max(1, Math.floor(Number(one(searchParams.page))) || 1))
  const { leads, total } = await leadsOf(company.id, { kind, search, stage, page })
  const base = `/preview/configurators/${company.slug}/requests`
  const link = (patch: Query) => { const query = new URLSearchParams(Object.entries({ q: search, stage, kind: kind === 'live' ? '' : kind, ...patch }).filter((entry): entry is [string, string] => Boolean(entry[1]))); return `${base}${query.size ? `?${query}` : ''}` }
  const pages = Math.max(1, Math.ceil(total / PAGE))

  return (
    <Page>
      <CompanyHead company={company} tab="/requests" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Kind of request" className="flex gap-2">{([['live', 'Real requests'], ['walkthrough', 'Made up, for a walkthrough']] as const).map(([id, text]) => <Link key={id} href={link({ kind: id === 'live' ? '' : id, stage: '', q: '' })} aria-current={id === kind ? 'page' : undefined} className={`${quiet} ${id === kind ? 'border-[#FF6A55]' : ''}`}>{text}</Link>)}</nav>
        {kind === 'walkthrough' ? <Do run={addWalkthrough.bind(null, company.slug)}>Add a made-up request</Do> : null}
      </div>
      {kind === 'walkthrough' ? <p className={soft}>These show a company what a request looks like. They hold no real person, are never sent and never counted.</p>
        : company.mode === 'demo' ? <p className={soft}>This is a demo. What visitors send stays in their own browser and never arrives here.</p> : null}
      <form className="grid gap-2 sm:grid-cols-[1fr_12rem_auto]" action={base}>
        {kind === 'walkthrough' ? <input type="hidden" name="kind" value="walkthrough" /> : null}
        <input type="search" name="q" aria-label="Search" placeholder="Name, email, phone, ZIP or reference" defaultValue={search} maxLength={80} className={field} />
        <select name="stage" aria-label="Stage" defaultValue={stage} className={`${field} min-h-[40px]`}><option value="">Every stage</option>{Object.entries(STAGES).map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>
        <button type="submit" className={quiet}>Search</button>
      </form>
      {leads.length ? <ul className="grid gap-3">{leads.map((lead) => {
        const { contact } = lead.request
        return (
          <li key={lead.id}><Link href={`${base}/${lead.id}`} className={`${box} grid gap-2 hover:border-white/25`}>
            <span className="flex flex-wrap items-baseline justify-between gap-2"><span className="min-w-0 break-words font-semibold">{[contact.firstName, contact.lastName].filter(Boolean).join(' ')}{contact.zip ? `, ${contact.zip}` : ''}</span><span className="text-sm text-[#B4B1BB]">{when(lead.created_at)}</span></span>
            <span className="break-words text-sm">{requestSentence(lead.request)}</span>
            <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#B4B1BB]">
              <span>{lead.reference}</span><span className="text-white">{STAGES[lead.stage]}</span>{lead.owner ? <span>Owner: {lead.owner}</span> : null}
              {lead.kind === 'walkthrough' ? <span className="text-[#F5C26B]">Made up</span> : lead.internal ? <span className="text-[#F5C26B]">Our own test</span> : null}
              {lead.deliveries.map((job) => <span key={job.id}>{CHANNELS[job.channel]}: <span className={DELIVERY[job.status][1]}>{DELIVERY[job.status][0].toLowerCase()}</span></span>)}
            </span>
          </Link></li>
        )
      })}</ul> : <p className={`${box} text-sm text-[#B4B1BB]`}>{search || stage ? 'Nothing matches this search.' : kind === 'walkthrough' ? 'No made-up request yet.' : 'No requests yet.'}</p>}
      {pages > 1 ? <nav aria-label="Pages" className="flex items-center gap-3 text-sm">{page > 1 ? <Link className={quiet} href={link({ page: String(page - 1) })}>Newer</Link> : null}<span className="text-[#B4B1BB]">Page {page} of {pages}, {total} requests</span>{page < pages ? <Link className={quiet} href={link({ page: String(page + 1) })}>Older</Link> : null}</nav> : null}
    </Page>
  )
}
