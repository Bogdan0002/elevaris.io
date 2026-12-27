'use client'

import { OFFER_UI_VERSION } from '@/lib/constants/offer'
import { DemoRun, type DemoEnv } from './smart-demo'
import { SMART_TRACKING_VERSION, type Entry, type SmartEnvelope, type SmartEvent, type SmartEventInput } from './smart-events'
import { SmartQueue } from './smart-queue'
import { getVisitorId } from './track'

const SESSION_KEY = 'elevaris_sid'
const SESSION_IDLE_MS = 30 * 60 * 1000
const VIEWED_MS = 2_000
/** Visible time on the page is saved at these points and whenever the page is hidden. */
const PROGRESS_MS = [15_000, 60_000, 180_000, 600_000]

interface Session { id: string; last: number; returning: boolean }

interface Tracker {
  attributionId: string
  industry?: string
  view: string
  session: Session
  queue: SmartQueue
  visibleMs: number
  last: number
  shown: boolean
  opened: boolean
  progress: number
  run: DemoRun | null
}

// One per page, outside React: a remount or a StrictMode double effect finds the running tracker instead of starting another.
let tracker: Tracker | null = null

/** Lets our own browser tests watch the real events on localhost. The server never stores events marked as test. */
const testing = () => {
  try { return window.localStorage.getItem('elevaris_smart_debug') === '1' } catch { return false }
}

function allowed(): boolean {
  if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return false
  if (testing()) return true
  return !navigator.webdriver && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
}

function readSession(knownVisitor: boolean): Session {
  const now = Date.now()
  try {
    const stored = JSON.parse(window.localStorage.getItem(SESSION_KEY) || 'null') as Session | null
    if (stored?.id && now - stored.last < SESSION_IDLE_MS) return { ...stored, last: now }
    return { id: crypto.randomUUID(), last: now, returning: Boolean(stored?.id) || knownVisitor }
  } catch {
    return { id: crypto.randomUUID(), last: now, returning: knownVisitor }
  }
}

function keepSession(state: Tracker) {
  const now = Date.now()
  // Coming back to a tab that was left open for half an hour is a new session.
  if (now - state.session.last >= SESSION_IDLE_MS) state.session = { id: crypto.randomUUID(), last: now, returning: true }
  state.session.last = now
  try { window.localStorage.setItem(SESSION_KEY, JSON.stringify(state.session)) } catch { /* private mode: this page only */ }
}

function envelope(state: Tracker, batch: SmartEvent[]): string {
  const body: SmartEnvelope = {
    attributionId: state.attributionId,
    visitorId: getVisitorId(),
    sessionId: state.session.id,
    returning: state.session.returning,
    path: window.location.pathname,
    uiVersion: OFFER_UI_VERSION,
    industry: state.industry,
    device: window.matchMedia('(max-width: 767px)').matches ? 'mobile' : 'desktop',
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    trackingVersion: SMART_TRACKING_VERSION,
    sentAt: Date.now(),
    test: testing() || undefined,
    batch,
  }
  return JSON.stringify(body)
}

/** Records one event. Does nothing until the page's tracker has started, or when this visit is not measured. */
export function trackSmart(input: SmartEventInput) {
  if (!tracker) return
  keepSession(tracker)
  tracker.queue.push({ pageMs: performance.now(), ...input, view: tracker.view, id: crypto.randomUUID(), at: Date.now() })
}

function settle(state: Tracker) {
  const now = performance.now()
  if (state.shown) state.visibleMs += now - state.last
  state.last = now
}

const progressEvent = (state: Tracker): SmartEventInput => ({
  event: 'smart_preview_progress', elapsedMs: performance.now(), visibleMs: state.visibleMs,
})

export function startSmartTracking(attributionId: string) {
  if (tracker?.attributionId === attributionId || !allowed()) return
  let knownVisitor = false
  try { knownVisitor = Boolean(window.localStorage.getItem('elevaris_vid')) } catch { /* storage blocked */ }
  const session = readSession(knownVisitor)
  const state: Tracker = {
    attributionId, session,
    industry: pendingIndustry,
    view: crypto.randomUUID(),
    visibleMs: 0,
    last: performance.now(),
    shown: document.visibilityState === 'visible',
    opened: false,
    progress: 0,
    run: null,
    queue: new SmartQueue({
      post: (batch) => fetch('/api/preview-events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: envelope(state, batch), keepalive: true })
        // A refused batch would be refused again, so only server trouble and rate limits are worth another try.
        .then((response) => response.status < 500 && response.status !== 429),
      beacon: (batch) => Boolean(navigator.sendBeacon?.('/api/preview-events', new Blob([envelope(state, batch)], { type: 'application/json' }))),
      later: (run, ms) => window.setTimeout(run, ms),
    }),
  }
  tracker = state

  window.setInterval(() => {
    settle(state)
    state.run?.tick()
    if (!state.opened && state.visibleMs >= VIEWED_MS) {
      state.opened = true
      trackSmart({ event: 'smart_preview_open', visibleMs: state.visibleMs })
    }
    if (state.opened && state.visibleMs >= PROGRESS_MS[state.progress]) {
      state.progress += 1
      trackSmart(progressEvent(state))
    }
  }, 1000)

  document.addEventListener('visibilitychange', () => {
    settle(state)
    state.shown = document.visibilityState === 'visible'
    state.run?.setVisible(state.shown)
    if (state.shown) return
    if (state.opened) trackSmart(progressEvent(state))
    state.queue.leave()
  })
  window.addEventListener('pagehide', () => {
    settle(state)
    state.run?.close('page_exit')
    if (state.opened) trackSmart(progressEvent(state))
    state.queue.leave()
  })
}

let pendingIndustry: string | undefined

export function setSmartIndustry(industry: string) {
  pendingIndustry = industry
  if (tracker) tracker.industry = industry
}

const demoEnv: DemoEnv = {
  now: () => performance.now(),
  visible: () => document.visibilityState === 'visible',
  id: () => crypto.randomUUID(),
  emit: trackSmart,
}

/** Starts measuring a demo that is being opened, or watched again when `replayOf` is given. Always call it from an event handler. */
export function startDemoRun(entry: Entry, scenario: string, replayOf?: DemoRun | null): DemoRun | null {
  if (!tracker) return null
  replayOf?.close('replay')
  tracker.run = new DemoRun(demoEnv, { entry, scenario }, replayOf || undefined)
  return tracker.run
}

/** Adds the visit to our own checkout link, so a payment can be connected to the visit it came from. */
export function withVisit(href: string, run: DemoRun | null): string {
  if (!tracker) return href
  const url = new URL(href, window.location.origin)
  url.searchParams.set('vid', getVisitorId())
  url.searchParams.set('sid', tracker.session.id)
  if (run) url.searchParams.set('run', run.id)
  return url.pathname + url.search
}
