import type { Metadata } from 'next'
import Link from 'next/link'
import { billingEnabled } from '@/lib/ai-chat/billing'
import { INDUSTRIES, INDUSTRY_KEYS } from '@/lib/ai-chat/industries'
import { aiChatReport, type Report } from '@/lib/ai-chat/report'
import { DAY_BUDGET, demoPath } from '@/lib/ai-chat/store'
import { assertOpsAccess } from '@/lib/ops/guard'
import { CopyText } from './[id]/activity/CopyText'
import { Generator, InstallButton, RequestDone } from './Generator'
import { box, Locked, Section, soft } from './ui'

export const dynamic = 'force-dynamic'
export const maxDuration = 60
export const metadata: Metadata = { title: { absolute: 'AI Chat demos' }, robots: { index: false, follow: false } }

const RANGES = [7, 30, 90]
const usd = (value: number) => (value >= 1 ? `$${value.toFixed(2)}` : `$${value.toFixed(4)}`)
const share = (part: number, whole: number, what = '') => (whole ? `${Math.round((part / whole) * 100)}% of visitors${what}` : 'no visitors yet')
const STATUS: Record<string, [string, string]> = { extracting: ['Reading', 'text-[#F5C26B]'], review: ['Needs your OK', 'text-[#F5C26B]'], approved: ['Live', 'text-[#6FDC9C]'], failed: ['Failed', 'text-[#FF8F7E]'], archived: ['Switched off', 'text-[#B4B1BB]'] }

