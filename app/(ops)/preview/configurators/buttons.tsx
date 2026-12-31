'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition, type ReactNode } from 'react'
import { quiet, strong } from '../ai-chat/ui'

export function Copy({ label, text }: { label: string; text: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'by-hand'>('idle')
  if (state === 'by-hand') return <textarea readOnly autoFocus aria-label={label} onFocus={(event) => event.currentTarget.select()} className="w-full rounded-lg bg-black p-2 text-sm text-white" value={text} />
  return <button type="button" className={quiet} onClick={() => void navigator.clipboard.writeText(text).then(() => { setState('done'); window.setTimeout(() => setState('idle'), 2000) }, () => setState('by-hand'))}><span aria-live="polite">{state === 'done' ? 'Copied' : label}</span></button>
}

type Result = { ok: true; problems?: string[] } | { ok: false; error: string }

/** Runs one action. With `ask` it first says what is about to happen and waits for a second tap. */
export function Do({ children, run, ask, yes = 'Yes', main = false, then }: { children: ReactNode; run: () => Promise<Result>; ask?: string; yes?: string; main?: boolean; then?: string }) {
  const router = useRouter()
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  const go = () => start(async () => {
    setError('')
    const answer = await run().catch((): Result => ({ ok: false, error: 'That did not work. Please try again.' }))
    setAsking(false)
    if (!answer.ok) return setError(answer.error)
    if (answer.problems?.length) return setError(answer.problems.join(' '))
    if (then) router.push(then)
    router.refresh()
  })
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {asking ? <><span className="text-sm">{ask}</span><button type="button" className={quiet} disabled={pending} onClick={go}>{pending ? 'One moment' : yes}</button><button type="button" className={quiet} disabled={pending} onClick={() => setAsking(false)}>Cancel</button></>
        : <button type="button" className={main ? strong : quiet} disabled={pending} onClick={() => (ask ? setAsking(true) : go())}>{pending ? 'One moment' : children}</button>}
      {error ? <span role="alert" className="text-sm text-[#FF8F7E]">{error}</span> : null}
    </span>
  )
}