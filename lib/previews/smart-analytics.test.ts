import assert from 'node:assert/strict'
import { smartRows, type SmartRow } from './events'
import { buildVisitors, filterVisitors, journeys, quantile, summarize, type Visitor } from './smart-analytics'
import { DemoRun } from './smart-demo'
import { STAGES, occurredAt, predefinedId, sanitizeSmartEvent, type SmartEvent, type SmartEventInput, type StageId, type Transition } from './smart-events'
import { SmartQueue } from './smart-queue'
import { smartRowsFromStripe } from './smart-stripe'

const START = Date.parse('2026-12-27T10:00:00Z')
const LATER = START + 3 * 60 * 60 * 1000
const preview = { attributionId: 'attr-cotton-1', slug: 'cotton', name: 'Cotton Salvage', industry: 'salvage-yard' }
const PLAY: Array<[StageId, number]> = [['local_search', 6500], ['website_interaction', 8500], ['missed_call', 13500], ['customer_inbox', 7000], ['review_request', 8000]]

let ids = 0
const id = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`

/** A pretend browser: its clock only moves when told to, and what it sends goes through the server's own checks. */
class Browser {
  ms = 0
  shown = true
  events: SmartEvent[] = []
  run!: DemoRun
  constructor(public visitorId = id(), public sessionId = id(), private from = START, private returning = false) {}

  track = (input: SmartEventInput) => { this.events.push({ pageMs: this.ms, ...input, view: 'view-0001', id: id(), at: this.from + this.ms }) }
  env = { now: () => this.ms, visible: () => this.shown, id, emit: this.track }

  visit(ms = 5000) { this.wait(ms); this.track({ event: 'smart_preview_open', visibleMs: ms }); this.track({ event: 'smart_card_impression', entry: 'mobile_card' }); return this }
  open(replayOf?: DemoRun) { replayOf?.close('replay'); this.run = new DemoRun(this.env, { entry: 'mobile_card', scenario: 'part_pick' }, replayOf); return this }
  wait(ms: number) { for (let left = ms; left > 0; left -= 1000) { this.ms += Math.min(left, 1000); this.run?.tick() } return this }
  hide() { this.shown = false; this.run?.setVisible(false); return this }
  show() { this.shown = true; this.run?.setVisible(true); return this }
  go(stage: StageId, how: Transition) { this.run.moveTo(stage, how); return this }
  autoplay(upTo = 5) { PLAY.slice(0, upTo).forEach(([, ms], index) => { this.wait(ms); this.go(STAGES[index + 1], 'automatic') }); return this }
  price() { this.run.priceClick(); this.wait(600); this.run.priceVisible(); return this }

  rows(): SmartRow[] {
    const clean = this.events.map((event) => sanitizeSmartEvent(JSON.parse(JSON.stringify(event))))
    assert.ok(clean.every(Boolean), 'every event we send passes the server checks')
    return smartRows({
      attributionId: preview.attributionId, visitorId: this.visitorId, sessionId: this.sessionId, returning: this.returning, path: '/p/cotton',
      uiVersion: 'v4', device: 'mobile', viewport: '390x844', sentAt: this.from + this.ms,
    }, clean as SmartEvent[], this.from + this.ms)
  }
}

const read = (...sources: Array<Browser | SmartRow[]>) => buildVisitors(sources.flatMap((item) => item instanceof Browser ? item.rows() : item), [preview], LATER)
const one = (browser: Browser, extra: SmartRow[] = []): Visitor => {
  const { visitors } = read(browser, extra)
  assert.equal(visitors.length, 1)
  return visitors[0]
}
const near = (actual: number, expected: number, slack = 1) => assert.ok(Math.abs(actual - expected) <= slack, `${actual} is not close to ${expected}`)
const stages = (visitor: Visitor, run = 0) => visitor.runs[run].visits.map((visit) => visit.stage)
const step = (visitors: Visitor[], name: string) => summarize(visitors).funnel.find((item) => item.id === name)!

// 1. Never opens the demo.
{
  const visitor = one(new Browser().visit())
  assert.equal(visitor.runs.length, 0)
  assert.equal(visitor.impression, true)
  assert.equal(step([visitor], 'demo').reached, 0)
}

// 2. Watches everything by itself.
{
  const visitor = one(new Browser().visit().open().autoplay())
  const [run] = visitor.runs
  assert.deepEqual(stages(visitor), STAGES.slice(0, 6))
  assert.equal(run.completed, true)
  assert.equal(run.priceAfterMs, undefined)
  run.visits.slice(0, 5).forEach((visit, index) => { near(visit.visibleMs, PLAY[index][1]); assert.equal(visit.leftBy, 'automatic') })
  near(run.autoplayMs, 43500)
  assert.equal(run.idleMs, 0, 'watching the animation is not idle')
}

// 3. Goes through every stage by hand.
{
  const browser = new Browser().visit().open()
  STAGES.slice(1, 6).forEach((stage) => { browser.wait(2000); browser.run.next(); browser.go(stage, 'next_button') })
  const visitor = one(browser)
  assert.equal(visitor.runs[0].completed, true)
  assert.ok(visitor.runs[0].visits.slice(0, 5).every((visit) => visit.leftBy === 'next_button' && visit.interactions === 1))
  assert.equal(summarize([visitor]).stages[0].manual, 1)
  assert.equal(summarize([visitor]).stages[0].auto, 0)
}

// 4. Skips to the end: the stages in between were not seen.
{
  const browser = new Browser().visit().open().wait(1000)
  browser.run.progressClick('benefits_summary')
  browser.go('benefits_summary', 'progress_bar')
  const visitor = one(browser)
  assert.deepEqual(stages(visitor), ['local_search', 'benefits_summary'])
  assert.equal(visitor.runs[0].completed, false)
  assert.equal(step([visitor], 'benefits_summary').reached, 1)
  assert.equal(step([visitor], 'benefits_summary').strict, 0)
  assert.equal(step([visitor], 'missed_call').reached, 0)
}

// Going back starts a new visit to that stage and is told apart from the progress bar.
{
  const browser = new Browser().visit().open().wait(3000)
  browser.run.next(); browser.go('website_interaction', 'next_button').wait(2000)
  browser.run.progressClick('local_search'); browser.go('local_search', 'progress_bar').wait(1000)
  const visitor = one(browser)
  assert.deepEqual(stages(visitor), ['local_search', 'website_interaction', 'local_search'])
  assert.equal(visitor.runs[0].visits[1].leftBy, 'previous')
  assert.equal(browser.events.filter((event) => event.event === 'smart_demo_previous').length, 1)
  assert.equal(summarize([visitor]).stages[0].replay, 1)
}

// 5. Pauses and goes on. The pause is visible time, but not autoplay; long quiet pauses turn idle.
{
  const browser = new Browser().visit().open().wait(2000)
  browser.run.setPaused(true)
  browser.run.setPaused(true)
  browser.wait(45000)
  browser.run.setPaused(false)
  browser.wait(1000)
  browser.run.close('close_button')
  const [run] = one(browser).runs
  near(run.pausedMs, 45000)
  near(run.autoplayMs, 3000)
  near(run.idleMs, 15000)
  near(run.visibleMs, 48000)
  assert.equal(browser.events.filter((event) => event.event === 'smart_demo_pause').length, 1)
}

// 6. Closes at every stage, in every way.
STAGES.slice(0, 6).forEach((stage, index) => {
  for (const reason of ['close_button', 'outside_click', 'escape'] as const) {
    const browser = new Browser().visit().open().autoplay(index).wait(1500)
    browser.run.close(reason)
    browser.run.close(reason)
    browser.run.next()
    const visitor = one(browser)
    assert.equal(visitor.runs[0].closeReason, reason)
    assert.equal(visitor.runs[0].visits.at(-1)?.stage, stage)
    near(visitor.runs[0].visits.at(-1)!.visibleMs, 1500)
    assert.equal(browser.events.filter((event) => event.event === 'smart_demo_close').length, 1)
    assert.equal(summarize([visitor]).stages[index].exit, 1)
  }
})

// 7. Closes and opens again: two viewings, one visitor.
{
  const browser = new Browser().visit().open().wait(3000)
  browser.run.close('close_button')
  browser.wait(5000).open().wait(2000)
  browser.run.close('escape')
  const visitor = one(browser)
  assert.equal(visitor.runs.length, 2)
  assert.equal(visitor.runs[1].replay, false)
  assert.equal(step([visitor], 'demo').reached, 1)
  near(visitor.runs[0].visibleMs, 3000)
}

// 8. Watches it twice.
{
  const browser = new Browser().visit().open().autoplay()
  browser.open(browser.run).autoplay()
  const visitor = one(browser)
  const result = summarize([visitor])
  assert.equal(visitor.runs.length, 2)
  assert.equal(visitor.runs[0].closeReason, 'replay')
  assert.equal(visitor.runs[1].replay, true)
  assert.equal(result.replays, 1)
  assert.equal(result.stages[0].visitors, 1)
  assert.equal(result.stages[0].views, 2)
  assert.equal(browser.events.filter((event) => event.event === 'smart_demo_open').length, 1)
}

// 9. A minute in another tab is not viewing time, and what appeared meanwhile only counts once it can be seen.
{
  const browser = new Browser().visit().open().wait(1000).hide()
  browser.run.substep('search_query')
  assert.equal(browser.events.some((event) => event.event === 'smart_demo_substep_view'), false)
  browser.wait(60000).show()
  assert.equal(browser.events.filter((event) => event.event === 'smart_demo_substep_view').length, 1)
  browser.wait(1000)
  browser.run.substep('search_query')
  browser.run.close('close_button')
  const [run] = one(browser).runs
  near(run.visibleMs, 2000)
  near(run.elapsedMs, 62000)
  near(run.visits[0].visibleMs, 2000)
  assert.equal(browser.events.filter((event) => event.event === 'smart_demo_substep_view').length, 1)
}

// 10. A phone puts the page away. If it comes back the viewing goes on; if not, the last save is what counts.
{
  const browser = new Browser().visit().open().wait(4000).hide()
  assert.equal(one(browser).runs[0].closeReason, 'interrupted')
  near(one(browser).runs[0].visibleMs, 4000)

  browser.show()
  browser.run.close('page_exit')
  browser.hide()
  assert.equal(one(browser).runs[0].closeReason, 'page_exit', 'a last save after leaving does not reopen it')
  browser.wait(20000).show().wait(3000)
  browser.run.next(); browser.go('website_interaction', 'next_button').wait(1000)
  browser.run.close('close_button')
  const visitor = one(browser)
  assert.equal(visitor.runs.length, 1)
  assert.equal(visitor.runs[0].closeReason, 'close_button')
  near(visitor.runs[0].visits[0].visibleMs, 7000)
}
{
  // The tab is killed without a word: at most the time since the last save is lost.
  const [run] = one(new Browser().visit().open().wait(20000)).runs
  assert.equal(run.closeReason, 'interrupted')
  near(run.visibleMs, 15000)
}

// 11. Sees the price and leaves. Pressing the button alone is not seeing it.
{
  const browser = new Browser().visit().open().autoplay()
  browser.run.priceClick()
  assert.equal(step([one(browser)], 'pricing').reached, 0)
  browser.wait(600)
  browser.run.priceVisible()
  browser.run.priceVisible()
  browser.wait(4000)
  browser.run.close('close_button')
  const visitor = one(browser)
  assert.deepEqual(stages(visitor), [...STAGES])
  assert.equal(browser.events.filter((event) => event.event === 'smart_pricing_view').length, 1)
  assert.equal(step([visitor], 'pricing').strict, 1)
  assert.equal(step([visitor], 'checkout_click').reached, 0)
  near(visitor.runs[0].visits[6].visibleMs, 4000)
}

// 12 and 13. Clicks checkout; only Stripe can turn that into a started checkout or a payment.
const redirect = (browser: Browser): SmartRow => ({
  attribution_id: preview.attributionId, event: 'smart_checkout_redirect', event_key: `sw:redirect:${id()}`, visitor_id: browser.visitorId, session_id: browser.sessionId,
  run_id: browser.run.id, path: null, occurred_at: new Date(START + browser.ms).toISOString(), tracking_version: 1, metadata: {},
})
const stripe = (type: string, at: number, session = 'cs_live_1', extra = {}) =>
  smartRowsFromStripe({ id: 'evt', type, livemode: true, data: { object: { id: session, created: Math.floor(at / 1000), payment_status: 'paid', client_reference_id: preview.attributionId, ...extra } } })
{
  const browser = new Browser().visit().open().autoplay().price().wait(2000)
  browser.run.action('smart_checkout_click')
  const click = one(browser, [redirect(browser)])
  assert.equal(click.checkoutClick, true)
  assert.equal(click.checkoutStarted, false)
  assert.equal(click.paid, false)
  near(click.runs[0].checkoutAfterMs! - click.runs[0].priceAfterMs!, 2000)

  const paidAt = START + browser.ms + 3000
  const paid = stripe('checkout.session.completed', paidAt)
  const visitor = one(browser, [redirect(browser), ...paid, ...paid])
  assert.equal(visitor.checkoutStarted, true)
  assert.equal(visitor.paid, true)
  assert.equal(step([visitor], 'paid').strict, 1)
  assert.equal(visitor.rows.filter((row) => row.event === 'smart_payment_completed').length, 1, 'a repeated webhook is one payment')

  const expired = one(browser, [redirect(browser), ...stripe('checkout.session.expired', paidAt)])
  assert.equal(expired.checkoutStarted, true)
  assert.equal(expired.paid, false)
  assert.equal(stripe('checkout.session.completed', paidAt, 'cs_live_2', { payment_status: 'unpaid' }).length, 1)
  assert.equal(smartRowsFromStripe({ type: 'checkout.session.completed', livemode: false, data: { object: { id: 'cs_test_1', client_reference_id: preview.attributionId } } }).length, 0)

  // Two people looked at the same preview: the payment goes to the one we sent to Stripe.
  const { visitors } = read(browser, new Browser().visit(), [redirect(browser)], paid)
  assert.deepEqual(visitors.map((item) => item.paid).sort(), [false, true])
  // A payment from before anyone was sent to Stripe is reported, not guessed.
  assert.equal(read(browser, stripe('checkout.session.completed', START - 86_400_000)).unlinkedPayments, 1)
}

// 14. Uses a tool before the demo.
{
  const browser = new Browser().visit()
  browser.track({ event: 'tool_impression', tool: 'parts_finder' })
  browser.track({ event: 'tool_started', tool: 'parts_finder' })
  browser.track({ event: 'tool_component_selected', tool: 'parts_finder', item: 'door-front', added: true, count: 1 })
  browser.track({ event: 'tool_configuration_completed', tool: 'parts_finder', count: 1 })
  browser.track({ event: 'tool_quote_opened', tool: 'parts_finder', count: 1 })
  browser.open().wait(2000)
  const { visitors } = read(browser, new Browser().visit())
  const { tools } = summarize(visitors)
  assert.deepEqual(tools.groups.map((group) => [group.visitors, group.demo]), [[1, 1], [0, 0], [1, 0]])
  assert.deepEqual(tools.rows[0], { tool: 'parts_finder', seen: 1, used: 1, added: 1, configured: 1, sent: 1, quote: 0, top: [['door-front', 1]] })
  assert.equal(filterVisitors(visitors, { tool: 'used' }).length, 1)
  assert.equal(filterVisitors(visitors, { tool: 'unused' }).length, 1)
}

// 15. The same events delivered twice, late and out of order change nothing.
{
  const browser = new Browser().visit().open().autoplay().price()
  const rows = browser.rows()
  assert.deepEqual(summarize(read(rows).visitors), summarize(read([...rows, ...rows].reverse()).visitors))
}
// One impression per session, on whichever card, however often the page was loaded.
{
  const browser = new Browser().visit().visit()
  assert.equal(new Set(browser.rows().filter((row) => row.event === 'smart_card_impression').map((row) => row.event_key)).size, 1)
}

// 17. A bad connection: the queue repeats the same events until they are stored.
async function badConnection() {
  const received: string[] = []
  const waiting: Array<() => void> = []
  let online = false
  const beacons: SmartEvent[][] = []
  const queue = new SmartQueue({
    post: async (batch) => { received.push(...batch.map((event) => event.id)); return online },
    beacon: (batch) => { beacons.push(batch); return true },
    later: (run) => waiting.push(run),
  })
  const events = Array.from({ length: 3 }, (): SmartEvent => ({ id: id(), at: START, event: 'smart_preview_open' }))
  events.forEach((event) => queue.push(event))
  await queue.flush()
  assert.equal(queue.size, 3, 'nothing is dropped while offline')
  online = true
  await queue.flush()
  assert.equal(queue.size, 0)
  assert.equal(received.length, 6)
  assert.equal(new Set(received).size, 3)
  Array.from({ length: 95 }, () => queue.push({ id: id(), at: START, event: 'smart_preview_progress' }))
  queue.leave()
  assert.deepEqual(beacons.map((batch) => batch.length), [40, 40, 15])
  assert.equal(queue.size, 0)
}

// Returning visitors, filters and the journey.
{
  const visitorId = id()
  const first = new Browser(visitorId).visit().open().wait(3000)
  first.run.close('close_button')
  const second = new Browser(visitorId, id(), START + 7_200_000 - 60_000, true).visit().open().autoplay().price()
  const { visitors } = read(first, second)
  assert.equal(visitors.length, 1)
  assert.equal(visitors[0].returning, true)
  assert.equal(visitors[0].sessions.length, 2)
  assert.equal(filterVisitors(visitors, { visitor: 'new' }).length, 0)
  assert.equal(filterVisitors(visitors, { entry: 'desktop_card' }).length, 0)
  assert.equal(filterVisitors(visitors, { pricing: 'viewed', device: 'mobile', scenario: 'part_pick', ui: 'v4', industry: 'salvage-yard', paid: 'unpaid' }).length, 1)
  const [journey] = journeys(visitors)
  assert.equal(journey.sessions.length, 2)
  assert.equal(journey.furthest, 'Price revealed')
  const lines = journey.sessions[1].lines.map((line) => line.text)
  assert.ok(lines.includes('Smart Website demo opened (mobile card)') && lines.includes('Missed call (by itself)') && lines.includes('Saw the price'))
  assert.equal(JSON.stringify(journey).includes(visitorId), false, 'the visitor id stays on the server')
}

// What the server lets through.
{
  const base = { id: id(), at: START }
  assert.equal(sanitizeSmartEvent({ ...base, event: 'smart_payment_completed' }), null, 'a browser cannot report a payment')
  assert.equal(sanitizeSmartEvent({ ...base, event: 'smart_demo_open' }), null, 'a demo event needs its run')
  assert.equal(sanitizeSmartEvent({ ...base, event: 'tool_started', tool: 'made-up' }), null)
  assert.equal(sanitizeSmartEvent({ ...base, id: 'x', event: 'smart_preview_open' }), null)
  const clean = sanitizeSmartEvent({ ...base, event: 'tool_component_selected', tool: 'parts_finder', item: 'typed:call me 918 555 0133', phone: '9185550133', note: 'hi' })
  assert.equal(clean?.item, 'typed')
  assert.equal(JSON.stringify(clean).includes('9185550133'), false)
  assert.equal(predefinedId('9185550133'), undefined)
  assert.equal(predefinedId('Hello, my name is Joe!'), undefined)
  assert.equal(predefinedId('light:check-engine'), 'light:check-engine')
  assert.equal(occurredAt(1000, 61_000, START), new Date(START - 60_000).toISOString(), 'a wrong phone clock does not matter')
  assert.equal(occurredAt(99_000, 1000, START), new Date(START).toISOString())
}

assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5)
assert.equal(quantile([], 0.5), null)

badConnection().then(() => console.log('smart analytics: all scenarios pass'))
