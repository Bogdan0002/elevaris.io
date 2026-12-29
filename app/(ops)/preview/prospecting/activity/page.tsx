'use client'

import { useEffect, useState } from 'react'
import { api, box, soft } from '../api'

export default function ActivityPage() {
  const [rows, setRows] = useState<any[]>([])
  const [error, setError] = useState('')
  useEffect(() => { api<any[]>('/api/prospecting/activity').then(setRows).catch((problem) => setError(problem.message)) }, [])
  return (
    <div className="mx-auto grid max-w-4xl gap-4">
      <h1 className="text-2xl font-semibold">Activity</h1>
      {error ? <p className="text-sm text-[#FF8F7E]">{error}</p> : null}
      <div className={`${box} divide-y divide-white/10`}>
        {rows.map((row) => (
          <div key={row.id} className="p-3 text-sm">
            <p>{row.prospecting_leads?.business_name || 'Workspace'} · {row.event_type.replace(/_/g, ' ')}</p>
            <p className={soft}>{new Date(row.occurred_at).toLocaleString()} · {row.operator}</p>
          </div>
        ))}
        {!rows.length ? <p className={`p-4 ${soft}`}>No activity yet.</p> : null}
      </div>
    </div>
  )
}
