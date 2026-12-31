'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { box, field, soft, strong } from '../ai-chat/ui'
import { logIn } from './actions'

export function LoginForm({ next }: { next: string }) {
  const [link, setLink] = useState<string>()
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const read = () => {
      const found = /^#setup=([\w-]{20,60})$/.exec(window.location.hash)?.[1]
      if (found) setLink(found)
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const result = await logIn(password, link).catch(() => ({ ok: false as const, error: 'No connection. Please try again.' }))
    if (result.ok) return window.location.replace(next)
    setError(result.error)
    setBusy(false)
  }

  return (
    <form method="post" onSubmit={submit} className={`${box} grid w-full max-w-sm gap-5 p-7`}>
      <div>
        <h1 className="text-2xl font-semibold">{link ? 'Choose your password' : 'Log in'}</h1>
        <p className={`mt-1 ${soft}`}>{link ? 'At least 12 characters. Let your browser save it.' : 'Elevaris tools'}</p>
      </div>
      {/* So password managers know which account the password belongs to. */}
      <input type="text" name="username" autoComplete="username" value="elevaris" readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />
      <div className="grid gap-1.5 text-sm">
        <label htmlFor="password">Password</label>
        <div className="relative">
          <input
            id="password" name="password" type={shown ? 'text' : 'password'} autoComplete={link ? 'new-password' : 'current-password'} autoFocus required minLength={link ? 12 : undefined} maxLength={72}
            value={password} onChange={(event) => setPassword(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? 'login-error' : undefined} className={`${field} min-h-[48px] pr-16 text-base`}
          />
          <button type="button" onClick={() => setShown(!shown)} className="absolute inset-y-0 right-0 px-4 text-sm text-[#B4B1BB] hover:text-white">{shown ? 'Hide' : 'Show'}</button>
        </div>
        {error ? <p id="login-error" role="alert" className="text-[#FF8F7E]">{error}</p> : null}
      </div>
      <button type="submit" disabled={busy} className={strong}>{busy ? 'One moment…' : link ? 'Save and log in' : 'Log in'}</button>
    </form>
  )
}
