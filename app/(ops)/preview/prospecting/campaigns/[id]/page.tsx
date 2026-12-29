'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { api, box, quiet, soft, strong } from '../../api'

export default function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [data, setData] = useState<any>(null)
  const [leads, setLeads] = useState<any[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/api/prospecting/campaigns/${id}`).then(setData).catch((problem) => setError(problem.message))
    api(`/api/prospecting/leads?campaignId=${id}&pageSize=50`).then((result) => setLeads(result.rows || [])).catch(() => undefined)
  }, [id])

  async function start() {
    try {
      await api('/api/prospecting/session', { method: 'POST', body: JSON.stringify({ action: 'start', campaignId: id, settings: { uncontactedOnly: true } }) })
      router.push('/preview/prospecting/call')
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not start the session')
    }
  }

  async function archive() {
    await api(`/api/prospecting/campaigns/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'archived' }) })
    router.push('/preview/prospecting/campaigns')
  }

  async function duplicate() {
    const copy = await api(`/api/prospecting/campaigns/${id}`, { method: 'PATCH', body: JSON.stringify({ action: 'duplicate' }) })
    router.push(`/preview/prospecting/campaigns/${copy.id}`)
  }

  if (error) return <p className="text-sm text-[#FF8F7E]">{error}</p>
  if (!data) return <div className={`${box} h-32 animate-pulse`} />
  const campaign = data.campaign
  return (
    <div className="mx-auto grid max-w-5xl gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{campaign.name}</h1>
          <p className={soft}>{data.leadCount} leads · {campaign.status} · {data.contactedElsewhere} already contacted</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={strong} onClick={() => void start()}>Start calling session</button>
          <Link href={`/preview/prospecting/import?campaignId=${id}`} className={quiet}>Import CSV</Link>
          <Link href={`/preview/prospecting/leads?campaignId=${id}`} className={quiet}>Open leads</Link>
          <button className={quiet} onClick={() => void duplicate()}>Duplicate settings</button>
          <button className={quiet} onClick={() => void archive()}>Archive</button>
        </div>
      </header>
      {data.contactedElsewhere ? <p className="rounded-lg border border-[#F5C26B]/40 bg-[#F5C26B]/10 p-3 text-sm text-[#F5C26B]">Some of these businesses were already contacted. The queue skips them unless you choose to include contacted leads.</p> : null}
      <div className={`${box} overflow-x-auto`}>
        <table className="w-full text-left text-sm">
          <thead className="text-[#B4B1BB]"><tr><th className="p-3">Business</th><th className="p-3">Phone</th><th className="p-3">City</th><th className="p-3">Stage</th><th className="p-3">Last outcome</th></tr></thead>
          <tbody>
            {leads.map((lead) => (
              <tr key={lead.id} className="border-t border-white/10">
                <td className="p-3"><Link href={`/preview/prospecting/leads/${lead.id}`} className="text-[#FF6A55]">{lead.business_name}</Link></td>
                <td className="p-3">{lead.phone_e164 || 'No phone'}</td>
                <td className="p-3">{lead.city} {lead.state_code}</td>
                <td className="p-3">{lead.lifecycle_stage}</td>
                <td className="p-3">{lead.last_call_outcome || 'Not called'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!leads.length ? <p className={`p-4 ${soft}`}>No leads in this campaign yet.</p> : null}
      </div>
    </div>
  )
}
