'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { field, quiet, soft } from '../../../ai-chat/ui'
import { addAddress, checkAddress, confirmRecipient, forgetAddress, forgetConfirmed, saveTarget, sendRecipientCode, switchAddress } from '../../actions'
import { Copy, Do } from '../../buttons'

const attribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** A link that someone can paste into any website. No script, so nothing on their page can break. */
export function Snippets({ links }: { links: { name: string; url: string; text: string }[] }) {
  const [fresh, setFresh] = useState(false)
  const [tag, setTag] = useState('')
  const tagged = (url: string) => { const word = tag.trim().toLowerCase().replace(/[^a-z0-9_.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60); if (!word) return url; const [path, query] = url.split('?'); return `${path}?${query ? `${query}&` : ''}utm_source=${word}` }
  const code = ({ url, text }: { url: string; text: string }) => fresh
    // A new tab without a word about it confuses people who can't see it open.
    ? `<a href="${attribute(tagged(url))}" target="_blank" rel="noopener" aria-label="${text} (opens in a new tab)">${text}</a>`
    : `<a href="${attribute(tagged(url))}">${text}</a>`
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="grid gap-1.5 text-sm">Where will you put it? Optional<input className={field} value={tag} maxLength={60} placeholder="google, website, yard-sign" onChange={(event) => setTag(event.target.value)} /></label>
        <label className="flex min-h-[40px] items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-[#FF6A55]" checked={fresh} onChange={(event) => setFresh(event.target.checked)} />Open in a new tab</label>
      </div>
      <ul className="grid gap-3 text-sm">{links.map((link) => (
        <li key={link.url} className="grid gap-2 border-b border-white/5 pb-3 last:border-0">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0"><span className="block">{link.name}</span><a className="break-all text-[#B4B1BB] underline underline-offset-4 hover:text-white" href={link.url} target="_blank" rel="noreferrer">{tagged(link.url)}</a></span><span className="flex gap-2"><Copy label="Copy link" text={tagged(link.url)} /><Copy label="Copy button code" text={code(link)} /></span></div>
          <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-black p-3 text-xs">{code(link)}</pre>
        </li>
      ))}</ul>
    </div>
  )
}

interface Person { email: string; verified: string | null; sent: boolean }
export function Recipients({ slug, people, local }: { slug: string; people: Person[]; local: boolean }) {
  if (!people.length) return <p className={soft}>There is no address in the settings yet. Add one under “Delivery” and save the draft.</p>
  return (
    <>
      {local ? <p className={`mb-3 ${soft}`}>No email service runs here, so the code shows up on this page. On the real server it only goes out by email.</p> : null}
      <ul className="grid gap-4">{people.map((person) => <OnePerson key={person.email} {...{ slug, person }} />)}</ul>
    </>
  )
}
function OnePerson({ slug, person }: { slug: string; person: Person }) {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [preview, setPreview] = useState<{ subject: string; text: string } | null>(null)
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async (work: () => Promise<{ ok: boolean; error?: string } & Record<string, unknown>>, done: string) => {
    setBusy(true); setMessage(null)
    const answer = await work().catch(() => ({ ok: false, error: 'That did not work. Please try again.' } as { ok: boolean; error?: string } & Record<string, unknown>))
    setBusy(false)
    if (!answer.ok) return setMessage({ text: answer.error ?? 'That did not work.', bad: true })
    setPreview((answer.preview as typeof preview) ?? null); setMessage({ text: done }); router.refresh()
  }
  return (
    <li className="grid gap-3 border-b border-white/5 pb-4 text-sm last:border-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0 break-all">{person.email}</span>{person.verified ? <span className="text-[#6FDC9C]">Confirmed {person.verified}</span> : <span className="text-[#F5C26B]">Not confirmed</span>}</div>
      {person.verified ? <Do run={forgetConfirmed.bind(null, slug, person.email)} ask="Nothing is sent there until a new code is confirmed." yes="Take it back">Take the confirmation back</Do> : (
        <div className="flex flex-wrap items-end gap-2">
          <button type="button" className={quiet} disabled={busy} onClick={() => void run(() => sendRecipientCode(slug, person.email), 'The code is on its way. Ask them to read it to you.')}>{person.sent ? 'Send a new code' : 'Send a code'}</button>
          {person.sent || preview ? <form className="flex items-end gap-2" onSubmit={(event: FormEvent) => { event.preventDefault(); void run(() => confirmRecipient(slug, person.email, code), 'Confirmed') }}>
            <input aria-label={`Code for ${person.email}`} inputMode="numeric" autoComplete="off" maxLength={8} placeholder="Code" className={`${field} w-28`} value={code} onChange={(event) => setCode(event.target.value)} /><button type="submit" className={quiet} disabled={busy || code.replace(/\D/g, '').length !== 6}>Confirm</button>
          </form> : null}
        </div>
      )}
      <p role="status" className={message?.bad ? 'text-[#FF8F7E]' : 'text-[#B4B1BB]'}>{preview ? '' : message?.text}</p>
      {preview ? <pre className="whitespace-pre-wrap break-words rounded-lg bg-black p-3 text-xs">{`Not sent. This would arrive:\n\nSubject: ${preview.subject}\n\n${preview.text}`}</pre> : null}
    </li>
  )
}

type Status = 'pending' | 'verified' | 'tls-ready' | 'active' | 'failed' | 'disabled'
const STATES: Record<Status, [string, string]> = {
  pending: ['Waiting for the DNS records', 'text-[#F5C26B]'], verified: ['DNS is right, https is not ready', 'text-[#F5C26B]'], 'tls-ready': ['Ready to switch on', 'text-[#6FDC9C]'],
  active: ['Active', 'text-[#6FDC9C]'], failed: ['Not working', 'text-[#FF8F7E]'], disabled: ['Switched off', 'text-[#B4B1BB]'],
}
interface Entry { id: string; host: string; status: Status; target: string | null; txtName: string; txtValue: string; problem: string | null; checked: string | null }

export function Address({ slug, domains }: { slug: string; domains: Entry[] }) {
  const router = useRouter()
  const [host, setHost] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const add = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    const answer = await addAddress(slug, host).catch(() => ({ ok: false as const, error: 'Not saved. Please try again.' }))
    setBusy(false)
    if (!answer.ok) return setError(answer.error)
    setHost(''); router.refresh()
  }
  return (
    <div className="grid gap-5">
      {domains.map((entry) => <OneAddress key={entry.id} {...{ slug, entry }} />)}
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => void add(event)}>
        <label className="grid min-w-0 flex-1 gap-1.5 text-sm">New address<input required className={field} value={host} maxLength={253} placeholder="design.example.com" onChange={(event) => setHost(event.target.value)} /></label>
        <button type="submit" className={quiet} disabled={busy || !host.trim()}>Add</button>
      </form>
      {error ? <p role="alert" className="text-sm text-[#FF8F7E]">{error}</p> : null}
    </div>
  )
}
function OneAddress({ slug, entry }: { slug: string; entry: Entry }) {
  const router = useRouter()
  const [target, setTarget] = useState(entry.target ?? '')
  const [error, setError] = useState('')
  const save = async () => { setError(''); const answer = await saveTarget(slug, entry.id, target).catch(() => ({ ok: false as const, error: 'Not saved. Please try again.' })); if (answer.ok) router.refresh(); else setError(answer.error) }
  const record = (name: string, value: string) => <span className="flex min-w-0 flex-wrap items-center gap-2"><code className="break-all rounded bg-black px-2 py-1 text-xs">{value}</code><Copy label={`Copy ${name}`} text={value} /></span>
  return (
    <div className="grid gap-4 rounded-lg border border-white/10 p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="min-w-0 break-all font-semibold">{entry.host}</h3><span className={STATES[entry.status][1]}>{STATES[entry.status][0]}</span></div>
      {entry.problem ? <p className="text-[#F5C26B]">{entry.problem}</p> : null}
      {entry.status !== 'disabled' && entry.status !== 'active' ? (
        <ol className="grid list-decimal gap-4 pl-5">
          <li>Add <strong>{entry.host}</strong> to the hosting project by hand. This page can’t do that. Then copy the CNAME value it shows. Every project has its own.
            <span className="mt-2 flex flex-wrap items-center gap-2"><input aria-label="CNAME value from the hosting panel" className={`${field} min-w-0 flex-1`} value={target} maxLength={253} placeholder="Paste it here" onChange={(event) => setTarget(event.target.value)} /><button type="button" className={quiet} disabled={!target.trim() || target.trim() === entry.target} onClick={() => void save()}>Save</button></span>{error ? <span role="alert" className="mt-1 block text-[#FF8F7E]">{error}</span> : null}</li>
          <li>Ask whoever manages their domain for these two new records. Nothing else changes.
            <span className="mt-2 grid gap-2"><span>TXT, name:</span>{record('name', entry.txtName)}<span>value:</span>{record('value', entry.txtValue)}<span className="mt-1">CNAME, name:</span>{record('name', entry.host)}<span>value:</span>{entry.target ? record('value', entry.target) : <span className="text-[#B4B1BB]">Save the value from step 1 first.</span>}</span></li>
          <li>Check it here. Only what was really seen gets a new state.</li>
        </ol>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {entry.status === 'disabled' ? <Do run={switchAddress.bind(null, slug, entry.id, 'reopen')}>Start again</Do> : <Do run={checkAddress.bind(null, slug, entry.id)}>Check now</Do>}
        {entry.status === 'tls-ready' ? <Do main run={switchAddress.bind(null, slug, entry.id, 'activate')} ask={`Homeowners can then open ${entry.host}.`} yes="Switch on">Switch on</Do> : null}
        {['active', 'tls-ready', 'verified'].includes(entry.status) ? <Do run={switchAddress.bind(null, slug, entry.id, 'disable')} ask="This address stops working. The hosted link goes on." yes="Switch off">Switch off</Do> : null}
        <Do run={forgetAddress.bind(null, slug, entry.id)} ask="Remove it here? The DNS records and the hosting project have to be cleaned up by hand." yes="Remove">Remove</Do>
        {entry.checked ? <span className="text-[#B4B1BB]">Checked {entry.checked}</span> : null}
      </div>
    </div>
  )
}
