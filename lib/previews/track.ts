'use client'

type ClientEvent = 'preview_viewed' | 'preview_engaged' | 'offer_opened' | 'cta_clicked' | 'sales_page_viewed' | 'sales_inquiry'

const VISITOR_KEY = 'elevaris_vid'

export function getVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY)
    if (existing) return existing
    const id = crypto.randomUUID()
    window.localStorage.setItem(VISITOR_KEY, id)
    return id
  } catch {
    return ''
  }
}

export function readAttributionCookie(): string {
  const match = document.cookie.match(/(?:^|;\s*)elevaris_ref=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

export function trackPreviewEvent(event: ClientEvent, attributionId: string | undefined, options: { beacon?: boolean } = {}) {
  if (!attributionId || navigator.webdriver) return
  const body = JSON.stringify({
    event,
    attributionId,
    visitorId: getVisitorId(),
    path: window.location.pathname,
  })
  if (options.beacon && navigator.sendBeacon) {
    navigator.sendBeacon('/api/preview-events', new Blob([body], { type: 'application/json' }))
    return
  }
  fetch('/api/preview-events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => undefined)
}
