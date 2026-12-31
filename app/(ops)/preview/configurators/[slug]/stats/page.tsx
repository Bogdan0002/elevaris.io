import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { assertOpsAccess } from '@/lib/ops/guard'
import { FINISH_IDS, GATES, STYLES, styleName, type GateKind, type StyleId } from '@/lib/fence/catalog'
import { SESSION_MINUTES } from '@/lib/fence/events'
import { MIGRATION_HINT } from '@/lib/fence/server/db'
import { STAGES } from '@/lib/fence/server/leads'
import { SOURCE_LABELS, type Source } from '@/lib/fence/source'
import { FEW, statsFor, type Group, type Middle, type Share, type Traffic } from '@/lib/fence/server/stats'
import { companyBySlug } from '@/lib/fence/server/store'
import { LIST_PRICE_PER_1000, usageSince, type Provider } from '@/lib/fence/server/usage'
import { box, CompanyHead, field, Locked, Page, quiet, Section, soft } from '../../ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Fence designer statistics' }, robots: { index: false, follow: false } }

const TRAFFIC: Record<Traffic, string> = { live: 'Real visitors', demo: 'Demo visitors', internal: 'Our own visits' }
const NONE: Record<Traffic, string> = { live: 'No real visitors', demo: 'No demo visitors', internal: 'None of our own visits' }
const PROVIDERS: Record<Provider, string> = { 'google-map': 'Google map loads', 'google-search': 'Google address searches', 'google-3d': 'Google 3D surroundings', lot: 'County lot lookups', building: 'Building outlines', terrain: 'Height data' }
const REASON: Record<string, string> = { 'no-webgl': 'No 3D in this browser', 'context-lost': 'The browser stopped the 3D view', timeout: 'Took too long', failed: 'Failed', none: 'No lot found', several: 'Several lots at this spot', outside: 'Outside the covered counties', road: 'The spot is on a road', unavailable: 'The source was not available', limited: 'Limit reached', 'no-key': 'No key', rejected: 'Not accepted', offline: 'No connection', server: 'Server problem', invalid: 'Something was missing' }
const ISSUE: Record<string, string> = { 'first-name': 'First name', zip: 'ZIP', email: 'Email', phone: 'Phone', length: 'Length', plan: 'Yard plan' }
const DEVICE = { phone: 'Phone', tablet: 'Tablet', desktop: 'Desktop', unknown: 'Unknown' }

