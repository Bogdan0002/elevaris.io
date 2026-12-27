'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import { HISTOGRAM_LABELS, SMALL_SAMPLE, type FunnelStep, type Journey, type SmartAnalytics as Data, type StageRow } from '@/lib/previews/smart-analytics'
import type { SmartReport } from '@/lib/previews/smart-report'

const FILTERS = [
  { key: 'device', label: 'Device', options: [['mobile', 'Phone'], ['desktop', 'Computer']] },
  { key: 'visitor', label: 'Visitor', options: [['new', 'First visit'], ['returning', 'Came back']] },
  { key: 'tool', label: 'Website tool', options: [['used', 'Used one'], ['unused', 'Did not use one']] },
  { key: 'pricing', label: 'Price', options: [['viewed', 'Saw it'], ['not_viewed', 'Did not see it']] },
  { key: 'paid', label: 'Payment', options: [['paid', 'Paid'], ['unpaid', 'Not paid']] },
  { key: 'entry', label: 'Opened from', options: [['mobile_card', 'Phone card'], ['desktop_card', 'Computer card'], ['end_of_page', 'End of page'], ['other', 'Other']] },
] as const

const CLOSE_LABELS: Record<string, string> = {
  close_button: 'X button', outside_click: 'Clicked outside', escape: 'Escape key', page_exit: 'Left the page',
  replay: 'Watched again', interrupted: 'Stopped without a sign', still_open: 'Still open',
}
const ENTRY_LABELS: Record<string, string> = { mobile_card: 'Phone card', desktop_card: 'Computer card', end_of_page: 'End of page', other: 'Other' }

const percent = (value: number | null) => (value === null ? '—' : `${Math.round(value * 100)}%`)
const words = (value: string) => value.replace(/[_:-]+/g, ' ')

