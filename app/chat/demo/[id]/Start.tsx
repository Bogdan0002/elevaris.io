'use client'

import { ArrowLeft, Check, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type MutableRefObject } from 'react'
import type { Installer } from '@/lib/ai-chat/track-list'
import { getVisitorId } from '@/lib/previews/track'
import { START, type Track } from './Sell'
import { automated, silent } from './use-chat'
import css from './chat.module.css'

interface Props { open: boolean; demo: string; domain: string; owner: { name: string; ending: string }; visit: MutableRefObject<string>; track: Track; onClose: () => void; onDone: () => void }

const CHOICES: Array<[Installer, string, string]> = [
  ['us', 'You do it for me', 'You give us access, we take care of the rest'],
  ['helper', 'My website person', 'We send them one line to paste'],
  ['self', 'I do it myself', 'We text you the line and the steps'],
  ['unsure', 'Not sure yet', 'We’ll look at your website and tell you'],
]
const NEXT: Record<Installer, string> = {
  us: 'We text you how to give us access. Please never send a password through this page.',
  helper: 'We text you, then send your website person the line to paste.',
  self: 'We text you the line of code and where it goes.',
  unsure: 'We look at how your website is made and text you the easiest way.',
}

/** The yes, in two short steps. Opens over the page, so nobody loses their place. */
export function Start({ open, demo, domain, owner, visit, track, onClose, onDone }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [installer, setInstaller] = useState<Installer>()
  const [state, setState] = useState<'open' | 'sending' | 'sent' | 'failed' | 'phone' | 'email'>('open')
  const title = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const box = dialog.current
    if (!box) return
    if (open && !box.open) box.showModal()
    if (!open && box.open) box.close()
    document.documentElement.style.overflow = open ? 'hidden' : ''
    return () => { document.documentElement.style.overflow = '' }
  }, [open])
  useEffect(() => { if (open) title.current?.focus({ preventScroll: true }) }, [open, installer, state === 'sent']) // eslint-disable-line react-hooks/exhaustive-deps

  const closed = () => { if (open && state !== 'sent') track('chat_start_closed', { step: installer ? 'contact' : 'installer' }); onClose() }
  const choose = (next: Installer) => { track('chat_installer_chosen', { installer: next }); setInstaller(next) }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget), read = (name: string) => String(form.get(name) || '').trim()
    const phone = read('phone'), email = read('email')
    if (phone.replace(/\D/g, '').length < 10) { setState('phone'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setState('email'); return }
    setState('sending')
    try {
      const response = await fetch('/api/ai-chat/activate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demo, installer, name: read('name'), phone, email, helper: read('helper') || undefined, website: read('website') || undefined, visit: visit.current, visitor: silent() ? undefined : getVisitorId(), automated: automated() }),
      })
      if (!response.ok) throw new Error('not saved')
      setState('sent')
      onDone()
    } catch { setState('failed') }
  }

  return (
    <dialog ref={dialog} className={css.dialog} aria-labelledby="start-title" onClose={closed} onClick={(event) => { if (event.target === dialog.current) dialog.current?.close() }}>
      <div className={css.sheet}>
        <div className={css.tools}>
          {installer && state !== 'sent' ? <button type="button" onClick={() => { setInstaller(undefined); setState('open') }}><ArrowLeft size={18} />Back</button> : <span />}
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X size={20} /></button>
        </div>

        {state === 'sent' && installer ? (
          <div role="status">
            <span className={css.done}><Check size={30} strokeWidth={3} /></span>
            <h2 id="start-title" ref={title} tabIndex={-1}>You’re in.</h2>
            <ol className={css.next}>
              <li>{NEXT[installer]}</li>
              <li>We set up the assistant and show it to you before customers see it.</li>
              <li>Your 30 days start when it’s live on {domain}, not before.</li>
            </ol>
            <button type="button" className={css.primary} onClick={() => dialog.current?.close()}>Done</button>
          </div>
        ) : !installer ? (
          <>
            <h2 id="start-title" ref={title} tabIndex={-1}>Who puts it on your website?</h2>
            <p>It’s one line of code. Pick what’s easiest for you.</p>
            <div className={css.choices}>{CHOICES.map(([key, name, more]) => <button key={key} type="button" onClick={() => choose(key)}><span><b>{name}</b><small>{more}</small></span><ChevronRight size={20} /></button>)}</div>
          </>
        ) : (
          <form onSubmit={submit}>
            <h2 id="start-title" ref={title} tabIndex={-1}>Where should we reach you?</h2>
            <p>No card, nothing to pay. We use this only to set up your 30 days.</p>
            <label>Your name<input name="name" autoComplete="name" required minLength={2} maxLength={80} defaultValue={owner.name} /></label>
            <label>Email<input name="email" type="email" autoComplete="email" required maxLength={120} aria-invalid={state === 'email' || undefined} onChange={() => state === 'email' && setState('open')} />{state === 'email' ? <small role="alert" data-bad>Please enter a full email address.</small> : null}</label>
            <label>Mobile number<input name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={40} aria-invalid={state === 'phone' || undefined} onChange={() => state === 'phone' && setState('open')} />{state === 'phone' ? <small role="alert" data-bad>Please enter the full number with area code.</small> : owner.ending ? <small>The number we already have ends in {owner.ending}.</small> : null}</label>
            {installer === 'helper' ? <label>Your website person <i>(optional)</i><input name="helper" maxLength={200} placeholder="Name and phone or email" /></label> : null}
            <input className={css.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            {state === 'failed' ? <p role="alert" data-bad>That didn’t go through. Please try again, or call (855) 532-7511.</p> : null}
            <button type="submit" className={css.primary} disabled={state === 'sending'}>{state === 'sending' ? 'One moment…' : START}</button>
            <p className={css.consent}>By tapping, you agree that Elevaris texts and calls you about this setup. Message and data rates may apply. Reply STOP to end.</p>
          </form>
        )}
      </div>
    </dialog>
  )
}
