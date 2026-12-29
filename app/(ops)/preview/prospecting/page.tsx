'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { api, box, quiet, soft, strong } from './api'

const RANGES = [
  ['today', 'Today'], ['yesterday', 'Yesterday'], ['last_7', 'Last 7 days'], ['this_week', 'This week'],
  ['last_week', 'Last week'], ['last_30', 'Last 30 days'], ['this_month', 'This month'], ['last_month', 'Last month'],
]

function pct(rate: { value: number | null; sample: number } | undefined) {
  if (!rate || rate.value == null) return 'Unavailable'
  return `${Math.round(rate.value * 100)}% · n=${rate.sample}`
}

function delta(current: number, previous: number) {
  if (!previous && !current) return 'No earlier calls'
  const diff = current - previous
  return `${diff >= 0 ? '+' : ''}${diff} vs previous period`
}

export default function ProspectingOverview() {
  const [range, setRange] = useState('today')
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    api(`/api/prospecting/overview?range=${range}`).then(setData).catch((problem) => setError(problem.message)).finally(() => setLoading(false))
  }, [range])

  if (loading) return <div className="grid gap-3">{[1, 2, 3].map((item) => <div key={item} className={`${box} h-24 animate-pulse`} />)}</div>
  if (error) return <p className="rounded-xl border border-[#FF6A55]/40 bg-[#141216] p-4 text-sm">{error}</p>
  if (!data) return null

  const m = data.metrics
  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Prospecting</h1>
          <p className={soft}>What to work on now, and how today is going. Times for your own reporting use {data.settings?.operator_timezone || 'Europe/Copenhagen'}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.session ? <Link href="/preview/prospecting/call" className={strong}>Resume last calling session</Link> : <Link href="/preview/prospecting/call" className={strong}>Start a calling session</Link>}
          <Link href="/preview/prospecting/import" className={quiet}>Import CSV</Link>
          <Link href="/preview/prospecting/leads?quick=1" className={quiet}>Quick add lead</Link>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        {RANGES.map(([key, label]) => <button key={key} type="button" onClick={() => setRange(key)} className={`rounded-lg px-3 py-1.5 text-sm ${range === key ? 'bg-white text-black' : 'border border-white/15 text-[#B4B1BB]'}`}>{label}</button>)}
      </div>

      {data.empty ? <div className={`${box} p-5`}><p className="font-medium">No calling activity yet</p><p className={`mt-1 ${soft}`}>Create a campaign, import a CSV, and start a session. The numbers below stay empty until real calls are logged.</p></div> : null}

      <section className="grid gap-3 md:grid-cols-4">
        <div className={`${box} p-4 md:col-span-2`}><p className={soft}>Calls attempted</p><p className="mt-1 text-3xl font-semibold">{m.attempts}</p><p className={`mt-1 ${soft}`}>{delta(m.attempts, data.previous.attempts)}</p></div>
        <div className={`${box} p-4`}><p className={soft}>Answer rate</p><p className="mt-1 text-2xl font-semibold">{pct(m.answerRate)}</p></div>
        <div className={`${box} p-4`}><p className={soft}>Weekly target</p><p className="mt-1 text-2xl font-semibold">{data.week.target == null ? 'Not set' : `${data.week.attempts} / ${data.week.target}`}</p><p className={`mt-1 ${soft}`}>{data.week.remaining == null ? 'Set a weekly goal in Settings' : `${data.week.remaining} calls left`}</p></div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Unique businesses', m.uniqueBusinesses],
          ['Answered', m.answered],
          ['Decision makers', m.decisionMakers],
          ['Pitches', m.pitches],
          ['Interested', m.interested],
          ['Demos sent', m.demosSent],
          ['Customers won', m.customers],
          ['Paying MRR', data.revenue.verifiedAvailable ? `$${data.revenue.payingMrr}` : 'Unavailable'],
        ].map(([label, value]) => <div key={String(label)} className={`${box} p-4`}><p className={soft}>{label}</p><p className="mt-1 text-xl font-semibold">{value}</p></div>)}
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <div className={`${box} p-4`}>
          <h2 className="font-medium">Follow-ups</h2>
          <p className={`mt-2 ${soft}`}>{data.followups.overdue.length} overdue · {data.followups.today.length} due today</p>
          <div className="mt-3 grid gap-2">
            {[...data.followups.overdue, ...data.followups.today].slice(0, 6).map((item: any) => <Link key={item.id} href={`/preview/prospecting/leads/${item.lead_id}`} className="text-sm text-[#FF6A55]">{item.followup_type} · {new Date(item.due_at).toLocaleString()}</Link>)}
            {!data.followups.overdue.length && !data.followups.today.length ? <p className={soft}>Nothing due right now.</p> : null}
          </div>
        </div>
        <div className={`${box} p-4`}>
          <h2 className="font-medium">Recently contacted</h2>
          <div className="mt-3 grid gap-2">
            {data.recent.map((lead: any) => <Link key={lead.id} href={`/preview/prospecting/leads/${lead.id}`} className="flex justify-between text-sm"><span>{lead.business_name}</span><span className={soft}>{lead.last_call_outcome || 'Contacted'}</span></Link>)}
            {!data.recent.length ? <p className={soft}>No contacted prospects yet.</p> : null}
          </div>
        </div>
      </section>

      <details className={`${box} p-4`}>
        <summary className="cursor-pointer font-medium">More metrics and definitions</summary>
        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <p>Voicemails: {m.voicemails}</p>
          <p>Busy: {m.busy}</p>
          <p>Invalid numbers: {m.invalid}</p>
          <p>Callbacks: {m.callbacks}</p>
          <p>Conversion: {pct(m.callToSale)}</p>
          <p>Committed MRR: ${data.revenue.committedMrr || 0}</p>
        </div>
        <div className="mt-4 grid gap-2 text-sm text-[#B4B1BB]">
          {Object.entries(data.definitions).map(([key, text]) => <p key={key}><span className="text-white">{key}:</span> {String(text)}</p>)}
        </div>
      </details>
    </div>
  )
}
