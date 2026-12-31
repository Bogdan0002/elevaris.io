import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { requestSentence } from '@/lib/fence/request'
import { leadOf } from '@/lib/fence/server/leads'
import { companyContact } from '@/lib/fence/server/store'
import { openLink } from '@/lib/fence/server/tokens'
import { consumeRateLimit } from '@/lib/ops/rate-limit'
import { callerOf } from '@/lib/fence/server/db'
import { ProjectDetails } from '../PlanPicture'

export const dynamic = 'force-dynamic'
/** Says nothing about the project, because a messenger shows the title of a link to everyone in the chat. */
export const metadata: Metadata = {
  title: { absolute: 'Fence project' }, description: 'A private link to one fence project.', referrer: 'no-referrer',
  robots: { index: false, follow: false, noarchive: true, googleBot: { index: false, follow: false } },
  openGraph: { title: 'Fence project', description: 'A private link to one fence project.', images: [] }, twitter: { card: 'summary', title: 'Fence project', images: [] },
}

const Closed = ({ text }: { text: string }) => <main className="grid min-h-screen place-items-center bg-[#F6F3EB] p-6 text-center text-[#142f2a]"><div><h1 className="text-xl font-semibold">This link can’t be opened</h1><p className="mt-2 text-sm">{text}</p></div></main>
const day = (value: string) => new Date(value).toLocaleDateString('en-US', { timeZone: 'America/New_York', dateStyle: 'long' })
const dollars = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

/** One project, read only. Staff see who sent it. A homeowner's own link leaves contact details and prices out. */
export default async function SharedProject({ params }: { params: { token: string } }) {
  if (!(await consumeRateLimit(`fence-shared:${callerOf({ headers: headers() })}`, 60, 600_000).catch(() => true))) return <Closed text="Too many tries. Please wait a few minutes." />
  const link = await openLink(params.token)
  const lead = link && await leadOf(link.companyId, link.leadId).catch(() => null)
  if (!link || !lead) return <Closed text="It has expired or was switched off. Ask the company for a new one." />
  const company = await companyContact(link.companyId), staff = link.audience === 'staff'
  const { request, estimate } = lead, { contact } = request
  return (
    <main className="min-h-screen bg-[#F6F3EB] px-4 py-8 text-[#142f2a] sm:px-8">
      <div className="mx-auto grid max-w-5xl gap-6 [&>*]:min-w-0">
        {request.mode === 'sample' || lead.kind === 'walkthrough' ? <p className="rounded-lg bg-[#DFE8DD] p-3 text-sm">This is a made-up example. There is no real customer behind it.</p> : null}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0"><p className="break-words text-sm">{company.name}</p><h1 className="mt-1 text-2xl font-semibold">Fence project {lead.reference}</h1><p className="mt-1 text-sm text-[#52635d]">Sent {day(lead.created_at)}. {requestSentence(request)}</p></div>
          <a className="inline-flex min-h-[44px] items-center rounded-lg bg-[#115644] px-5 text-sm font-semibold text-white" href={`/api/fence/document?token=${params.token}`} target="_blank" rel="noreferrer">Open PDF</a>
        </header>
        {staff ? <section className="rounded-2xl bg-white p-5"><h2 className="font-semibold">Contact</h2>
          <p className="mt-2 break-words text-sm">{[[contact.firstName, contact.lastName].filter(Boolean).join(' '), contact.address, contact.zip].filter(Boolean).join(', ')}</p>
          <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm">{contact.phone ? <a className="underline underline-offset-4" href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</a> : null}{contact.email ? <a className="break-all underline underline-offset-4" href={`mailto:${contact.email}`}>{contact.email}</a> : null}<span>Prefers {contact.method}</span></p>
          {estimate?.status === 'ready' ? <p className="mt-3 text-sm">Preliminary range: {dollars(estimate.lowCents)} to {dollars(estimate.highCents)}. A site visit decides the price.</p> : null}
        </section> : null}
        {/* eslint-disable-next-line @next/next/no-img-element -- a stored picture, not a file of this site */}
        <section className="rounded-2xl bg-white p-5"><ProjectDetails request={request} label="text-[#52635d]" picture={lead.picture ? <figure><img src={lead.picture.src} alt={requestSentence(request)} className="w-full rounded-lg" />{lead.picture.kind === 'matching-render' ? <figcaption className="mt-1 text-xs text-[#52635d]">A similar example, not the exact design.</figcaption> : null}</figure> : null} /></section>
        <footer className="text-sm text-[#52635d]">Measurements and boundaries are checked on site. {company.phone || company.email ? `Questions? ${[company.phone, company.email].filter(Boolean).join(' or ')}.` : ''}</footer>
      </div>
    </main>
  )
}
