'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { api, box, field, quiet, soft, strong } from '../api'

export default function CampaignsPage() {
  const [rows, setRows] = useState<any[]>([])
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [industry, setIndustry] = useState('')
  const [region, setRegion] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => api<any[]>('/api/prospecting/campaigns').then(setRows).catch((problem) => setError(problem.message))
  useEffect(() => { void load() }, [])

  async function create() {
    setBusy(true)
    setError('')
    try {
      await api('/api/prospecting/campaigns', { method: 'POST', body: JSON.stringify({ name, industry, region, status: 'active' }) })
      setName('')
      await load()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not create the campaign')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-5">
      <h1 className="text-2xl font-semibold">Campaigns</h1>
      {error ? <p className="text-sm text-[#FF8F7E]">{error}</p> : null}
      <form className={`${box} grid gap-3 p-4 sm:grid-cols-4`} onSubmit={(event) => { event.preventDefault(); void create() }}>
        <input className={field} placeholder="Florida Auto Detailing" value={name} onChange={(event) => setName(event.target.value)} required />
        <input className={field} placeholder="Industry" value={industry} onChange={(event) => setIndustry(event.target.value)} />
        <input className={field} placeholder="State or region" value={region} onChange={(event) => setRegion(event.target.value)} />
        <button className={strong} disabled={busy || !name.trim()}>Create campaign</button>
      </form>
      <div className="grid gap-3">
        {rows.map((campaign) => (
          <Link key={campaign.id} href={`/preview/prospecting/campaigns/${campaign.id}`} className={`${box} flex flex-wrap items-center justify-between gap-3 p-4`}>
            <div>
              <p className="font-medium">{campaign.name}</p>
              <p className={soft}>{campaign.industry || 'Any industry'} · {campaign.region || campaign.country} · {campaign.status}</p>
            </div>
            <p className="text-sm">{campaign.lead_count} leads</p>
          </Link>
        ))}
        {!rows.length ? <p className={soft}>No campaigns yet. Create one, then import a CSV.</p> : null}
      </div>
    </div>
  )
}
