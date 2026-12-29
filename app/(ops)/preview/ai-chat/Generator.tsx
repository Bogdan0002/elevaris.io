'use client'

import { Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { checkInstallation, finishRequest, readWebsite } from './actions'
import { field, quiet, Section, soft, strong } from './ui'

export function Generator({ industries }: { industries: Array<{ key: string; label: string }> }) {
  const router = useRouter()
  const [url, setUrl] = useState('')
  const [industry, setIndustry] = useState(industries[0].key)
  const [text, setText] = useState('')
  const [paste, setPaste] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [exists, setExists] = useState('')
  useEffect(() => {
    const preset = new URLSearchParams(window.location.search).get('url')
    if (preset) setUrl(preset)
  }, [])

  const start = async (again = false) => {
    setBusy(true); setError(''); setExists('')
    const answer = await readWebsite({ url, industry, text: paste ? text : undefined, again }).catch(() => ({ ok: false as const, error: 'That took too long. Please try again.' }))
    if (!answer.ok) { setError(answer.error); if (/paste its text/i.test(answer.error)) setPaste(true); setBusy(false); return }
    if (answer.exists) { setExists(answer.exists); setBusy(false); return }
    if (answer.id) router.push(`/preview/ai-chat/${answer.id}`)
  }

  return (
    <Section title="New demo">
      <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void start() }}>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_260px_auto]">
          <label className="grid gap-1.5 text-sm">Website<input className={`${field} min-h-[44px]`} value={url} onChange={(event) => { setUrl(event.target.value); setExists('') }} placeholder="tampadetailing.com" inputMode="url" autoComplete="off" required /></label>
          <label className="grid gap-1.5 text-sm">Kind of business<select className={`${field} min-h-[44px]`} value={industry} onChange={(event) => setIndustry(event.target.value)}>{industries.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
          <button type="submit" className={`${strong} self-end`} disabled={busy || !url.trim()}>{busy ? <><Loader2 size={16} className="animate-spin" />Reading the website</> : 'Read website'}</button>
        </div>
        {paste ? <label className="grid gap-1.5 text-sm">Text from the website<textarea className={`${field} min-h-[160px]`} value={text} onChange={(event) => setText(event.target.value)} placeholder="Copy the services, prices, questions, hours and contact details and paste them here" /></label>
          : <button type="button" className={`justify-self-start underline underline-offset-4 hover:text-white ${soft}`} onClick={() => setPaste(true)}>The website can’t be read? Paste its text</button>}
        {error ? <p role="alert" className="text-sm text-[#FF8F7E]">{error}</p> : null}
        {exists ? <div className="flex flex-wrap items-center gap-3 text-sm"><span>There is already a demo for this website.</span><button type="button" className={quiet} onClick={() => router.push(`/preview/ai-chat/${exists}`)}>Open it</button><button type="button" className={quiet} onClick={() => void start(true)}>Read the website again</button></div> : null}
      </form>
    </Section>
  )
}

export function RequestDone({ id }: { id: string }) {
  const [pending, run] = useTransition()
  const [error, setError] = useState('')
  return <div className="flex items-center gap-3">{error ? <span className="text-sm text-[#FF8F7E]">{error}</span> : null}<button type="button" className={quiet} disabled={pending} onClick={() => run(async () => { const answer = await finishRequest(id); if (!answer.ok) setError(answer.error) })}>Done</button></div>
}

export function InstallButton({ id }: { id: string }) {
  const router = useRouter()
  const [pending, run] = useTransition()
  const [note, setNote] = useState('')
  return <div className="flex items-center gap-3"><span className={soft}>{note}</span><button type="button" className={quiet} disabled={pending} onClick={() => run(async () => { const answer = await checkInstallation(id); if (answer.ok && answer.installed) router.refresh(); else setNote(answer.ok ? 'Not found on the website yet' : answer.error) })}>Check the website</button></div>
}
