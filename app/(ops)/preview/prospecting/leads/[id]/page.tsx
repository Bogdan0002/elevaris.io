'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { api, box, copyText, field, localTime, quiet, soft, strong } from '../../api'

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState('')
  const [notes, setNotes] = useState('')
  const [products, setProducts] = useState<any[]>([])

  const load = () => api(`/api/prospecting/leads/${id}`).then((detail) => { setData(detail); setNotes(detail.lead.sales_notes || '') }).catch((problem) => setError(problem.message))
  useEffect(() => { void load(); api('/api/prospecting/settings').then((settings) => setProducts(settings.products || [])).catch(() => undefined) }, [id])

  async function save(patch: Record<string, unknown>) {
    await api(`/api/prospecting/leads/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
    await load()
  }

  async function won() {
    const product = products[0]
    await api('/api/prospecting/settings', { method: 'POST', body: JSON.stringify({ kind: 'opportunity', opportunity: { lead_id: id, product_id: data.lead.primary_product_id || product?.id, status: 'won', stage: 'won', paying_mrr: data.lead.quoted_monthly_price || product?.default_monthly_price || 0, committed_mrr: data.lead.quoted_monthly_price || product?.default_monthly_price || 0, sale_at: new Date().toISOString(), currency: 'USD' } }) })
    await save({ lifecycle_stage: 'won' })
  }

  if (error) return <p className="text-sm text-[#FF8F7E]">{error}</p>
  if (!data) return <div className={`${box} h-40 animate-pulse`} />
  const lead = data.lead
  return (
    <div className="mx-auto grid max-w-5xl gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{lead.business_name}</h1>
          <p className={soft}>{lead.city} {lead.state_code} · {localTime(lead.timezone)} · {lead.lifecycle_stage}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={strong} onClick={() => lead.phone_e164 && void copyText(lead.phone_e164)}>Copy phone</button>
          {lead.website_url ? <a className={quiet} href={lead.website_url} target="_blank" rel="noreferrer">Website</a> : null}
          {lead.google_maps_url ? <a className={quiet} href={lead.google_maps_url} target="_blank" rel="noreferrer">Maps</a> : null}
          <button className={quiet} onClick={() => void won()}>Mark won</button>
        </div>
      </header>

      <section className={`${box} grid gap-3 p-4 sm:grid-cols-2`}>
        <p>Phone: {lead.phone_e164 || lead.phone_original || 'Unknown'}</p>
        <p>Owner: {lead.owner_name || 'Unknown'}</p>
        <p>Rating: {lead.google_rating || 'Unknown'} · {lead.google_review_count ?? 'Unknown'} reviews</p>
        <p>Website: {lead.website_type || 'Unknown'} · {lead.website_quality || 'Unknown quality'}</p>
        <label className="grid gap-1 text-sm">Website quality
          <select className={field} value={lead.website_quality || ''} onChange={(event) => void save({ website_quality: event.target.value || null })}>
            <option value="">Unknown</option>
            {['excellent', 'good', 'average', 'outdated', 'very_poor'].map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Stage
          <select className={field} value={lead.lifecycle_stage} onChange={(event) => void save({ lifecycle_stage: event.target.value })}>
            {['new', 'researched', 'ready_to_call', 'attempted', 'connected', 'interested', 'demo_sent', 'follow_up_scheduled', 'negotiating', 'won', 'lost', 'nurture', 'disqualified'].map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm sm:col-span-2">Notes
          <textarea className={`${field} min-h-[90px]`} value={notes} onChange={(event) => setNotes(event.target.value)} onBlur={() => void save({ sales_notes: notes })} />
        </label>
      </section>

      <section className={`${box} p-4`}>
        <h2 className="font-medium">Linked assets</h2>
        <div className="mt-2 grid gap-2 text-sm">
          {(data.links?.previews || []).map((preview: any) => <a key={preview.id} href={preview.url} target="_blank" rel="noreferrer" className="text-[#6CB6FF]">{preview.slug}</a>)}
          {(data.links?.demos || []).map((demo: any) => <a key={demo.id} href={demo.url} target="_blank" rel="noreferrer" className="text-[#6CB6FF]">AI demo · {demo.status}</a>)}
          {!data.links?.previews?.length && !data.links?.demos?.length ? <p className={soft}>No preview or demo is linked yet.</p> : null}
        </div>
      </section>

      <section className={`${box} p-4`}>
        <h2 className="font-medium">History</h2>
        <div className="mt-3 grid gap-2 text-sm">
          {data.interactions.map((item: any) => <p key={item.id}>{new Date(item.occurred_at).toLocaleString()} · {item.interaction_type} · {item.outcome || ''}{item.voided ? ' · corrected' : ''}</p>)}
          {!data.interactions.length ? <p className={soft}>No interactions yet.</p> : null}
        </div>
      </section>
      <Link href="/preview/prospecting/leads" className={soft}>Back to leads</Link>
    </div>
  )
}
