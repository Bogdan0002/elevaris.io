'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { CALL_OUTCOMES } from '@/lib/prospecting/outcomes'
import { renderScript, scriptAvailable } from '@/lib/prospecting/scripts'
import { SHORTCUT_GUIDE, shortcutFromEvent } from '@/lib/prospecting/shortcuts'
import { digitsOnly, formatPhoneCopy } from '@/lib/prospecting/phone'
import { openState } from '@/lib/prospecting/hours'
import { api, box, copyText, field, localTime, quiet, soft, strong } from '../api'

export default function CallWorkspacePage() {
  const [state, setState] = useState<any>(null)
  const [campaigns, setCampaigns] = useState<any[]>([])
  const [settings, setSettings] = useState<any>(null)
  const [campaignId, setCampaignId] = useState('')
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [answered, setAnswered] = useState(false)
  const [products, setProducts] = useState<any[]>([])
  const [scripts, setScripts] = useState<any[]>([])
  const [scriptId, setScriptId] = useState('')
  const [productId, setProductId] = useState('')
  const [queueSearch, setQueueSearch] = useState('')
  const [timer, setTimer] = useState<number | null>(null)

  const lead = state?.current?.lead
  const lockToken = state?.session?.lock_token

  const load = () => api('/api/prospecting/session').then((data) => {
    setState(data)
    setNotes(data?.current?.lead?.sales_notes || '')
  }).catch((problem) => setError(problem.message))

  useEffect(() => {
    void load()
    api<any[]>('/api/prospecting/campaigns').then(setCampaigns).catch(() => undefined)
    api('/api/prospecting/settings').then((data) => { setSettings(data.settings); setProducts(data.products || []); setScripts(data.scripts || []) }).catch(() => undefined)
  }, [])

  const timerOn = timer != null
  useEffect(() => {
    if (!timerOn) return
    const id = window.setInterval(() => setTimer((value) => (value == null ? value : value + 1)), 1000)
    return () => window.clearInterval(id)
  }, [timerOn])

  function flash(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(''), 1600)
  }

  async function copyPhone(format?: 'e164' | 'digits' | 'original') {
    if (!lead) return
    const value = formatPhoneCopy(lead.phone_original, lead.phone_e164, format || settings?.default_copy_format || 'e164')
    await copyText(value)
    flash('Phone copied. This does not log a call.')
  }

  async function start() {
    setBusy(true); setError('')
    try {
      const next = await api('/api/prospecting/session', { method: 'POST', body: JSON.stringify({ action: 'start', campaignId: campaignId || null, scriptId: scriptId || null, settings: { uncontactedOnly: true } }) })
      setState(next)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not start')
    } finally { setBusy(false) }
  }

  async function log(outcome: string, extra: Record<string, boolean> = {}) {
    if (!lead || !state?.session || busy) return
    setBusy(true); setError('')
    try {
      if (notes !== (lead.sales_notes || '')) {
        await api(`/api/prospecting/leads/${lead.id}`, { method: 'PATCH', body: JSON.stringify({ sales_notes: notes, primary_product_id: productId || lead.primary_product_id }) })
      }
      const next = await api('/api/prospecting/session', { method: 'POST', body: JSON.stringify({
        action: 'log', sessionId: state.session.id, leadId: lead.id, campaignId: state.session.campaign_id, outcome,
        facts: extra, notes, productId: productId || null, scriptId: scriptId || null, durationSeconds: timer, lockToken,
        idempotencyKey: `${state.session.id}:${lead.id}:${outcome}:${Date.now()}`,
      }) })
      setState(next)
      setAnswered(false)
      setTimer(null)
      setNotes(next?.current?.lead?.sales_notes || '')
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not log the call')
    } finally { setBusy(false) }
  }

  async function act(action: string, extra: Record<string, unknown> = {}) {
    if (!state?.session) return
    setBusy(true)
    try {
      const next = await api('/api/prospecting/session', { method: 'POST', body: JSON.stringify({ action, sessionId: state.session.id, lockToken, ...extra }) })
      setState(next)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Action failed')
    } finally { setBusy(false) }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const action = shortcutFromEvent(event)
      if (!action || !lead) return
      event.preventDefault()
      if (action === 'copy_phone') void copyPhone()
      else if (action === 'open_website' && lead.website_url) window.open(lead.website_url, '_blank')
      else if (action === 'open_maps') window.open(lead.google_maps_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lead.business_name + ' ' + (lead.city || ''))}`, '_blank')
      else if (action === 'answered') setAnswered(true)
      else if (action === 'undo') void act('undo')
      else if (action === 'next') void act('move', { direction: 'next' })
      else if (action === 'previous') void act('move', { direction: 'previous' })
      else if (action === 'note') document.getElementById('call-notes')?.focus()
      else if (action === 'follow_up') document.getElementById('follow-up')?.focus()
      else if (['no_answer', 'voicemail', 'busy', 'gatekeeper', 'not_interested', 'interested', 'callback_requested', 'wrong_number'].includes(action)) void log(action === 'wrong_number' ? 'wrong_number' : action)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const script = scripts.find((item) => item.id === scriptId) || scripts.find((item) => scriptAvailable(item.requires_traffic, lead?.estimated_monthly_traffic))
  const rendered = useMemo(() => script && lead ? renderScript(script.body, {
    business_name: lead.business_name, owner_name: lead.owner_name, city: lead.city, state: lead.state_code, industry: lead.industry,
    review_count: lead.google_review_count, rating: lead.google_rating, estimated_visits: lead.estimated_monthly_traffic, website: lead.website_url,
  }) : null, [script, lead])

  if (!state?.session) {
    return (
      <div className="mx-auto grid max-w-xl gap-4">
        <h1 className="text-2xl font-semibold">Call Workspace</h1>
        <p className={soft}>Choose a campaign and start. Calls are placed by hand in GoHighLevel. Copying a number does not count as a call.</p>
        {error ? <p className="text-sm text-[#FF8F7E]">{error}</p> : null}
        <select className={field} value={campaignId} onChange={(event) => setCampaignId(event.target.value)}>
          <option value="">All eligible leads</option>
          {campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.name}</option>)}
        </select>
        <button className={strong} disabled={busy} onClick={() => void start()}>Start calling session</button>
      </div>
    )
  }

  if (!lead) {
    return (
      <div className="mx-auto grid max-w-xl gap-3">
        <h1 className="text-2xl font-semibold">Queue finished</h1>
        <p className={soft}>This session has no remaining prospects.</p>
        <Link href="/preview/prospecting" className={strong}>Back to overview</Link>
      </div>
    )
  }

  const open = openState(lead.business_hours, lead.timezone)
  const queue = (state.queue || []).filter((item: any) => !queueSearch || item.lead?.business_name?.toLowerCase().includes(queueSearch.toLowerCase()))

  return (
    <div className="mx-auto grid max-w-[1400px] gap-3">
      <div className={`${box} flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm`}>
        <p>{state.session.status} · {state.remaining} left · position {state.session.position + 1} of {state.total}</p>
        <div className="flex flex-wrap gap-2">
          {state.session.status === 'paused' ? <button className={quiet} onClick={() => void act('status', { status: 'active' })}>Resume</button> : <button className={quiet} onClick={() => void act('status', { status: 'paused' })}>Pause</button>}
          <button className={quiet} onClick={() => void act('status', { status: 'ended' })}>End session</button>
          <button className={quiet} onClick={() => void act('undo')}>Undo</button>
        </div>
      </div>
      {error ? <p className="text-sm text-[#FF8F7E]">{error}</p> : null}
      {toast ? <p className="text-sm text-[#6FDC9C]">{toast}</p> : null}

      <div className="grid gap-3 xl:grid-cols-[240px_minmax(0,1fr)_300px]">
        <aside className={`${box} max-h-[70vh] overflow-auto p-3`}>
          <input className={`${field} mb-2`} placeholder="Search queue" value={queueSearch} onChange={(event) => setQueueSearch(event.target.value)} />
          <div className="grid gap-1">
            {queue.map((item: any) => (
              <div key={item.id} className={`rounded-lg px-2 py-2 text-sm ${item.lead_id === lead.id ? 'bg-white/10' : ''}`}>
                <p>{item.lead?.business_name || 'Lead'}</p>
                <p className={soft}>{item.lead?.city} · {item.status}</p>
              </div>
            ))}
          </div>
        </aside>

        <section className="grid gap-3">
          <div className={`${box} p-4`}>
            <p className={soft}>{lead.industry || 'Industry unknown'} · {lead.city} {lead.state_code}</p>
            <h1 className="mt-1 text-3xl font-semibold">{lead.business_name}</h1>
            <p className="mt-2 text-sm">{localTime(lead.timezone)} · {open === 'unknown' ? 'Hours unknown' : open === 'open' ? 'Open now' : 'Closed now'}</p>
            <p className="mt-4 text-3xl font-semibold tracking-wide">{lead.phone_e164 || lead.phone_original || 'No phone'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={strong} onClick={() => void copyPhone()}>Copy phone</button>
              <button className={quiet} onClick={() => void copyPhone('digits')}>Copy digits</button>
              {lead.website_url ? <a className={quiet} href={lead.website_url} target="_blank" rel="noreferrer">Website</a> : null}
              <a className={quiet} href={lead.google_maps_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lead.business_name} ${lead.city || ''}`)}`} target="_blank" rel="noreferrer">Maps</a>
              {lead.ghl_contact_url ? <a className={quiet} href={lead.ghl_contact_url} target="_blank" rel="noreferrer">Open GHL</a> : null}
              <Link className={quiet} href={`/preview?prospect=${lead.id}&name=${encodeURIComponent(lead.business_name)}&city=${encodeURIComponent(lead.city || '')}&state=${lead.state_code || ''}&phone=${encodeURIComponent(lead.phone_original || '')}&placeId=${encodeURIComponent(lead.place_id || '')}`}>Create preview</Link>
              {lead.website_url ? <Link className={quiet} href={`/preview/ai-chat?url=${encodeURIComponent(lead.website_url)}&prospect=${lead.id}`}>Create AI demo</Link> : null}
            </div>
            <p className={`mt-3 ${soft}`}>{lead.owner_name || 'Owner unknown'} · {lead.google_rating || 'No rating'} · {lead.google_review_count ?? 'Unknown'} reviews · {lead.website_quality || 'Website not classified'}</p>
          </div>

          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {CALL_OUTCOMES.slice(0, 9).map((outcome) => (
              <button key={outcome.id} className={`${quiet} min-h-[52px]`} disabled={busy || state.session.status !== 'active'} onClick={() => outcome.id === 'answered' ? setAnswered(true) : void log(outcome.id)}>
                {outcome.label}{outcome.shortcut ? ` · ${outcome.shortcut}` : ''}
              </button>
            ))}
          </div>
          {answered ? (
            <div className={`${box} grid gap-2 p-3 sm:grid-cols-3`}>
              <button className={quiet} onClick={() => void log('answered', { decisionMaker: true })}>Spoke to owner</button>
              <button className={quiet} onClick={() => void log('answered', { decisionMaker: false })}>Spoke to employee</button>
              <button className={quiet} onClick={() => void log('gatekeeper')}>Gatekeeper</button>
              <button className={quiet} onClick={() => void log('callback_requested')}>Asked to call back</button>
              <button className={quiet} onClick={() => void log('not_interested')}>Not interested</button>
              <button className={quiet} onClick={() => void log('interested', { decisionMaker: true })}>Interested</button>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button className={quiet} onClick={() => setTimer(0)}>Start timer</button>
            <button className={quiet} onClick={() => void act('skip', { leadId: lead.id, mode: 'skip' })}>Skip</button>
            <button className={quiet} onClick={() => void act('skip', { leadId: lead.id, mode: 'skip_today' })}>Skip for today</button>
            <button className={quiet} onClick={() => void act('move', { direction: 'previous' })}>Previous</button>
            <button className={quiet} onClick={() => void act('move', { direction: 'next' })}>Next</button>
            <button className={quiet} onClick={() => void log('do_not_contact')}>Do not contact</button>
          </div>
        </section>

        <aside className="grid gap-3">
          <div className={`${box} p-3`}>
            <label className="grid gap-1 text-sm">Notes
              <textarea id="call-notes" className={`${field} min-h-[90px]`} value={notes} onChange={(event) => setNotes(event.target.value)} onBlur={() => api(`/api/prospecting/leads/${lead.id}`, { method: 'PATCH', body: JSON.stringify({ sales_notes: notes }) }).catch(() => undefined)} />
            </label>
            <label className="mt-2 grid gap-1 text-sm">Product
              <select className={field} value={productId || lead.primary_product_id || ''} onChange={(event) => setProductId(event.target.value)}>
                <option value="">No product yet</option>
                {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
              </select>
            </label>
            <label className="mt-2 grid gap-1 text-sm">Website quality
              <select className={field} value={lead.website_quality || ''} onChange={(event) => api(`/api/prospecting/leads/${lead.id}`, { method: 'PATCH', body: JSON.stringify({ website_quality: event.target.value || null }) }).then(load)}>
                <option value="">Unknown</option>
                {['excellent', 'good', 'average', 'outdated', 'very_poor'].map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="mt-2 grid gap-1 text-sm">Follow-up
              <input id="follow-up" className={field} type="datetime-local" onChange={(event) => {
                if (!event.target.value) return
                void api('/api/prospecting/followups', { method: 'POST', body: JSON.stringify({ leadId: lead.id, dueAt: new Date(event.target.value).toISOString(), campaignId: state.session.campaign_id, timezone: settings?.operator_timezone }) })
              }} />
            </label>
          </div>
          <div className={`${box} p-3`}>
            <label className="grid gap-1 text-sm">Opener
              <select className={field} value={scriptId} onChange={(event) => setScriptId(event.target.value)}>
                <option value="">Choose opener</option>
                {scripts.filter((item) => scriptAvailable(item.requires_traffic, lead.estimated_monthly_traffic)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            {rendered ? <p className="mt-2 text-sm leading-6">{rendered.text}{rendered.missing.length ? <span className="mt-1 block text-[#F5C26B]">Missing: {rendered.missing.join(', ')}</span> : null}</p> : null}
            {lead.estimated_monthly_traffic ? <p className={`mt-2 ${soft}`}>Traffic estimate {lead.estimated_monthly_traffic} · {lead.traffic_source || 'source unknown'} · {lead.traffic_estimated_at || 'date unknown'}</p> : null}
          </div>
          <details className={`${box} p-3 text-sm`}>
            <summary>Keyboard shortcuts</summary>
            <div className="mt-2 grid gap-1">{SHORTCUT_GUIDE.map(([key, label]) => <p key={key}>{key} · {label}</p>)}</div>
          </details>
          <p className={soft}>Digits only: {digitsOnly(lead.phone_e164)}</p>
        </aside>
      </div>
    </div>
  )
}