const percent = ({ part, whole }: Share) => (whole ? `${Math.round((part / whole) * 100)}%` : 'No data')
const outOf = (share: Share) => (share.whole ? `${percent(share)} (${share.part} of ${share.whole})` : 'No data yet')
const time = ({ ms, count }: Middle) => (ms === null ? 'No data yet' : `${ms < 10_000 ? `${(ms / 1000).toFixed(1)} s` : ms < 120_000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60_000)} min`} (${count})`)
const day = (value: unknown, fallback: string) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : fallback)
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)

function Funnel({ steps }: { steps: { label: string; count: number }[] }) {
  const whole = steps[0].count
  if (!whole) return <p className={soft}>No visits yet.</p>
  return (
    <ol className="grid gap-3 text-sm">{steps.map((step, i) => (
      <li key={step.label}>
        <div className="flex flex-wrap justify-between gap-x-3"><span>{step.label}</span><span className="tabular-nums">{step.count}{i ? <span className="text-[#B4B1BB]"> · {percent({ part: step.count, whole })} of {whole}{i > 1 ? `, ${percent({ part: step.count, whole: steps[i - 1].count })} of the step before` : ''}</span> : null}</span></div>
        <div className="mt-1.5 h-2 rounded bg-white/5"><div className="h-2 rounded bg-[#FF6A55]" style={{ width: `${(step.count / whole) * 100}%` }} /></div>
      </li>
    ))}</ol>
  )
}
/** Where people came from and how far they got. Wide on purpose, so the numbers of a row can be compared. */
function Table({ rows, first, word = (key) => key, empty }: { rows: Group[]; first: string; word?: (key: string) => string; empty: string }) {
  if (!rows.length) return <p className={soft}>{empty}</p>
  const cell = (part: number, whole: number) => <td className="whitespace-nowrap py-2 pl-4 text-right tabular-nums">{part}<span className="text-[#B4B1BB]"> · {percent({ part, whole })}</span></td>
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={first}><table className="w-full text-sm">
      <thead><tr className="border-b border-white/10 text-left text-[#B4B1BB]"><th scope="col" className="pb-2 font-normal">{first}</th>{['Visits', 'Changed something', 'Opened the request', 'Sent it'].map((name) => <th key={name} scope="col" className="pb-2 pl-4 text-right font-normal">{name}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={row.key} className="border-b border-white/5 last:border-0"><th scope="row" className="min-w-[9rem] break-words py-2 text-left font-normal">{word(row.key)}</th><td className="py-2 pl-4 text-right tabular-nums">{row.visits}</td>{cell(row.changed, row.visits)}{cell(row.asked, row.visits)}{cell(row.sent, row.visits)}</tr>)}</tbody>
    </table></div>
  )
}
const Rows = ({ rows, empty = 'No data yet.' }: { rows: [string, ReactNode][]; empty?: string }) => (rows.length
  ? <dl className="grid gap-2 text-sm">{rows.map(([name, value]) => <div key={name} className="flex justify-between gap-4 border-b border-white/5 pb-2 last:border-0"><dt className="min-w-0 break-words">{name}</dt><dd className="shrink-0 text-right tabular-nums">{value}</dd></div>)}</dl>
  : <p className={soft}>{empty}</p>)

export default async function StatsPage({ params, searchParams }: { params: { slug: string }; searchParams: { from?: string; to?: string; traffic?: string } }) {
  try { await assertOpsAccess() } catch { return <Locked /> }
  const company = await companyBySlug(params.slug).catch(() => undefined)
  if (company === undefined) return <Page><p role="alert" className={box}>{MIGRATION_HINT}</p></Page>
  if (!company) notFound()

  const traffic: Traffic = searchParams.traffic && searchParams.traffic in TRAFFIC ? searchParams.traffic as Traffic : company.mode === 'demo' ? 'demo' : 'live'
  let [from, to] = [day(searchParams.from, daysAgo(29)), day(searchParams.to, daysAgo(0))]
  if (from > to) [from, to] = [to, from]
  const [stats, usage] = await Promise.all([statsFor(company.id, { from, to, traffic }), usageSince([company.id], from, to)])
  const base = `/preview/configurators/${company.slug}/stats`
  const range = (days: number) => `${base}?traffic=${traffic}&from=${daysAgo(days - 1)}&to=${daysAgo(0)}`
  const providers = (Object.keys(PROVIDERS) as Provider[]).map((provider) => { const rows = usage.filter((row) => row.provider === provider); return { provider, used: rows.reduce((sum, row) => sum + row.used, 0), refused: rows.reduce((sum, row) => sum + row.refused, 0) } }).filter((row) => row.used || row.refused)
  const cost = providers.reduce((sum, { provider, used }) => sum + (used * (LIST_PRICE_PER_1000[provider] ?? 0)) / 1000, 0)
  const styleWord = (id: string) => (STYLES[id as StyleId] ? styleName(STYLES[id as StyleId]) : id)
  const finishWord = (id: string) => (FINISH_IDS.includes(id as never) ? Object.values(STYLES).flatMap((style) => style.finishes).find((finish) => finish.id === id)!.label : id)

  return (
    <Page wide>
      <CompanyHead company={company} tab="/stats" />
      <form action={base} className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1.5 text-sm">Visitors<select name="traffic" defaultValue={traffic} className={`${field} min-h-[40px]`}>{Object.entries(TRAFFIC).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className="grid gap-1.5 text-sm">From<input type="date" name="from" defaultValue={from} className={field} /></label>
        <label className="grid gap-1.5 text-sm">To<input type="date" name="to" defaultValue={to} className={field} /></label>
        <button type="submit" className={quiet}>Show</button>
        <span className="flex gap-2">{[7, 30, 90].map((days) => <Link key={days} className={quiet} href={range(days)}>{days} days</Link>)}</span>
      </form>
      <p className={soft}>A visit is one browser tab until {SESSION_MINUTES} minutes pass without activity. Someone who comes back later starts a new visit. A visit is one count, however often someone clicks. Days are in UTC. Browsers that ask not to be tracked are missing here.</p>
      {stats.cut ? <p role="alert" className={`${box} border-[#F5C26B]/50 text-sm`}>There is more data than this page can read. The numbers cover only the first part of these days. Choose fewer days.</p> : null}
      {!stats.visits ? <p className={`${box} text-sm`}>{NONE[traffic]} in these days.{company.mode === 'demo' && traffic === 'live' ? ' This company is a demo, so its visitors are listed under “Demo visitors”.' : ''}</p>
        : stats.few ? <p className={`${box} border-[#F5C26B]/50 text-sm`}>Only {stats.visits} {stats.visits === 1 ? 'visit' : 'visits'}. Below {FEW}, one person changes every percentage, so look at the counts.</p> : null}

      {stats.visits ? <>
        <Section title="From visit to request" hint={`${stats.visits} visits, ${stats.sent} with ${traffic === 'demo' ? 'a sample request, which is never sent anywhere' : 'a request'}. Each step counts visits that got at least this far. Shares are out of all visits from ${from} to ${to}.`}><Funnel steps={stats.funnel} /></Section>
        <Section title="Where visits came from" hint="Shares are out of the visits in the same row. A small row proves nothing."><Table rows={stats.sources} first="Source" word={(key) => SOURCE_LABELS[key as Source] ?? 'Not known'} empty="No data yet." /></Section>
        <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
          <Section title="By campaign page"><Table rows={stats.pages} first="Page" empty="No visit started on a campaign page." /></Section>
          <Section title="By campaign tag" hint="What the ad or the link carried as utm_campaign."><Table rows={stats.campaigns} first="Tag" empty="No visit carried a campaign tag." /></Section>
        </div>
        <Section title="By device"><Table rows={stats.byDevice} first="Device" word={(key) => DEVICE[key as keyof typeof DEVICE] ?? key} empty="No data yet." /></Section>
        <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
          <Section title="From the landing page"><Funnel steps={stats.landing} /></Section>
          <Section title="Along the way" hint="A tap on the phone number is not a call and never counts as a request."><Rows rows={[['Tapped the phone number', outOf(stats.phone)], ['Opened the yard plan', outOf(stats.planner)], ['Took their line along, when asked', outOf(stats.layout)]]} /></Section>
          {stats.deliveries ? <Section title="Emails to the company" hint={`For the requests of these days. “Accepted” means that the email service took it, “delivered” that the mailbox did.${stats.deliveries.others ? ` ${stats.deliveries.others} other deliveries are not in here.` : ''}`}><Rows rows={stats.deliveries.total ? ([['Delivered', stats.deliveries.delivered], ['Accepted, no answer yet', stats.deliveries.accepted], ['Bounced or refused', stats.deliveries.bounced], ['Queued', stats.deliveries.queued], ['Held back', stats.deliveries.held], ['Not sent', stats.deliveries.failed]] as [string, number][]).map(([name, part]): [string, ReactNode] => [name, outOf({ part, whole: stats.deliveries!.total })]) : []} empty="No emails in these days." /></Section> : null}
          <Section title="With the designer"><Funnel steps={stats.designer} /></Section>
          <Section title="Without designing first"><Funnel steps={stats.direct} /></Section>
          <Section title="Where visits ended" hint={`Only visits that are over, sent nothing and did not go on later in the same tab. ${stats.over.active} still open, ${stats.over.cameBack} went on later, ${stats.over.left} ended.`}><Rows rows={stats.over.last.map(({ key, total }) => [key, outOf({ part: total, whole: stats.over.left })])} empty="No ended visits." /></Section>
          <Section title="Time" hint="The middle value: half took less, half took longer. In brackets, how many were measured."><Rows rows={[['Until the first action', time(stats.toFirstAction)], ['Until the request was sent', time(stats.toSent)], ['3D view ready', time(stats.scenes)], ['Lookups', time(stats.lookups)]]} /></Section>
          <Section title="With and without the map" hint="This compares two groups. It does not show that the map causes a difference."><Rows rows={[['Confirmed a property', outOf(stats.map.used)], ['Skipped the map', outOf(stats.map.skipped)]]} /></Section>
          <Section title="Problems" hint="Visits with the problem, out of visits that tried. Deliveries count each try."><Rows rows={[['3D view not shown', outOf(stats.failures.scene)], ['No lot outline', outOf(stats.failures.lot)], ['Sending failed', outOf(stats.failures.send)], ['CRM did not take it', outOf(stats.failures.crm)], ...stats.failures.reasons.map(({ key, total }): [string, ReactNode] => [`Reason: ${REASON[key] ?? key}`, total]), ...stats.failures.issues.map(({ key, total }): [string, ReactNode] => [`Form field to correct: ${ISSUE[key] ?? key}`, total])]} /></Section>
          <Section title="Last style picked" hint="One pick per visit: the last one."><Rows rows={[...stats.picked.styles.map(({ key, total }): [string, ReactNode] => [styleWord(key), total]), ...stats.picked.finishes.map(({ key, total }): [string, ReactNode] => [`Color: ${finishWord(key)}`, total])]} /></Section>
        </div>
      </> : null}

      {traffic === 'demo' ? <p className={`${box} text-sm text-[#B4B1BB]`}>Demo requests stay in the visitor’s browser, so there are no products or outcomes to count.</p> : (
        <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
          <Section title="What was asked for" hint={`From ${stats.leads} saved ${stats.leads === 1 ? 'request' : 'requests'}. This also counts people who are not in the visits above.`}><Rows rows={[...stats.asked.styles.map(({ key, total }): [string, ReactNode] => [styleWord(key), total]), ...stats.asked.heights.map(({ key, total }): [string, ReactNode] => [`Height: ${key}`, total]), ...stats.asked.gates.map(({ key, total }): [string, ReactNode] => [GATES[key as GateKind]?.label ?? key, total])]} /></Section>
          <Section title="What became of them" hint="The stage each request has now."><Rows rows={stats.leads ? stats.outcomes.map(({ stage, total }) => [STAGES[stage], outOf({ part: total, whole: stats.leads })]) : []} /></Section>
        </div>
      )}
      <Section title="Services used" hint="All visitors together, ours too.">
        <Rows rows={providers.map(({ provider, used, refused }) => [PROVIDERS[provider], `${used}${refused ? `, ${refused} refused by the limit` : ''}`])} empty="Nothing used in these days." />
        {providers.length ? <div className="mt-4 border-t border-white/10 pt-4 text-sm"><p>Rough cost, an estimate: ${cost.toFixed(2)}</p><p className={`mt-1 ${soft}`}>List price for map loads and 3D surroundings ($7 per 1,000 each) and address searches ($10 per 1,000), read on December 31, 2026. Google’s free monthly amount is not taken off. The bill from Google is what counts.</p></div> : null}
      </Section>
    </Page>
  )
}
