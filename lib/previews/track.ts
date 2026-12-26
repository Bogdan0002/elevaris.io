'use client'

type ClientEvent =
  | 'preview_viewed'
  | 'preview_engaged'
  | 'offer_impression'
  | 'offer_opened'
  | 'offer_engaged'
  | 'offer_scroll'
  | 'pricing_viewed'
  | 'contact_clicked'
  | 'cta_clicked'
  | 'sales_page_viewed'
  | 'sales_inquiry'

const VISITOR_KEY = 'elevaris_vid'
let memoryVisitorId = ''

export function getVisitorId(): string {
  if (memoryVisitorId) return memoryVisitorId
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY) || window.sessionStorage.getItem(VISITOR_KEY)
    if (existing) {
      memoryVisitorId = existing
      return existing
    }
    const id = crypto.randomUUID()
    memoryVisitorId = id
    try {
      window.localStorage.setItem(VISITOR_KEY, id)
    } catch {
      try {
        window.sessionStorage.setItem(VISITOR_KEY, id)
      } catch {
        // memory-only fallback still keeps this tab unique
      }
    }
    return id
  } catch {
    memoryVisitorId = memoryVisitorId || crypto.randomUUID()
    return memoryVisitorId
  }
}

export function readAttributionCookie(): string {
  const match = document.cookie.match(/(?:^|;\s*)elevaris_ref=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

export function trackPreviewEvent(
  event: ClientEvent,
  attributionId: string | undefined,
  options: { beacon?: boolean; source?: string; uiVersion?: string; variant?: string; depth?: number } = {},
) {
  // Local review visits would otherwise count as prospects in the real funnel.
  if (!attributionId || navigator.webdriver || window.location.hostname === 'localhost') return
  const body = JSON.stringify({
    event,
    attributionId,
    visitorId: getVisitorId(),
    path: window.location.pathname,
    source: options.source,
    uiVersion: options.uiVersion,
    variant: options.variant,
    depth: options.depth,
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
