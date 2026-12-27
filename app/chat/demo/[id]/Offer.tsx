'use client'

import { Check } from 'lucide-react'
import { forwardRef, useEffect, useRef, useState } from 'react'
import { getVisitorId } from '@/lib/previews/track'
import css from './chat.module.css'

interface Props { demo: string; domain: string; request: 'activate' | 'assistance' | null; onRequest: (kind: 'activate' | 'assistance') => void; onClose: () => void; onSeen: () => void }

export const Offer = forwardRef<HTMLElement, Props>(function Offer({ demo, domain, request, onRequest, onClose, onSeen }, ref) {
  const price = useRef<HTMLParagraphElement>(null)
  const seen = useRef(onSeen)
  seen.current = onSeen
  useEffect(() => {
    if (!price.current) return
    const watch = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { seen.current(); watch.disconnect() } }, { threshold: 0.8 })
    watch.observe(price.current)
    return () => watch.disconnect()
  }, [])

  return (
    <section ref={ref} className={css.offer} aria-labelledby="offer-title">
      <div>
        <h2 id="offer-title">Put it on {domain}</h2>
        <p ref={price} className={css.price}><strong>30 days free.</strong> Then $59/month.</p>
        <ul>{['No setup fees', 'Installation included', 'Cancel anytime'].map((item) => <li key={item}><Check size={18} strokeWidth={3} />{item}</li>)}</ul>
      </div>
      {request ? <RequestForm key={request} demo={demo} kind={request} onClose={onClose} /> : (
        <div className={css.act}>
          <ol>
            <li><b>You activate it.</b> No card needed now.</li>
            <li><b>We add it to your website.</b> You check what it may say before a customer sees it.</li>
            <li><b>It answers visitors.</b> You get the lead with the details already collected.</li>
          </ol>
          <button type="button" className={css.primary} onClick={() => onRequest('activate')}>Activate my AI assistant</button>
          <button type="button" className={css.secondary} onClick={() => onRequest('assistance')}>Get installation assistance</button>
        </div>
      )}
    </section>
  )
})

function RequestForm({ demo, kind, onClose }: { demo: string; kind: 'activate' | 'assistance'; onClose: () => void }) {
  const [state, setState] = useState<'open' | 'sending' | 'sent' | 'failed' | 'contact'>('open')
  const first = useRef<HTMLInputElement>(null)
  const done = useRef<HTMLDivElement>(null)
  useEffect(() => { first.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => { if (state === 'sent') done.current?.focus({ preventScroll: true }) }, [state])

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget), read = (name: string) => String(form.get(name) || '').trim()
    const contact = read('contact')
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(contact) && contact.replace(/\D/g, '').length < 10) { setState('contact'); return }
    setState('sending')
    try {
      const response = await fetch('/api/ai-chat/activate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demo, kind, name: read('name'), contact, note: read('note') || undefined, website: read('website') || undefined, visitor: getVisitorId(), automated: Boolean(navigator.webdriver) }),
      })
      const answer = await response.json().catch(() => ({})) as { ok?: boolean; checkout?: string }
      if (!response.ok || !answer.ok) throw new Error('not saved')
      if (answer.checkout?.startsWith('https://checkout.stripe.com/')) { window.location.assign(answer.checkout); return }
      setState('sent')
    } catch { setState('failed') }
  }

  if (state === 'sent') return (
    <div className={css.act} ref={done} tabIndex={-1} role="status">
      <h3>We have your request.</h3>
      <p>Someone from Elevaris will contact you to set it up. You haven’t been charged, and nothing changes on your website until you say so.</p>
      <p>Want to talk now? Call <a href="tel:+18555327511">(855) 532-7511</a>.</p>
    </div>
  )
  return (
    <form className={css.act} onSubmit={submit}>
      <h3>{kind === 'activate' ? 'Where can we reach you?' : 'We’ll install it for you.'}</h3>
      <p>{kind === 'activate' ? 'We set it up with you. No card, no charge today.' : 'Tell us who to contact. If somebody else looks after your website, we can work with them.'}</p>
      <label>Your name<input ref={first} name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
      <label>Phone or email<input name="contact" required maxLength={120} aria-invalid={state === 'contact' || undefined} aria-describedby="contact-help" onChange={() => state === 'contact' && setState('open')} /></label>
      <p id="contact-help" className={css.help} data-bad={state === 'contact' || undefined}>{state === 'contact' ? 'Please enter a full phone number or an email address.' : 'We use it to contact you about this request, by phone, text or email.'}</p>
      {kind === 'assistance' ? <label>Who looks after your website? (optional)<input name="note" maxLength={500} /></label> : null}
      <input className={css.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {state === 'failed' ? <p className={css.help} data-bad role="alert">That didn’t go through. Please try again or call (855) 532-7511.</p> : null}
      <button type="submit" className={css.primary} disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send request'}</button>
      <button type="button" className={css.secondary} onClick={onClose}>Not now</button>
    </form>
  )
}
