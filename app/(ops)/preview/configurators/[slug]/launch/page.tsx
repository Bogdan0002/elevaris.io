import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { assertOpsAccess } from '@/lib/ops/guard'
import { MIGRATION_HINT } from '@/lib/fence/server/db'
import { DOMAIN_ERRORS, domainsOf, PROOF_NAME, proofOf } from '@/lib/fence/server/domains'
import { labOpen } from '@/lib/fence/server/lab'
import { adsOn, landingPath } from '@/lib/fence/server/site'
import { channelOn, emailReady, launchProblems, siteAddress } from '@/lib/fence/server/readiness'
import { recipientsOf } from '@/lib/fence/server/recipients'
import { companyBySlug, draftOf, isFictional, publicPath } from '@/lib/fence/server/store'
import { box, CompanyHead, Locked, Page, Section, soft, when } from '../../ui'
import { Address, Recipients, Snippets } from './Launch'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Setup and links' }, robots: { index: false, follow: false } }

type Step = { text: string; state: 'done' | 'open' | 'optional'; why?: string }

export default async function LaunchPage({ params }: { params: { slug: string } }) {
  try { await assertOpsAccess() } catch { return <Locked /> }
  const company = await companyBySlug(params.slug).catch(() => undefined)
  if (company === undefined) return <Page><p role="alert" className={box}>{MIGRATION_HINT}</p></Page>
  if (!company) notFound()
  const settings = await draftOf(company).catch(() => null)
  const [recipients, domains] = await Promise.all([recipientsOf(company.id), domainsOf(company.id)]).catch(() => [null, null] as const)
  if (!settings || !recipients || !domains) return <Page><CompanyHead company={company} tab="/launch" /><p role="alert" className={box}>{settings ? MIGRATION_HINT : 'The last saved settings can not be read.'}</p></Page>

  const { site, office } = settings, fictional = isFictional(company.slug), demo = site.mode === 'demo'
  const emails = Array.from(new Set(office.delivery.emails.map((email) => email.toLowerCase())))
  const people = emails.map((email) => ({ email, ...recipients.find((item) => item.email === email) }))
  const verified = people.filter((item) => item.verified_at).map((item) => item.email)
  const active = domains.find((item) => item.status === 'active')
  const landing = site.pages === 'landing' || site.pages === 'both'
  const base = active ? `https://${active.host}` : siteAddress() + landingPath(company.slug)
  const links = [
    ...(landing ? [{ name: 'Landing page', url: active ? `${base}/` : base, text: 'Design your fence' }, ...(site.campaigns ?? []).map((item) => ({ name: `Campaign: ${item.title.replace(/[.!?]$/, '')}`, url: `${base}/${item.slug}`, text: /vinyl/i.test(item.slug) ? 'Try vinyl colors' : 'Design your fence' })), ...(site.features.planner ? [{ name: 'Yard plan', url: `${active ? `${base}/` : base}?view=plan`, text: 'Plan your backyard' }] : [])] : []),
    ...(site.pages !== 'landing' ? [{ name: 'Full website', url: siteAddress() + publicPath(company.slug), text: 'Visit our website' }, { name: 'Designer of the full website', url: `${siteAddress()}${publicPath(company.slug)}?view=designer`, text: 'Design your fence' }] : []),
  ]
  const problems = demo ? [] : launchProblems(settings, verified)
  const steps: Step[] = [
    { text: 'What the company gets is chosen', state: 'done', why: site.pages === 'landing' ? 'The designer next to their own website' : site.pages === 'both' ? 'The full website and the landing page' : 'The full website' },
    { text: 'Address of their own website', state: site.mainSite || fictional ? 'done' : landing ? 'open' : 'optional', why: 'The way back for homeowners' },
    { text: 'Phone or email that homeowners may use', state: site.phone || site.email ? 'done' : demo ? 'optional' : 'open' },
    { text: 'Who gets the requests', state: emails.length ? 'done' : demo ? 'optional' : 'open' },
    { text: 'That address is confirmed with a code', state: verified.length ? 'done' : demo ? 'optional' : 'open' },
    { text: 'The server may send email', state: channelOn('email') && emailReady() ? 'done' : demo ? 'optional' : 'open', why: channelOn('email') ? undefined : 'FENCE_DELIVERY is off. Requests are saved and wait.' },
    { text: 'Bounces and retries are watched', state: process.env.CRON_SECRET && process.env.FENCE_EMAIL_WEBHOOK_SECRET ? 'done' : demo ? 'optional' : 'open' },
    { text: 'Published', state: company.published_id || fictional ? company.status === 'live' ? 'done' : 'open' : 'open' },
    { text: 'Their own web address', state: active ? 'done' : 'optional', why: 'The hosted link works without it' },
    { text: 'CRM', state: office.delivery.crm !== 'none' ? 'done' : 'optional', why: 'Not needed. The email holds everything.' },
    { text: 'Google Maps', state: process.env.FENCE_GOOGLE_MAPS_KEY && site.features.addressSearch ? 'done' : 'optional', why: 'Not needed. Without it people type a rough length or ask for help.' },
    { text: 'Ad measurement', state: adsOn(site) ? 'done' : 'optional', why: adsOn(site) ? undefined : 'Off' },
  ]
  const color = { done: 'text-[#6FDC9C]', open: 'text-[#F5C26B]', optional: 'text-[#B4B1BB]' }, word = { done: 'Done', open: 'Open', optional: 'Optional' }

  return (
    <Page>
      <CompanyHead company={company} tab="/launch" />
      <Section title="Checklist" hint={demo ? 'A demo can be published right away. It never sends anything, so the points about email are optional.' : problems.length && company.mode !== 'live' ? 'It can’t go live yet. A request would reach nobody.' : 'From the last saved draft.'}>
        {company.mode !== 'live' && problems.length ? <ul className="mb-4 grid gap-1 rounded-lg border border-[#F5C26B]/50 p-3 text-sm text-[#F5C26B]">{problems.map((text) => <li key={text}>{text}</li>)}</ul> : null}
        <ul className="grid gap-2 text-sm">{steps.map((step) => <li key={step.text} className="flex justify-between gap-4 border-b border-white/5 pb-2 last:border-0"><span className="min-w-0">{step.text}{step.why ? <span className="block text-xs text-[#B4B1BB]">{step.why}</span> : null}</span><span className={`shrink-0 ${color[step.state]}`}>{word[step.state]}</span></li>)}</ul>
        <p className={`mt-3 ${soft}`}>Change these in the <Link className="underline underline-offset-4" href={`/preview/configurators/${company.slug}#pages`}>settings</Link>.</p>
      </Section>
      <Section title="Links and buttons" hint={company.status === 'live' ? 'Plain links. They work in any website builder, in an email and in an ad.' : 'These work after publishing.'}>
        <Snippets links={links} />
      </Section>
      <Section title="Who gets the requests" hint="A code makes sure that an address is right before a homeowner’s details go there.">
        <Recipients slug={company.slug} local={labOpen() && !(channelOn('email') && emailReady())} people={people.map((item) => ({ email: item.email, verified: item.verified_at ? when(item.verified_at) : null, sent: Boolean(item.code_sent_at) }))} />
      </Section>
      {landing ? <Section title="Their own web address" hint="Something like design.example.com. Optional. Their website and their email stay exactly as they are.">
        <Address slug={company.slug} domains={domains.map((item) => ({ id: item.id, host: item.host, status: item.status, target: item.target, txtName: `${PROOF_NAME}.${item.host}`, txtValue: proofOf(item.token), problem: item.last_error ? DOMAIN_ERRORS[item.last_error] ?? 'Something went wrong.' : null, checked: item.checked_at ? when(item.checked_at) : null }))} />
      </Section> : null}
    </Page>
  )
}
