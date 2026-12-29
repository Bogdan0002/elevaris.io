'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { api, box, copyText, field, localTime, quiet, soft, strong } from '../api'

function LeadsInner() {
  const params = useSearchParams()
  const router = useRouter()
  const [rows, setRows] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({ campaignId: params.get('campaignId') || '' })
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState('')
  const [quick, setQuick] = useState(params.get('quick') === '1')
  const [form, setForm] = useState({ businessName: '', phoneOriginal: '', websiteUrl: '', city: '', state: '', industry: '' })
  const [duplicate, setDuplicate] = useState<any>(null)

  const query = () => {
    const q = new URLSearchParams({ page: String(page), pageSize: '50', search })
    Object.entries(filters).forEach(([key, value]) => { if (value) q.set(key, value) })
    return q.toString()
  }

  const load = () => api(`/api/prospecting/leads?${query()}`).then((data) => { setRows(data.rows || []); setTotal(data.total || 0) }).catch((problem) => setError(problem.message))
  const filterKey = JSON.stringify(filters)
  useEffect(() => { void load() }, [page, search, filterKey])

  async function saveLead(andCall = false) {
    setError('')
    try {
      const check = await api('/api/prospecting/leads', { method: 'POST', body: JSON.stringify({ action: 'check', lead: form }) })
      if (check.match?.kind !== 'none') { setDuplicate(check); return }
      const created = await api('/api/prospecting/leads', { method: 'POST', body: JSON.stringify({ lead: form, campaignId: filters.campaignId || null }) })
      setForm({ businessName: '', phoneOriginal: '', websiteUrl: '', city: '', state: '', industry: '' })
      if (andCall) {
        await api('/api/prospecting/session', { method: 'POST', body: JSON.stringify({ action: 'start', leadIds: [created.id], settings: { uncontactedOnly: false, includeContacted: true } }) })
        router.push('/preview/prospecting/call')
      } else await load()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not save the lead')
    }
  }

  async function bulk(action: string, payload: Record<string, unknown> = {}) {
    if (!selected.length) return
    if (action === 'archive' && !confirm('Archive the selected leads? Their call history stays.')) return
    await api('/api/prospecting/leads', { method: 'POST', body: JSON.stringify({ action: 'bulk', ids: selected, bulkAction: action, payload }) })
    setSelected([])
    await load()
  }

  async function exportLeads() {
    const response = await fetch('/api/prospecting/export', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'ghl', ids: selected.length ? selected : undefined, filters }) })
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'leads.csv'
    link.click()
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-semibold">Leads</h1><p className={soft}>{total} matching prospects</p></div>
        <div className="flex flex-wrap gap-2">
          <button className={quiet} onClick={() => setQuick((value) => !value)}>Quick add</button>
          <button className={quiet} onClick={() => void exportLeads()}>Export</button>
        </div>
      </header>
      {error ? <p className="text-sm text-[#FF8F7E]">{error}</p> : null}

      {quick ? (
        <form className={`${box} grid gap-2 p-4 sm:grid-cols-3`} onSubmit={(event) => { event.preventDefault(); void saveLead(false) }}>
          <input className={field} placeholder="Business name" value={form.businessName} onChange={(event) => setForm({ ...form, businessName: event.target.value })} required />
          <input className={field} placeholder="Phone" value={form.phoneOriginal} onChange={(event) => setForm({ ...form, phoneOriginal: event.target.value })} required />
          <input className={field} placeholder="Website or Maps URL" value={form.websiteUrl} onChange={(event) => setForm({ ...form, websiteUrl: event.target.value })} />
          <input className={field} placeholder="City" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} />
          <input className={field} placeholder="State" value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} />
          <input className={field} placeholder="Industry" value={form.industry} onChange={(event) => setForm({ ...form, industry: event.target.value })} />
          <button className={strong} type="submit">Save</button>
          <button className={quiet} type="button" onClick={() => void saveLead(true)}>Save and open in call workspace</button>
          {duplicate ? <p className="sm:col-span-3 text-sm text-[#F5C26B]">This looks like an existing lead. <Link className="underline" href={`/preview/prospecting/leads/${duplicate.match.leadId}`}>Open it</Link> · {duplicate.match.reason}</p> : null}
        </form>
      ) : null}

      <div className="grid gap-2 md:grid-cols-4">
        <input className={field} placeholder="Search name, phone, city" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value) }} />
        <select className={field} value={filters.websiteType || ''} onChange={(event) => { setPage(1); setFilters({ ...filters, websiteType: event.target.value }) }}>
          <option value="">Any website type</option>
          <option value="independent">Independent website</option>
          <option value="facebook">Facebook</option>
          <option value="no_website">No website listed</option>
        </select>
        <select className={field} value={filters.neverCalled || ''} onChange={(event) => { setPage(1); setFilters({ ...filters, neverCalled: event.target.value }) }}>
          <option value="">Called or not</option>
          <option value="1">Never called</option>
        </select>
        <select className={field} value={filters.openNow || ''} onChange={(event) => { setPage(1); setFilters({ ...filters, openNow: event.target.value }) }}>
          <option value="">Any hours</option>
          <option value="1">Open now</option>
        </select>
        <select className={field} value={filters.stage || ''} onChange={(event) => { setPage(1); setFilters({ ...filters, stage: event.target.value }) }}>
          <option value="">Any stage</option>
          {['new', 'attempted', 'connected', 'interested', 'demo_sent', 'follow_up_scheduled', 'won', 'lost', 'disqualified'].map((stage) => <option key={stage} value={stage}>{stage}</option>)}
        </select>
        <select className={field} value={filters.timezone || ''} onChange={(event) => { setPage(1); setFilters({ ...filters, timezone: event.target.value }) }}>
          <option value="">Any timezone</option>
          {['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles'].map((zone) => <option key={zone} value={zone}>{zone}</option>)}
        </select>
      </div>

      {selected.length ? (
        <div className="flex flex-wrap gap-2">
          <button className={quiet} onClick={() => void bulk('priority', { priority: 'high' })}>Set high priority</button>
          <button className={quiet} onClick={() => void bulk('archive')}>Archive selected</button>
        </div>
      ) : null}

      <div className={`${box} hidden overflow-x-auto md:block`}>
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead className="sticky top-0 bg-[#141216] text-[#B4B1BB]">
            <tr>
              <th className="p-2"><input type="checkbox" checked={selected.length === rows.length && rows.length > 0} onChange={(event) => setSelected(event.target.checked ? rows.map((row) => row.id) : [])} /></th>
              <th className="p-2">Business</th><th className="p-2">Phone</th><th className="p-2">Website</th><th className="p-2">City</th><th className="p-2">Local time</th><th className="p-2">Rating</th><th className="p-2">Stage</th><th className="p-2">Last outcome</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((lead) => (
              <tr key={lead.id} className="border-t border-white/10">
                <td className="p-2"><input type="checkbox" checked={selected.includes(lead.id)} onChange={(event) => setSelected(event.target.checked ? [...selected, lead.id] : selected.filter((id) => id !== lead.id))} /></td>
                <td className="p-2"><Link href={`/preview/prospecting/leads/${lead.id}`} className="text-[#FF6A55]">{lead.business_name}</Link>{lead.do_not_contact ? <span className="ml-2 text-xs text-[#FF8F7E]">Do not contact</span> : null}</td>
                <td className="p-2"><button className="text-left" onClick={() => lead.phone_e164 && void copyText(lead.phone_e164)}>{lead.phone_e164 || 'No phone'}</button></td>
                <td className="p-2">{lead.website_url ? <a href={lead.website_url} target="_blank" rel="noreferrer" className="text-[#6CB6FF]">Open</a> : 'None'}</td>
                <td className="p-2">{lead.city} {lead.state_code}</td>
                <td className="p-2">{localTime(lead.timezone)}</td>
                <td className="p-2">{lead.google_rating || '—'} {lead.google_review_count ? `(${lead.google_review_count})` : ''}</td>
                <td className="p-2">{lead.lifecycle_stage}</td>
                <td className="p-2">{lead.last_call_outcome || 'Not called'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-2 md:hidden">
        {rows.map((lead) => (
          <Link key={lead.id} href={`/preview/prospecting/leads/${lead.id}`} className={`${box} p-4`}>
            <p className="font-medium">{lead.business_name}</p>
            <p className={soft}>{lead.phone_e164 || 'No phone'} · {lead.city} {lead.state_code}</p>
            <p className={soft}>{lead.lifecycle_stage} · {lead.last_call_outcome || 'Not called'}</p>
          </Link>
        ))}
      </div>

      <div className="flex gap-2">
        <button className={quiet} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <button className={quiet} disabled={page * 50 >= total} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  )
}

export default function LeadsPage() {
  return <Suspense fallback={<p className={soft}>Loading leads</p>}><LeadsInner /></Suspense>
}