function duration(ms: number | null) {
  if (ms === null) return '—'
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`
  return `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s`
}

function clock(ms: number) {
  const seconds = Math.floor(ms / 1000)
  const parts = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
  return (parts[0] ? parts : parts.slice(1)).map((part) => String(part).padStart(2, '0')).join(':')
}

export function SmartAnalytics({ opsKey }: { opsKey: string }) {
  const searchParams = useSearchParams()
  const linked = searchParams.get('preview') || ''
  const [days, setDays] = useState('30')
  const [custom, setCustom] = useState({ from: '', to: '' })
  const [filters, setFilters] = useState<Record<string, string>>({ preview: linked })
  const [report, setReport] = useState<SmartReport | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const set = (key: string, value: string) => setFilters((current) => ({ ...current, [key]: value }))

  useEffect(() => {
    setFilters((current) => ({ ...current, preview: linked }))
    if (linked) document.getElementById('smart')?.scrollIntoView({ block: 'start' })
  }, [linked])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ key: opsKey })
    if (days === 'custom') {
      if (custom.from) params.set('from', custom.from)
      if (custom.to) params.set('to', custom.to)
    } else if (days !== 'all') params.set('from', new Date(Date.now() - (Number(days) - 1) * 86_400_000).toISOString().slice(0, 10))
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value))
    setLoading(true)
    setError('')
    fetch(`/api/previews/smart-stats?${params.toString()}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Could not load the analytics')
        setReport(data)
        setLoading(false)
      })
      .catch((err: Error) => {
        if (err.name === 'AbortError') return
        setError(err.message)
        setLoading(false)
      })
    return () => controller.abort()
  }, [opsKey, days, custom, filters])

  const data = report?.data
  return (
    <section id="smart" className="mb-6 scroll-mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 md:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">Smart Website analytics</h2>
        <p className="text-xs text-[#9A9A9A]">
          {loading ? 'Loading…' : report?.since ? `Measured since ${new Date(report.since).toLocaleDateString()}` : 'No detailed visits recorded yet'}
        </p>
      </div>
      <p className="mt-1 max-w-3xl text-sm text-[#9A9A9A]">
        What visitors do with the demo and the tools, by the date it happened (UTC). Your own visits, tests and bots are left out. Earlier visits only have the simple counts above.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Select label="Period" value={days} onChange={setDays} options={[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['custom', 'Custom dates']]} any="All time" anyValue="all" />
        {days === 'custom' && (['from', 'to'] as const).map((key) => (
          <label key={key} className="text-xs text-[#9A9A9A]">
            {key === 'from' ? 'From' : 'To'}
            <input type="date" value={custom[key]} onChange={(event) => setCustom({ ...custom, [key]: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#111111] px-3 text-sm text-white" />
          </label>
        ))}
        <Select label="Preview" value={filters.preview || ''} onChange={(value) => set('preview', value)} options={(report?.options.previews || []).map((item) => [item.slug, item.name])} />
        <Select label="Industry" value={filters.industry || ''} onChange={(value) => set('industry', value)} options={(report?.options.industries || []).map((item) => [item, words(item)])} />
        {FILTERS.map((item) => <Select key={item.key} label={item.label} value={filters[item.key] || ''} onChange={(value) => set(item.key, value)} options={item.options} />)}
        <Select label="Demo story" value={filters.scenario || ''} onChange={(value) => set('scenario', value)} options={(report?.options.scenarios || []).map((item) => [item, words(item)])} />
        <Select label="Demo version" value={filters.ui || ''} onChange={(value) => set('ui', value)} options={(report?.options.versions || []).map((item) => [item, item])} />
      </div>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      {report && !report.ready && (
        <Note>
          <b>The database is not ready for this yet.</b> Run <code>supabase/migrations/006_smart_analytics.sql</code> in the Supabase SQL editor. Nothing here is recorded until then; the simple counts above keep working.
        </Note>
      )}
      {report?.truncated && <Note>This period has more events than can be read at once, so the oldest are left out. Choose a shorter period for exact numbers.</Note>}
      {Boolean(report?.unlinkedPayments) && <Note>{report?.unlinkedPayments} payment(s) could not be connected to a visit. They count in “Converted” above, not here.</Note>}

      {data && (data.visitors === 0
        ? <p className="mt-6 text-sm text-[#9A9A9A]">No visits match these filters.</p>
        : (
          <div className={`mt-5 space-y-5 transition-opacity ${loading ? 'opacity-60' : ''}`}>
            {data.demoVisitors < SMALL_SAMPLE && (
              <Note>Only {data.demoVisitors} {data.demoVisitors === 1 ? 'visitor has' : 'visitors have'} opened the demo here. Read single visits rather than percentages until there are at least {SMALL_SAMPLE}.</Note>
            )}
            <Highlights data={data} />
            {report?.journeys && <Journeys list={report.journeys} />}
            <Funnel steps={data.funnel} />
            <Stages rows={data.stages} />
            <div className="grid gap-5 lg:grid-cols-2">
              <DropOff rows={data.stages} />
              <Timing data={data} />
            </div>
            <Tools data={data} />
            <Days days={data.days} />
          </div>
        ))}
    </section>
  )
}

function Select({ label, value, onChange, options, any = 'All', anyValue = '' }: {
  label: string
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<readonly [string, string]>
  any?: string
  anyValue?: string
}) {
  return (
    <label className="min-w-0 text-xs text-[#9A9A9A]">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#111111] px-3 text-sm text-white">
        <option value={anyValue}>{any}</option>
        {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  )
}

const Note = ({ children }: { children: ReactNode }) => (
  <p className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100/90">{children}</p>
)

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/10 bg-[#0f0c0e] p-4">
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      {hint && <p className="mt-1 max-w-3xl text-xs text-[#9A9A9A]">{hint}</p>}
      <div className="mt-3 overflow-x-auto">{children}</div>
    </div>
  )
}

function Highlights({ data }: { data: Data }) {
  const step = (id: string) => data.funnel.find((item) => item.id === id)?.reached || 0
  const part = (value: number, whole: number) => percent(whole ? value / whole : null)
  const cards = [
    ['Visitors', data.visitors, `${step('impression')} saw the card`],
    ['Opened the demo', data.demoVisitors, `${part(data.demoVisitors, data.visitors)} of visitors`],
    ['Watched every stage', data.completedRuns, `of ${data.runs} viewings · ${data.replays} watched again`],
    ['Saw the price', step('pricing'), `${part(step('pricing'), data.demoVisitors)} of those who opened the demo`],
    ['Clicked checkout', step('checkout_click'), `${step('checkout_started')} confirmed by Stripe`],
    ['Paid', step('paid'), `${step('contact')} clicked to call`],
  ] as const
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {cards.map(([label, value, detail]) => (
        <div key={label} className="rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] p-4">
          <p className="text-xs font-semibold text-[#9A9A9A]">{label}</p>
          <p className="mt-1 text-3xl font-bold text-white">{value}</p>
          <p className="mt-1 text-xs text-[#9A9A9A]">{detail}</p>
        </div>
      ))}
    </div>
  )
}

function Funnel({ steps }: { steps: FunnelStep[] }) {
  const most = Math.max(...steps.map((step) => step.reached), 1)
  return (
    <Card title="Funnel" hint="“Reached” counts everyone who did a step, in any order. “In order” only counts visitors who also did every step before it, so someone who skipped a stage drops out there. Checkout started and Paid come from Stripe, never from a click.">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="text-left text-xs text-[#9A9A9A]">
          <tr><Th>Step</Th><Th wide>Reached</Th><Th>Of visitors</Th><Th>Of demo viewers</Th><Th>In order</Th><Th>From step before</Th></tr>
        </thead>
        <tbody>
          {steps.map((step) => (
            <tr key={step.id} className="border-t border-white/5 text-white/80">
              <Td strong>{step.label}</Td>
              <td className="w-[34%] py-2 pr-4">
                <div className="flex items-center gap-2">
                  <span className="h-3 rounded-sm bg-gradient-to-r from-[#FF6A55] to-[#7B63FF]" style={{ width: `${(step.reached / most) * 85}%`, minWidth: step.reached ? 3 : 0 }} />
                  <span className="font-semibold text-white">{step.reached}</span>
                </div>
              </td>
              <Td>{percent(step.ofVisitors)}</Td><Td>{percent(step.ofDemo)}</Td><Td>{step.strict ?? '—'}</Td><Td>{percent(step.ofPrevious)}</Td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

function Stages({ rows }: { rows: StageRow[] }) {
  return (
    <Card title="Stage by stage" hint={`Time is only counted while the stage was visible. “By itself” and “By hand” are how visitors went on; “Closed here” is where the demo was closed. Rows with fewer than ${SMALL_SAMPLE} visitors are dimmed because their percentages can change completely with one more visit.`}>
      <table className="w-full min-w-[1080px] text-sm">
        <thead className="text-left text-xs text-[#9A9A9A]">
          <tr>
            <Th>Stage</Th><Th>Visitors</Th><Th>Views</Th><Th>Average</Th><Th>Median</Th><Th>Slowest 25% from</Th><Th>Time spread</Th><Th>By itself</Th><Th>By hand</Th>
            <Th>Interacted</Th><Th>Closed here</Th><Th>Seen again</Th><Th>To price</Th><Th>To checkout</Th><Th>To paid</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.stage} className={`border-t border-white/5 text-white/80 ${row.visitors < SMALL_SAMPLE ? '[&>td:nth-child(n+4)]:opacity-55' : ''}`}>
              <Td strong>{row.label}</Td><Td>{row.visitors}</Td><Td>{row.views}</Td>
              <Td>{duration(row.averageMs)}</Td><Td>{duration(row.medianMs)}</Td><Td>{duration(row.p75Ms)}</Td>
              <td className="py-2 pr-4"><Histogram values={row.histogram} /></td>
              <Td>{percent(row.auto)}</Td><Td>{percent(row.manual)}</Td><Td>{percent(row.interaction)}</Td><Td>{percent(row.exit)}</Td><Td>{percent(row.replay)}</Td>
              <Td>{percent(row.toPricing)}</Td><Td>{percent(row.toCheckout)}</Td><Td>{percent(row.toPurchase)}</Td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

function Histogram({ values }: { values: number[] }) {
  const most = Math.max(...values, 1)
  return (
    <span className="flex h-7 w-20 items-end gap-0.5" role="img" aria-label={values.map((value, index) => `${HISTOGRAM_LABELS[index]}: ${value}`).join(', ')}>
      {values.map((value, index) => (
        <span key={index} title={`${HISTOGRAM_LABELS[index]}: ${value}`} className={`flex-1 rounded-sm ${value ? 'bg-[#FF8A78]' : 'bg-white/10'}`} style={{ height: value ? `${Math.max(12, (value / most) * 100)}%` : 2 }} />
      ))}
    </span>
  )
}

function DropOff({ rows }: { rows: StageRow[] }) {
  const most = Math.max(...rows.map((row) => row.lastSeenBy), 1)
  return (
    <Card title="How far visitors get" hint="The furthest stage each demo viewer reached.">
      <ul className="space-y-2.5">
        {rows.map((row) => (
          <li key={row.stage} className="grid grid-cols-[9.5rem_1fr_2rem] items-center gap-3 text-sm">
            <span className="text-white/80">{row.label}</span>
            <span className="h-3 rounded-sm bg-white/[0.06]"><span className="block h-full rounded-sm bg-[#FF6A55]" style={{ width: `${(row.lastSeenBy / most) * 100}%` }} /></span>
            <span className="text-right font-semibold text-white">{row.lastSeenBy}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Timing({ data }: { data: Data }) {
  const { timings } = data
  const rows: Array<[string, string]> = [
    ['Page opened to demo opened', duration(timings.toDemo)],
    ['Demo opened to price seen', duration(timings.toPrice)],
    ['Price seen to checkout click', duration(timings.toCheckout)],
    ['Demo on screen', duration(timings.demoVisible)],
    ['Tapping or scrolling', duration(timings.demoActive)],
    ['Playing by itself', duration(timings.autoplay)],
    ['Paused', duration(timings.paused)],
    ['Idle (30 s without input, nothing playing)', duration(timings.idle)],
  ]
  const list = (items: Array<[string, number]>, labels: Record<string, string>) => items.map(([id, count]) => `${labels[id] || id} ${count}`).join(' · ') || '—'
  return (
    <Card title="Typical times" hint="Medians per viewing of the demo.">
      <dl className="text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-t border-white/5 py-1.5 first:border-0"><dt className="text-white/70">{label}</dt><dd className="whitespace-nowrap font-semibold text-white">{value}</dd></div>
        ))}
      </dl>
      <p className="mt-3 text-xs leading-relaxed text-[#9A9A9A]"><b className="text-white/80">Opened from:</b> {list(data.entries, ENTRY_LABELS)}</p>
      <p className="mt-1 text-xs leading-relaxed text-[#9A9A9A]"><b className="text-white/80">Ended by:</b> {list(data.closes, CLOSE_LABELS)}</p>
    </Card>
  )
}

function Tools({ data }: { data: Data }) {
  const { groups, rows } = data.tools
  const rate = (value: number, whole: number) => <>{value} <span className="text-[#9A9A9A]">({percent(whole ? value / whole : null)})</span></>
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card title="Do the website tools help?" hint="People who use a tool may simply be more interested, so a difference here is a hint and not proof.">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="text-left text-xs text-[#9A9A9A]"><tr><Th>Visitors who…</Th><Th>Count</Th><Th>Opened demo</Th><Th>Saw price</Th><Th>Checkout</Th><Th>Paid</Th></tr></thead>
          <tbody>
            {groups.map((group) => (
              <tr key={group.label} className="border-t border-white/5 text-white/80">
                <Td strong>{group.label}</Td><Td>{group.visitors}</Td><Td>{rate(group.demo, group.visitors)}</Td><Td>{rate(group.pricing, group.visitors)}</Td><Td>{rate(group.checkout, group.visitors)}</Td><Td>{rate(group.paid, group.visitors)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="Each tool" hint="Visitors, not clicks.">
        {rows.length === 0 ? <p className="text-sm text-[#9A9A9A]">No tool was seen yet.</p> : (
          <table className="w-full min-w-[520px] text-sm">
            <thead className="text-left text-xs text-[#9A9A9A]"><tr><Th>Tool</Th><Th>Seen</Th><Th>Used</Th><Th>Added something</Th><Th>Sent to form</Th><Th>Form sent</Th><Th>Most chosen</Th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.tool} className="border-t border-white/5 align-top text-white/80">
                  <Td strong><span className="capitalize">{words(row.tool)}</span></Td><Td>{row.seen}</Td><Td>{row.used}</Td><Td>{row.added}</Td><Td>{row.sent}</Td><Td>{row.quote}</Td>
                  <td className="py-2 text-xs text-[#9A9A9A]">{row.top.map(([item, count]) => `${item === 'typed' ? 'typed their own' : words(item)} ${count}`).join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  )
}

function Days({ days }: { days: Data['days'] }) {
  const lines = [['visitors', 'Visitors', '#8A8A90'], ['demos', 'Opened demo', '#FF6A55'], ['pricing', 'Saw price', '#A493FF'], ['paid', 'Paid', '#4ADE80']] as const
  const most = Math.max(...days.map((day) => day.visitors), 1)
  return (
    <Card title="Day by day">
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-[#9A9A9A]">
        {lines.map(([key, label, color]) => <span key={key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />{label}</span>)}
      </div>
      <div className="flex min-w-max items-end gap-3 pb-1">
        {days.map((day) => (
          <div key={day.date} className="text-center" title={`${day.date}: ${day.visitors} visitors, ${day.demos} opened the demo, ${day.pricing} saw the price, ${day.checkouts} clicked checkout, ${day.paid} paid`}>
            <div className="flex h-32 items-end gap-0.5">
              {lines.map(([key, , color]) => <span key={key} className="w-2 rounded-t-sm" style={{ height: day[key] ? `${Math.max(3, (day[key] / most) * 100)}%` : 1, background: color, opacity: day[key] ? 1 : 0.3 }} />)}
            </div>
            <p className="mt-1.5 text-[11px] text-[#9A9A9A]">{day.date.slice(5)}</p>
          </div>
        ))}
      </div>
    </Card>
  )
}

function Journeys({ list }: { list: Journey[] }) {
  return (
    <Card title="Visitors of this preview" hint="Each entry is one browser, not a known person. It may be the owner, an employee or someone the link was forwarded to.">
      {list.length === 0 ? <p className="text-sm text-[#9A9A9A]">Nobody yet in this period.</p> : (
        <div className="space-y-2">
          {list.map((visitor, index) => (
            <details key={visitor.label} open={index === 0} className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
              <summary className="cursor-pointer text-sm text-white/80">
                <b className="text-white">{visitor.label}</b> · {visitor.device === 'mobile' ? 'phone' : 'computer'} · {new Date(visitor.firstAt).toLocaleString()}
                {visitor.returning && ' · came back'}
                {visitor.paid ? ' · paid' : visitor.checkout ? ' · clicked checkout' : visitor.price ? ' · saw the price' : ''}
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-[#9A9A9A]">
                On the page {duration(visitor.visibleMs)} · demo on screen {duration(visitor.demoMs)} · {visitor.runs} {visitor.runs === 1 ? 'viewing' : 'viewings'}{visitor.replays ? `, ${visitor.replays} watched again` : ''}
                {visitor.furthest && <> · furthest: {visitor.furthest} · last seen: {visitor.lastConfirmed}</>}
                {' '}· price {visitor.price ? 'seen' : 'not seen'} · {visitor.contact ? 'clicked to call' : 'no call click'} · {visitor.checkout ? 'checkout clicked' : 'no checkout'} · {visitor.paid ? 'paid' : 'not paid'}
              </p>
              {visitor.sessions.map((session, position) => (
                <div key={session.startedAt} className="mt-3">
                  {visitor.sessions.length > 1 && <p className="mb-1 text-xs font-semibold text-white/70">Visit {position + 1}, {new Date(session.startedAt).toLocaleString()}</p>}
                  <ol className="space-y-1 border-l border-white/10 pl-3 text-sm">
                    {session.lines.map((line, at) => (
                      <li key={at} className="flex gap-3">
                        <span className="w-14 shrink-0 font-mono text-xs leading-5 text-[#9A9A9A]">{clock(line.offsetMs)}</span>
                        <span className="text-white/85">{line.text}{visitor.runs > 1 && line.run ? <span className="text-xs text-[#9A9A9A]"> · viewing {line.run}</span> : null}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </details>
          ))}
        </div>
      )}
    </Card>
  )
}

const Th = ({ children, wide }: { children?: ReactNode; wide?: boolean }) => <th className={`whitespace-nowrap pb-2 pr-4 align-bottom font-medium ${wide ? 'w-[34%]' : ''}`}>{children}</th>
const Td = ({ children, strong }: { children?: ReactNode; strong?: boolean }) => <td className={`whitespace-nowrap py-2 pr-4 ${strong ? 'font-medium text-white' : ''}`}>{children}</td>
