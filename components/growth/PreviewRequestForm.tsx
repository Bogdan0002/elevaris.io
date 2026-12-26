'use client'

import { FormEvent, useState } from 'react'
import { GROWTH_CONTACT } from '@/lib/growth/contact'

export function PreviewRequestForm() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const businessName = String(data.get('businessName') || '').trim()
    const cityState = String(data.get('cityState') || '').trim()
    const email = String(data.get('email') || '').trim()
    const phone = String(data.get('phone') || '').trim()
    const listing = String(data.get('listing') || '').trim()
    const smsConsent = data.get('smsConsent') === 'on'
    if (businessName.length < 2 || cityState.length < 2 || !email.includes('@')) {
      setStatus('error')
      setMessage('Add the business name, city and state, and an email address.')
      return
    }
    if (phone && !smsConsent) {
      setStatus('error')
      setMessage('If you share a phone number, confirm that Elevaris may text you about this preview request.')
      return
    }
    setStatus('sending')
    setMessage('')
    try {
      const response = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: businessName,
          email,
          phone: phone || undefined,
          additionalInfo: `Preview request. Business: ${businessName}. Location: ${cityState}. Listing: ${listing || 'not provided'}.`,
          smsConsent,
          honeypot: '',
        }),
      })
      if (!response.ok) throw new Error('Request failed')
      setStatus('error')
      setMessage(`This form is not connected to a confirmed inbox yet. Call ${GROWTH_CONTACT.phoneLabel} or email ${GROWTH_CONTACT.email} and we will follow up from there.`)
    } catch {
      setStatus('error')
      setMessage(`The request did not go through. Call ${GROWTH_CONTACT.phoneLabel} or email ${GROWTH_CONTACT.email}.`)
    }
  }

  return (
    <form id="preview" onSubmit={onSubmit} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <h2 className="text-2xl font-bold text-white">Get a free preview</h2>
      <p className="mt-2 text-sm leading-relaxed text-white/65">Tell us the business name, city and state, and how to reach you. A current website or Google listing is optional.</p>
      <label className="mt-4 block text-sm text-white/80">Business name<input name="businessName" required className="mt-1 h-11 w-full rounded-lg border border-white/10 bg-black/30 px-3 text-white" /></label>
      <label className="mt-3 block text-sm text-white/80">City and state<input name="cityState" required className="mt-1 h-11 w-full rounded-lg border border-white/10 bg-black/30 px-3 text-white" /></label>
      <label className="mt-3 block text-sm text-white/80">Email<input name="email" type="email" required className="mt-1 h-11 w-full rounded-lg border border-white/10 bg-black/30 px-3 text-white" /></label>
      <label className="mt-3 block text-sm text-white/80">Phone, optional<input name="phone" className="mt-1 h-11 w-full rounded-lg border border-white/10 bg-black/30 px-3 text-white" /></label>
      <label className="mt-3 block text-sm text-white/80">Current website or Google listing<input name="listing" className="mt-1 h-11 w-full rounded-lg border border-white/10 bg-black/30 px-3 text-white" /></label>
      <label className="mt-3 flex items-start gap-2 text-sm text-white/70">
        <input name="smsConsent" type="checkbox" className="mt-1" />
        Elevaris may text this number about the preview request. Message and data rates may apply. Reply STOP to opt out.
      </label>
      <button type="submit" disabled={status === 'sending'} className="mt-4 inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-5 font-semibold text-white">
        {status === 'sending' ? 'Sending…' : 'Request my preview'}
      </button>
      {message && <p className="mt-3 text-sm text-white/75" role="status">{message}</p>}
    </form>
  )
}
