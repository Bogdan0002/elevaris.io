import { FINISH_IDS, HEIGHTS, STYLE_IDS } from './catalog'
import { FENCE_DETAILS, REPEATING_EVENTS, SESSION_MINUTES, type FenceDetails, type FenceEvent, type Track } from './events'

/** Keeps the words from the lists and plain numbers. Everything else is dropped. The server runs this again. */
export function cleanDetails(raw: unknown): FenceDetails {
  const given = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const clean: Record<string, string | number> = {}
  for (const [key, allowed] of Object.entries(FENCE_DETAILS)) {
    const found = (allowed as readonly string[]).find((word) => word === given[key])
    if (found) clean[key] = found
  }
  for (const [key, allowed] of [['style', STYLE_IDS], ['finish', FINISH_IDS], ['height', HEIGHTS]] as const) {
    const found = (allowed as readonly (string | number)[]).find((item) => item === given[key])
    if (found !== undefined) clean[key] = found
  }
  if (typeof given.ms === 'number' && given.ms >= 0 && given.ms <= 600_000) clean.ms = Math.round(given.ms)
  return clean as FenceDetails
}

interface Visit {
  /** One visit. A new one starts after the break. */
  id: string
  /** Stays the same for as long as this tab is open, so someone who comes back is not counted as lost. */
  tab: string
  last: number
  seen: string[]
}

const visits = new Map<string, Visit>()
const keyOf = (slug: string) => `fence-visit:${slug}`

function readVisit(slug: string): Visit {
  const now = Date.now()
  let kept = visits.get(slug)
  try {
    const saved = JSON.parse(sessionStorage.getItem(keyOf(slug)) ?? 'null') as Visit | null
    if (saved?.id && saved.tab && Array.isArray(saved.seen)) kept = saved
  } catch { /* Storage is blocked. The visit then lives as long as the page. */ }
  if (kept && now - kept.last <= SESSION_MINUTES * 60_000) return kept
  return { id: crypto.randomUUID(), tab: kept?.tab ?? crypto.randomUUID(), last: now, seen: [] }
}

function keepVisit(slug: string, visit: Visit) {
  visits.set(slug, visit)
  try { sessionStorage.setItem(keyOf(slug), JSON.stringify(visit)) } catch { /* Same as above. */ }
}

function allowedHere(): boolean {
  if (typeof window === 'undefined') return false
  const wish = navigator as Navigator & { globalPrivacyControl?: boolean }
  if (wish.globalPrivacyControl || wish.doNotTrack === '1') return false
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return true
  try { return localStorage.getItem('fence-track-test') === '1' } catch { return false }
}

/** Goes along with a request, so the server can count it for the right visit. Undefined when nothing is counted. */
export function visitOf(slug: string): { session: string; visitor: string } | undefined {
  const visit = allowedHere() ? visits.get(slug) : undefined
  return visit && { session: visit.id, visitor: visit.tab }
}

/**
 * Counts steps, without cookies and without anything someone typed. Never throws and never waits, because counting
 * must not get in the way of the page. `enabled` comes from the company's privacy setting.
 */
export function createTracker(slug: string, options: { entry: NonNullable<FenceDetails['entry']>; automated?: boolean; enabled?: boolean }): Track {
  return (event: FenceEvent, details) => {
    try {
      if (options.enabled === false || !allowedHere()) return
      const visit = readVisit(slug)
      const again = REPEATING_EVENTS.includes(event)
      if (!again && visit.seen.includes(event)) return keepVisit(slug, { ...visit, last: Date.now() })
      keepVisit(slug, { ...visit, last: Date.now(), seen: again ? visit.seen : [...visit.seen, event] })
      const width = window.innerWidth
      const body = JSON.stringify({
        slug, event, id: crypto.randomUUID(), session: visit.id, visitor: visit.tab,
        device: width < 640 ? 'phone' : width < 1024 ? 'tablet' : 'desktop',
        automated: options.automated || navigator.webdriver || undefined,
        details: cleanDetails({ entry: options.entry, ...details }),
      })
      if (navigator.sendBeacon?.('/api/fence/event', new Blob([body], { type: 'application/json' }))) return
      void fetch('/api/fence/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => undefined)
    } catch { /* Not worth an error. */ }
  }
}
