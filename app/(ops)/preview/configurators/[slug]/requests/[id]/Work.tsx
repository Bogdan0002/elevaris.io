'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { quiet, Section, soft } from '../../../../ai-chat/ui'
import { makeLink, saveLead, switchOffLink } from '../../../actions'
import { Copy, Do } from '../../../buttons'
import { Pick, Text } from '../../fields'

const STAGES = [['new', 'New'], ['reviewed', 'Reviewed'], ['contacted', 'Contacted'], ['site_visit', 'Site visit'], ['quoted', 'Quoted'], ['won', 'Won'], ['lost', 'Lost']] as const

export function Work({ slug, id, initial }: { slug: string; id: string; initial: { stage: string; owner: string; notes: string } }) {
  const router = useRouter()
  const [saved, setSaved] = useState(initial)
  const [form, setForm] = useState(initial)
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const dirty = JSON.stringify(form) !== JSON.stringify(saved)
  const change = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setMessage(null) }
  const save = async () => {
    setBusy(true)
    const answer = await saveLead(slug, id, form).catch(() => ({ ok: false as const, error: 'Not saved. Your text is still here.' }))
    setBusy(false)
    if (!answer.ok) return setMessage({ text: answer.error, bad: true })
    setSaved(form); setMessage({ text: 'Saved' }); router.refresh()
  }
  return (
    <Section title="Work on it" hint="Only seen here. What the homeowner sent never changes.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Pick name="Stage" value={form.stage} options={STAGES} onChange={(stage) => change({ stage })} />
        <Text name="Owner" value={form.owner} max={80} onChange={(owner) => change({ owner })} />
        <div className="sm:col-span-2"><Text long name="Notes" value={form.notes} max={8000} onChange={(notes) => change({ notes })} /></div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3"><button type="button" className={quiet} disabled={busy || !dirty} onClick={() => void save()}>{busy ? 'Saving' : 'Save'}</button><span role="status" className={`text-sm ${message?.bad ? 'text-[#FF8F7E]' : 'text-[#B4B1BB]'}`}>{message?.text ?? (dirty ? 'Not saved yet' : '')}</span></div>
    </Section>
  )
}

export function Links({ slug, id, site, links }: { slug: string; id: string; site: string; links: { id: string; audience: 'staff' | 'customer'; until: string; state: 'on' | 'off' | 'over' }[] }) {
  const router = useRouter()
  const [form, setForm] = useState({ audience: 'staff', days: '30' })
  const [made, setMade] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const create = async () => {
    setBusy(true); setError(''); setMade('')
    const answer = await makeLink(slug, id, { audience: form.audience, days: Number(form.days) }).catch(() => ({ ok: false as const, error: 'No link was made. Please try again.' }))
    setBusy(false)
    if (!answer.ok) return setError(answer.error)
    setMade(answer.path); router.refresh()
  }
  return (
    <Section title="Private links" hint="Anyone with the link can open this one project without a login, but can’t change it. Staff also see the contact details and a price range.">
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Pick name="For" value={form.audience} options={[['staff', 'Staff of the company'], ['customer', 'The homeowner']]} onChange={(audience) => setForm({ ...form, audience })} />
        <Pick name="Works for" value={form.days} options={[['7', '7 days'], ['30', '30 days'], ['90', '90 days']]} onChange={(days) => setForm({ ...form, days })} />
        <button type="button" className={quiet} disabled={busy} onClick={() => void create()}>{busy ? 'One moment' : 'Make a link'}</button>
      </div>
      {error ? <p role="alert" className="mt-3 text-sm text-[#FF8F7E]">{error}</p> : null}
      {made ? <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-white/10 p-3 text-sm" role="status"><span className="w-full">Copy it now. We only keep a fingerprint, so it can’t be shown again.</span><Copy label="Copy link" text={site + made} /><a className={quiet} href={made} target="_blank" rel="noreferrer">Open</a></div> : null}
      {links.length ? <ul className="mt-4 grid gap-2 text-sm">{links.map((link) => <li key={link.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2 last:border-0"><span>{link.audience === 'staff' ? 'Staff' : 'Homeowner'}, {link.state === 'on' ? `until ${link.until}` : link.state === 'off' ? 'switched off' : `ended ${link.until}`}</span>{link.state === 'on' ? <Do run={switchOffLink.bind(null, slug, link.id)}>Switch off</Do> : null}</li>)}</ul> : <p className={`mt-4 ${soft}`}>No links yet.</p>}
    </Section>
  )
}