export default async function AiChatPage({ searchParams }: { searchParams: { days?: string } }) {
  try { await assertOpsAccess() } catch { return <Locked /> }
  const days = RANGES.find((item) => String(item) === searchParams.days) || 30
  let report: Report | undefined, problem = ''
  try { report = await aiChatReport(days) } catch (error) { problem = error instanceof Error ? error.message : 'The numbers could not be loaded' }

  return (
    <main className="min-h-screen bg-[#0C0B0E] px-4 py-8 text-white sm:px-8">
      <div className="mx-auto grid max-w-6xl gap-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div><h1 className="text-3xl font-semibold">AI Chat</h1><p className={`mt-1 ${soft}`}>Turn a business website into a private assistant demo.</p></div>
          <Link href="/preview" className="text-sm text-[#B4B1BB] underline underline-offset-4 hover:text-white">Smart Website tools</Link>
        </header>

        <Generator industries={INDUSTRY_KEYS.map((key) => ({ key, label: INDUSTRIES[key].label }))} />
        {problem ? <p className={`${box} border-[#FF6A55]/50`}>{/does not exist|schema cache/.test(problem) ? 'The AI Chat tables are not there yet. Run supabase/migrations/007_ai_chat.sql in Supabase.' : problem}</p> : null}

        {report ? (
          <>
            {report.openRequests.length ? (
              <Section title={`${report.openRequests.length} open ${report.openRequests.length === 1 ? 'request' : 'requests'}`} hint="Business owners who want the assistant. Contact them, then tick them off.">
                <ul className="grid gap-3">
                  {report.openRequests.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                      <div className="min-w-0 text-sm"><b>{item.name}</b> · {item.contact} · {item.demo}{item.internal ? ' · test' : ''}<p className={soft}>{item.kind === 'activate' ? 'Wants to activate' : 'Wants help installing'}, {new Date(item.created).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' })}{item.note ? `. ${item.note}` : ''}</p></div>
                      <RequestDone id={item.id} />
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}

            <Section title="Numbers" hint="Only outside visitors. Your own browser, test demos and bots are left out. Engaged means a visitor wrote at least one message." action={
              <nav className="flex gap-1 rounded-lg border border-white/10 p-1" aria-label="Period">{RANGES.map((item) => <Link key={item} href={`/preview/ai-chat?days=${item}`} aria-current={item === days ? 'page' : undefined} className={`rounded-md px-3 py-1.5 text-sm ${item === days ? 'bg-white/10 text-white' : 'text-[#B4B1BB] hover:text-white'}`}>{item} days</Link>)}</nav>
            }>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4">
                {([
                  ['Demos made', report.generated, ''], ['Visitors', report.visitors, 'different people per demo'], ['Engaged', report.engaged, share(report.engaged, report.visitors, ' wrote something')],
                  ['Saw the owner view', report.sawOwnerView, share(report.sawOwnerView, report.visitors)], ['Tapped activate', report.activated, share(report.activated, report.visitors)],
                  ['Trials', report.trials, billingEnabled() ? share(report.trials, report.visitors) : 'billing is off'], ['Paying', report.paying, billingEnabled() ? `${report.cancelled} cancelled` : 'billing is off'],
                  ['AI cost per demo', usd(report.costPerDemo), 'reading plus all chats, your tests included'],
                ] as Array<[string, number | string, string]>).map(([label, value, hint]) => <div key={label}><dt className={soft}>{label}</dt><dd className="mt-1 text-3xl font-semibold tabular-nums">{value}</dd>{hint ? <dd className="mt-1 text-xs text-[#B4B1BB]">{hint}</dd> : null}</div>)}
              </dl>
              {report.ownVisits || report.ownMessages ? <p className={`mt-5 ${soft}`}>Your own browser: {report.ownVisits} {report.ownVisits === 1 ? 'visit' : 'visits'}, {report.ownMessages} messages. Open a demo below and choose “What happened” to see them. They are not in the numbers above.</p> : null}
              <p className={`mt-6 border-t border-white/10 pt-4 ${soft}`}>
                AI spending in {days} days: {usd(report.readingCost)} for reading websites, {usd(report.chatCost)} for chats ({usd(report.costPerMessage)} per message). Daily limit: ${DAY_BUDGET.toFixed(2)}.{' '}{report.latency ? `Answers start after ${(report.firstText / 1000).toFixed(1)} s and are complete after ${(report.latency / 1000).toFixed(1)} s. ` : ''}
                {report.blocked ? `${report.blocked} ${report.blocked === 1 ? 'sentence was' : 'sentences were'} held back because the approved knowledge didn’t back ${report.blocked === 1 ? 'it' : 'them'} up. ` : ''}Visitors wrote {report.messages} messages, {report.messagesPerChat.toFixed(1)} per chat, and stayed active for {Math.floor(report.medianActive / 60)}:{String(report.medianActive % 60).padStart(2, '0')} (median).
              </p>
            </Section>

            <Section title="From opening to paying">
              <ol className="grid gap-2">
                {report.steps.map((step) => (
                  <li key={step.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 text-sm sm:grid-cols-[220px_minmax(0,1fr)_48px]">
                    <span title={step.hint || undefined}>{step.label}</span>
                    <span className="order-last col-span-2 h-2 overflow-hidden rounded bg-white/5 sm:order-none sm:col-span-1"><i className="block h-full rounded bg-[#FF6A55]" style={{ width: `${report!.steps[0].count ? Math.min(100, (step.count / report!.steps[0].count) * 100) : 0}%` }} /></span>
                    <b className="text-right tabular-nums">{step.count}</b>
                  </li>
                ))}
              </ol>
            </Section>

            <Section title="Demos">
              {report.demos.length ? (
                <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="text-[#B4B1BB]"><tr>{['Business', 'Status', 'Visitors', 'Engaged', 'Messages', 'AI cost', ''].map((item) => <th key={item} className="py-2 pr-4 font-medium">{item}</th>)}</tr></thead>
                  <tbody>{report.demos.map((demo) => (
                    <tr key={demo.id} className="border-t border-white/10">
                      <td className="py-3 pr-4"><Link href={`/preview/ai-chat/${demo.id}`} className="font-medium underline-offset-4 hover:underline">{demo.name}</Link><span className="block text-xs text-[#B4B1BB]">{demo.domain}{demo.test ? ', test' : ''}</span>{demo.status === 'approved' ? <CopyText label="Copy demo link" text={`https://www.elevaris.app${demoPath(demo)}`} /> : null}</td>
                      <td className={`py-3 pr-4 ${STATUS[demo.status][1]}`}>{STATUS[demo.status][0]}</td>
                      <td className="py-3 pr-4 tabular-nums">{demo.visitors}</td><td className="py-3 pr-4 tabular-nums">{demo.engaged}</td><td className="py-3 pr-4 tabular-nums">{demo.messagesUsed} / {demo.maxMessages}</td><td className="py-3 pr-4 tabular-nums">{usd(demo.readingCost + demo.chatCost)}</td>
                      <td className="py-3 text-right">{demo.status === 'approved' ? <><Link href={`/preview/ai-chat/${demo.id}/activity`} className="underline underline-offset-4">What happened</Link><a href={demoPath(demo)} target="_blank" rel="noreferrer" className="ml-3 underline underline-offset-4">Open demo</a></> : <Link href={`/preview/ai-chat/${demo.id}`} className="underline underline-offset-4">Review</Link>}</td>
                    </tr>
                  ))}</tbody>
                </table></div>
              ) : <p className={soft}>No demos yet. Enter a website above to make the first one.</p>}
            </Section>

            {report.subscriptions.length ? (
              <Section title="Installations"><ul className="grid gap-3">{report.subscriptions.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-sm"><span><b>{item.demo}</b> · {item.domain} · {item.status}</span>{item.installed ? <span className="text-[#6FDC9C]">Installed</span> : <InstallButton id={item.id} />}</li>)}</ul></Section>
            ) : null}
          </>
        ) : null}
      </div>
    </main>
  )
}
