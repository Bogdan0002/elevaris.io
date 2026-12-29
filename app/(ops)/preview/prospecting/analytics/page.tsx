'use client'

import { useEffect, useState } from 'react'
import { api, box, field, soft } from '../api'

function show(rate: { value: number | null; sample: number }) {
  if (!rate || rate.value == null) return 'Unavailable'
  return `${Math.round(rate.value * 100)}% · n=${rate.sample}`
}

export default function AnalyticsPage() {
  const [range, setRange] = useState('last_30')
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api(`/api/prospecting/analytics?range=${range}`).then(setData).catch((problem) => setError(problem.message))
  }, [range])

  if (error) return <p className="text-sm text-[#FF8F7E]">{error}</p>
  if (!data) return <div className={`${box} h-32 animate-pulse`} />
  const m = data.metrics
  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-semibold">Analytics</h1><p className={soft}>Every rate shows its sample size. Empty denominators stay unavailable.</p></div>
        <select className={field} value={range} onChange={(event) => setRange(event.target.value)}>
          {['today', 'this_week', 'last_7', 'last_30', 'this_month'].map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}
        </select>
      </header>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Attempts', m.attempts], ['Unique businesses', m.uniqueBusinesses], ['Answer rate', show(m.answerRate)],
          ['Decision-maker rate', show(m.decisionMakerRate)], ['Pitch rate', show(m.pitchRate)], ['Interest rate', show(m.interestRate)],
          ['Demos sent', m.demosSent], ['Customers', m.customers], ['MRR', m.mrr == null ? 'Unavailable' : `$${m.mrr}`],
          ['Call to sale', show(m.callToSale)], ['Callbacks', m.callbacks], ['Pitches', m.pitches],
        ].map(([label, value]) => <div key={String(label)} className={`${box} p-4`}><p className={soft}>{label}</p><p className="mt-1 text-xl font-semibold">{value}</p></div>)}
      </section>

      <section className={`${box} p-4`}>
        <h2 className="font-medium">First-attempt cohorts</h2>
        <p className={`mt-1 ${soft}`}>The first outbound outcome stays fixed. Later callbacks and sales remain in that original cohort.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-[#B4B1BB]"><tr><th className="p-2">Cohort</th><th className="p-2">Prospects</th><th className="p-2">Callbacks</th><th className="p-2">Demos sent</th><th className="p-2">Customers</th><th className="p-2">MRR</th><th className="p-2">Conversion</th></tr></thead>
            <tbody>
              {data.cohorts.map((row: any) => <tr key={row.cohort} className="border-t border-white/10"><td className="p-2">{row.cohort}</td><td className="p-2">{row.prospects}</td><td className="p-2">{row.callbacks}</td><td className="p-2">{row.demosSent}</td><td className="p-2">{row.customers}</td><td className="p-2">${row.mrr}</td><td className="p-2">{show(row.conversion)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        {[['Industry', data.byIndustry], ['State', data.byState], ['Opener', data.byOpener], ['Website', data.byWebsite]].map(([title, rows]) => (
          <div key={String(title)} className={`${box} p-4`}>
            <h2 className="font-medium">{title}</h2>
            <div className="mt-2 grid gap-1 text-sm">
              {(rows as any[]).slice(0, 8).map((row) => <p key={row.name}>{row.name}: {row.attempts} attempts · {show(row.answerRate)}{row.lowSample ? ' · low sample' : ''}</p>)}
              {!(rows as any[]).length ? <p className={soft}>No data in this period.</p> : null}
            </div>
          </div>
        ))}
      </section>

      <section className={`${box} p-4`}>
        <h2 className="font-medium">Batches of attempted calls</h2>
        <div className="mt-2 grid gap-1 text-sm">
          {data.batches.map((batch: any) => <p key={`${batch.start}-${batch.end}`}>Calls {batch.start}-{batch.end}: {batch.attempts} attempts · {show(batch.answerRate)} · cohort age {batch.matureDays} days</p>)}
        </div>
      </section>

      <section className={`${box} p-4`}>
        <h2 className="font-medium">Objections</h2>
        <div className="mt-2 grid gap-1 text-sm">
          {data.objections.map((row: any) => <p key={row.category}>{row.category}: {row.count} · resolved {row.resolved}</p>)}
          {!data.objections.length ? <p className={soft}>No objections recorded yet.</p> : null}
        </div>
      </section>
    </div>
  )
}
