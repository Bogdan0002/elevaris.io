'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { slugFrom, TEMPLATES } from '@/lib/fence/server/templates'
import { field, quiet, Section, soft, strong } from '../ai-chat/ui'
import { createConfigurator, duplicateConfigurator } from './actions'

export function Create() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', slug: '', area: '', template: 'full', pages: 'landing', mainSite: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!open) return <div><button type="button" className={strong} onClick={() => setOpen(true)}>New configurator</button></div>
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    const answer = await createConfigurator({ ...form, slug: form.slug || form.name }).catch(() => ({ ok: false as const, error: 'Not saved. Please try again.' }))
    if (answer.ok) router.push(`/preview/configurators/${answer.slug}`)
    else { setError(answer.error); setBusy(false) }
  }
  return (
    <Section title="New configurator" hint="It starts as a draft and a demo. Nobody else can see it until you publish it.">
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void submit(event)}>
        <label className="grid gap-1.5 text-sm">Company<input required autoFocus className={field} value={form.name} maxLength={120} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label className="grid gap-1.5 text-sm">Area<input required className={field} value={form.area} maxLength={120} placeholder="Pasco County, FL" onChange={(event) => setForm({ ...form, area: event.target.value })} /></label>
        <label className="grid content-start gap-1.5 text-sm">What they get<select className={`${field} min-h-[40px]`} value={form.pages} onChange={(event) => setForm({ ...form, pages: event.target.value })}><option value="landing">Fence designer next to their own website</option><option value="website">A full website with the designer</option><option value="both">Both</option></select></label>
        <label className="grid content-start gap-1.5 text-sm">Their own website<input className={field} value={form.mainSite} maxLength={300} inputMode="url" placeholder="https://www.example.com" onChange={(event) => setForm({ ...form, mainSite: event.target.value })} /><span className={soft}>Optional. The designer page links back to it.</span></label>
        <label className="grid content-start gap-1.5 text-sm">Web address<input className={field} value={form.slug} maxLength={60} placeholder={slugFrom(form.name) || 'company-name'} onChange={(event) => setForm({ ...form, slug: event.target.value })} /><span className={soft}>{form.pages === 'website' ? '/f/' : '/design/'}{slugFrom(form.slug || form.name) || 'company-name'}. It can’t be changed later.</span></label>
        <label className="grid content-start gap-1.5 text-sm">Start with<select className={`${field} min-h-[40px]`} value={form.template} onChange={(event) => setForm({ ...form, template: event.target.value })}>{Object.entries(TEMPLATES).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}</select></label>
        {error ? <p role="alert" className="text-sm text-[#FF8F7E] sm:col-span-2">{error}</p> : null}
        <div className="flex gap-2 sm:col-span-2"><button type="submit" className={strong} disabled={busy}>{busy ? 'One moment' : 'Create draft'}</button><button type="button" className={quiet} onClick={() => setOpen(false)}>Cancel</button></div>
      </form>
    </Section>
  )
}

export function Duplicate({ slug, name }: { slug: string; name: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [next, setNext] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!open) return <button type="button" className={quiet} onClick={() => setOpen(true)}>Duplicate</button>
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    const answer = await duplicateConfigurator(slug, { name: next, slug: next }).catch(() => ({ ok: false as const, error: 'Not copied. Please try again.' }))
    if (answer.ok) router.push(`/preview/configurators/${answer.slug}`)
    else { setError(answer.error); setBusy(false) }
  }
  return (
    <form className="grid w-full gap-2 rounded-lg border border-white/10 p-3" onSubmit={(event) => void submit(event)}>
      <label className="grid gap-1.5 text-sm">Name of the new company<input required autoFocus className={field} value={next} maxLength={120} onChange={(event) => setNext(event.target.value)} /></label>
      <p className={soft}>Copies the look, products and texts of {name}. Requests, links, recipients, keys, prices, contact details, reviews and the license stay behind.</p>
      {error ? <p role="alert" className="text-sm text-[#FF8F7E]">{error}</p> : null}
      <div className="flex gap-2"><button type="submit" className={quiet} disabled={busy}>{busy ? 'One moment' : 'Copy to a new draft'}</button><button type="button" className={quiet} onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  )
}