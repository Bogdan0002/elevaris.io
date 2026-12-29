'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { api, box, quiet, soft } from '../api'

const SECTIONS = ['overdue', 'today', 'upcoming', 'completed', 'snoozed', 'cancelled'] as const

export default function FollowupsPage() {
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState('')
  const load = () => api('/api/prospecting/followups').then(setData).catch((problem) => setError(problem.message))
  useEffect(() => { void load() }, [])

  async function update(id: string, patch: Record<string, unknown>) {
    await api('/api/prospecting/followups', { method: 'PATCH', body: JSON.stringify({ id, ...patch }) })
    await load()
  }

  if (error) return <p className="text-sm text-[#FF8F7E]">{error}</p>
  if (!data) return <div className={`${box} h-32 animate-pulse`} />
  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <h1 className="text-2xl font-semibold">Follow-ups</h1>
      <p className={soft}>These are internal tasks only. Nothing is sent automatically.</p>
      {SECTIONS.map((section) => (
        <section key={section} className={`${box} p-4`}>
          <h2 className="font-medium capitalize">{section}</h2>
          <div className="mt-3 grid gap-3">
            {(data[section] || []).map((item: any) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-sm">
                <div>
                  <Link href={`/preview/prospecting/leads/${item.lead_id}`} className="text-[#FF6A55]">{item.prospecting_leads?.business_name || 'Lead'}</Link>
                  <p className={soft}>{item.followup_type} · {new Date(item.due_at).toLocaleString()} · {item.timezone}</p>
                </div>
                {item.status === 'open' ? (
                  <div className="flex gap-2">
                    <button className={quiet} onClick={() => void update(item.id, { status: 'completed', completionOutcome: 'Done' })}>Complete</button>
                    <button className={quiet} onClick={() => void update(item.id, { status: 'snoozed', dueAt: new Date(Date.now() + 86400000).toISOString() })}>Snooze 1 day</button>
                  </div>
                ) : null}
              </div>
            ))}
            {!(data[section] || []).length ? <p className={soft}>None</p> : null}
          </div>
        </section>
      ))}
    </div>
  )
}
