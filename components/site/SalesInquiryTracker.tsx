'use client'

import { useEffect } from 'react'
import { readAttributionCookie, trackPreviewEvent } from '@/lib/previews/track'

const GHL_HOSTS = /(^|\.)(leadconnectorhq\.com|msgsndr\.com|gohighlevel\.com|elevaris\.app)$/

// GoHighLevel embeds report submissions with undocumented postMessage arrays.
export function SalesInquiryTracker() {
  useEffect(() => {
    let sent = false
    const onMessage = (event: MessageEvent) => {
      if (sent || !Array.isArray(event.data)) return
      let host = ''
      try { host = new URL(event.origin).hostname } catch { return }
      if (!GHL_HOSTS.test(host)) return
      const [type, , payload] = event.data as [unknown, unknown, unknown]
      const booked = type === 'msgsndr-booking-complete'
      const formSubmitted = type === 'set-sticky-contacts' && typeof payload === 'string' && payload.startsWith('{')
      if (!booked && !formSubmitted) return
      const ref = readAttributionCookie()
      if (!ref) return
      sent = true
      trackPreviewEvent('sales_inquiry', ref, { beacon: true })
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  return null
}
