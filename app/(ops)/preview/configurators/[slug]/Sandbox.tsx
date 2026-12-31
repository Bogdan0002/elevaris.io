'use client'

import { useState } from 'react'
import { quiet, soft } from '../../ai-chat/ui'
import { tryDelivery } from '../actions'
import { CHANNELS } from '../names'

type Answer = Extract<Awaited<ReturnType<typeof tryDelivery>>, { ok: true }>

export function Sandbox({ slug, dirty, nothing }: { slug: string; dirty: boolean; nothing: boolean }) {
  const [results, setResults] = useState<Answer | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const go = async () => {
    setBusy(true); setError('')
    const answer = await tryDelivery(slug).catch(() => ({ ok: false as const, error: 'The test did not run. Please try again.' }))
    if (answer.ok) setResults(answer); else setError(answer.error)
    setBusy(false)
  }
  return (
    <div className="mt-5 border-t border-white/10 pt-4">
      <p className={`mb-3 ${soft}`}>The test builds the real messages from a made-up request and gives them to a stand-in that fails once. Nothing leaves this server, so it does not prove that a real key works.</p>
      <button type="button" className={quiet} disabled={busy || dirty || nothing} onClick={() => void go()}>{busy ? 'One moment' : 'Preview the email and run a test'}</button>
      {dirty ? <span className={`ml-3 ${soft}`}>Save the draft first.</span> : nothing ? <span className={`ml-3 ${soft}`}>Choose an email address or a CRM first.</span> : null}
      {error ? <p role="alert" className="mt-3 text-sm text-[#FF8F7E]">{error}</p> : null}
      {results?.mail ? <figure className="mt-4 grid gap-2 text-sm"><figcaption><span className="block font-semibold">{results.mail.subject}</span><span className="text-[#B4B1BB]">A made-up request in the real template. Links don’t work in here.</span></figcaption>
        <iframe title="The email to the company" sandbox="" srcDoc={results.mail.html.replace('<head>', '<head><style>a{pointer-events:none}</style>')} className="h-[640px] w-full max-w-[430px] rounded-lg bg-white" />
        <details><summary className="cursor-pointer text-[#B4B1BB]">Plain text version</summary><pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black p-3 text-xs">{results.mail.text}</pre></details></figure> : null}
      <div aria-live="polite">{results?.results.map((result) => (
        <div key={result.channel} className="mt-4 text-sm"><h3 className="font-semibold">{CHANNELS[result.channel]}</h3>
          <ol className="mt-2 grid gap-2">{result.steps.map((step, i) => <li key={i} className="min-w-0"><span className="break-words">{i + 1}. {step.text}</span>{step.body ? <details className="mt-1"><summary className="cursor-pointer text-[#B4B1BB]">Show the message</summary><pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black p-3 text-xs">{step.body}</pre></details> : null}</li>)}</ol>
        </div>
      ))}</div>
    </div>
  )
}
