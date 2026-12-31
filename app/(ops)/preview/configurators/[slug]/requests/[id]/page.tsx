import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { assertOpsAccess } from '@/lib/ops/guard'
import { ProjectDetails } from '@/app/fence/shared/PlanPicture'
import { designQuery } from '@/lib/fence/design'
import { missingInfo, requestedLook, requestSentence } from '@/lib/fence/request'
import { SOURCE_LABELS } from '@/lib/fence/source'
import { REASONS } from '@/lib/fence/server/delivery'
import { leadOf } from '@/lib/fence/server/leads'
import { siteAddress } from '@/lib/fence/server/readiness'
import { companyBySlug, publicPath } from '@/lib/fence/server/store'
import { linksOf } from '@/lib/fence/server/tokens'
import { sendAgain } from '../../../actions'
import { Do } from '../../../buttons'
import { CHANNELS, stateOf } from '../../../names'
import { CompanyHead, Locked, Page, quiet, Section, soft, when } from '../../../ui'
import { Links, Work } from './Work'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Fence request' }, robots: { index: false, follow: false } }

const dollars = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

export default async function RequestPage({ params }: { params: { slug: string; id: string } }) {
  try { await assertOpsAccess() } catch { return <Locked /> }
  const company = await companyBySlug(params.slug)
  const lead = company && await leadOf(company.id, params.id)
  if (!company || !lead) notFound()
  const links = await linksOf(company.id, lead.id)
  const { request, estimate } = lead, { contact } = request, look = requestedLook(request)

  return (
    <Page>
      <CompanyHead company={company} tab="/requests" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0"><h2 className="break-words text-xl font-semibold">{[contact.firstName, contact.lastName].filter(Boolean).join(' ')}</h2><p className={soft}>{lead.reference} · {when(lead.created_at)}{lead.kind === 'walkthrough' ? ' · Made up, no real person' : lead.internal ? ' · Our own test' : ''}</p></div>
        <div className="flex flex-wrap gap-2">
          <a className={quiet} href={`/api/fence/document?company=${company.slug}&lead=${lead.id}`} target="_blank" rel="noreferrer">Open PDF</a>
          {look && company.status === 'live' ? <a className={quiet} href={`${publicPath(company.slug)}?${designQuery(look)}`} target="_blank" rel="noreferrer">Open design</a> : null}
        </div>
      </div>
      {lead.warnings.length ? <ul className="grid gap-1 rounded-lg border border-[#F5C26B]/50 p-3 text-sm text-[#F5C26B]">{lead.warnings.map((text) => <li key={text}>{text}</li>)}</ul> : null}

      <Section title="Contact">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {([['Phone', contact.phone && <a className="underline underline-offset-4" href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</a>], ['Email', contact.email && <a className="break-all underline underline-offset-4" href={`mailto:${contact.email}`}>{contact.email}</a>], ['ZIP', contact.zip], ['Address', contact.address], ['Prefers', contact.method === 'phone' ? 'Phone' : 'Email'], ['Other messages', contact.marketing ? 'Said yes' : 'Did not say yes. Only write about this request'], ['Came from', lead.visit && [SOURCE_LABELS[lead.visit.source], lead.visit.page && `page ${lead.visit.page}`, lead.visit.utm_campaign && `campaign ${lead.visit.utm_campaign}`].filter(Boolean).join(', ')]] as const).map(([name, value]) => <div key={name}><dt className="text-[#B4B1BB]">{name}</dt><dd className="mt-0.5 break-words">{value || 'Not given'}</dd></div>)}
        </dl>
      </Section>

      <Section title="Project" hint={requestSentence(request)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a stored picture, not a file of this site */}
        <ProjectDetails request={request} label="text-[#B4B1BB]" picture={lead.picture ? <figure><img src={lead.picture.src} alt={requestSentence(request)} className="w-full rounded-lg" />{lead.picture.kind === 'matching-render' ? <figcaption className="mt-1 text-xs text-[#B4B1BB]">A similar example, not the exact design.</figcaption> : null}</figure> : null} />
        <div className="mt-5 border-t border-white/10 pt-4 text-sm"><h3 className="font-semibold">Still to ask</h3><ul className="mt-2 list-disc pl-5">{missingInfo(request).map((item) => <li key={item}>{item}</li>)}</ul></div>
      </Section>

      {estimate ? <Section title="Price range" hint="Only for the company. The homeowner sees the two ends of the range at most.">
        {estimate.status === 'manual' ? <ul className="grid gap-1 text-sm">{estimate.reasons.map((text) => <li key={text}>{text}</li>)}</ul> : <>
          <p className="text-lg font-semibold">{dollars(estimate.lowCents)} to {dollars(estimate.highCents)}</p><p className={soft}>Preliminary. Made with rates version {estimate.ratesVersion}.</p>
          <ul className="mt-3 grid gap-1 text-sm">{estimate.lines.map((line, i) => <li key={i} className="flex justify-between gap-4 border-b border-white/5 pb-1"><span>{line.label}, {line.quantity}</span><span className="tabular-nums">{dollars(line.cents)}</span></li>)}</ul>
          <ul className="mt-3 grid gap-1 text-sm text-[#B4B1BB]">{estimate.assumptions.map((text) => <li key={text}>{text}</li>)}</ul></>}
      </Section> : null}

      <Work slug={company.slug} id={lead.id} initial={{ stage: lead.stage, owner: lead.owner, notes: lead.notes }} />

      <Section title="Delivery" hint={lead.kind === 'walkthrough' ? 'A made-up request is never sent.' : 'The request is saved here, whatever happens to a delivery.'}>
        {lead.deliveries.length ? <ul className="grid gap-3 text-sm">{lead.deliveries.map((job) => (
          <li key={job.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-3 last:border-0 last:pb-0">
            <div className="min-w-0"><p>{CHANNELS[job.channel]}: <span className={stateOf(job)[1]}>{stateOf(job)[0]}</span></p>
              <p className="text-[#B4B1BB]">{[`${job.attempts} ${job.attempts === 1 ? 'try' : 'tries'}`, job.sent_at && `accepted ${when(job.sent_at)}`, job.outcome && job.outcome_at && `${stateOf(job)[0].toLowerCase()} ${when(job.outcome_at)}`, job.status === 'pending' && `next try after ${when(job.next_try_at)}`, job.last_error && (REASONS[job.last_error] ?? 'Something went wrong.')].filter(Boolean).join('. ')}</p></div>
            {job.last_error === 'maybe-sent' && job.status !== 'sent' ? <Do run={sendAgain.bind(null, company.slug, lead.id, job.id, true)} ask="Is it really not in their mailbox? Otherwise they get it twice." yes="Send it again">Send again</Do>
              : job.status === 'sent' && job.channel === 'email' && (job.outcome === 'bounced' || job.outcome === 'failed') ? <Do run={sendAgain.bind(null, company.slug, lead.id, job.id, true)} ask="It goes to the confirmed addresses of the published settings. Is the wrong one corrected?" yes="Send it again">Send again</Do>
                : ['failed', 'held', 'pending'].includes(job.status) ? <Do run={sendAgain.bind(null, company.slug, lead.id, job.id)}>Try now</Do> : null}
          </li>
        ))}</ul> : <p className={soft}>Nothing to deliver.</p>}
      </Section>

      <Links slug={company.slug} id={lead.id} site={siteAddress()} links={links.map((link) => ({ id: link.id, audience: link.audience, until: when(link.expires_at), state: link.revoked_at ? 'off' as const : Date.parse(link.expires_at) < Date.now() ? 'over' as const : 'on' as const }))} />
    </Page>
  )
}
