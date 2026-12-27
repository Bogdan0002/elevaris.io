// Shared vocabulary of the Smart Website analytics. The browser, the ingestion route and the dashboard all read it from here.
// Stage, substep and event ids are stored in the database: add new ones, never rename or reuse an old one.

/** Raise this when the meaning of an event changes, so old and new numbers are never mixed silently. */
export const SMART_TRACKING_VERSION = 1

export const STAGES = [
  'local_search',
  'website_interaction',
  'missed_call',
  'customer_inbox',
  'review_request',
  'benefits_summary',
  'pricing_revealed',
] as const
export type StageId = (typeof STAGES)[number]

export const STAGE_LABELS: Record<StageId, string> = {
  local_search: 'Local search',
  website_interaction: 'Website at night',
  missed_call: 'Missed call',
  customer_inbox: 'Customer inbox',
  review_request: 'Review request',
  benefits_summary: 'Benefits summary',
  pricing_revealed: 'Price revealed',
}

export const SUBSTEPS: Record<StageId, readonly string[]> = {
  local_search: ['search_query', 'search_result'],
  website_interaction: ['website_opens', 'customer_request'],
  missed_call: ['incoming_call', 'missed_call', 'automatic_text', 'customer_reply'],
  customer_inbox: ['customer_record'],
  review_request: ['review_request'],
  benefits_summary: ['benefits_checklist'],
  pricing_revealed: ['pricing_visible'],
}

export const SMART_EVENTS = [
  'smart_preview_open',
  'smart_preview_progress',
  'smart_card_impression',
  'smart_card_click',
  'smart_demo_open',
  'smart_demo_replay',
  'smart_demo_stage_enter',
  'smart_demo_stage_exit',
  'smart_demo_substep_view',
  'smart_demo_next',
  'smart_demo_previous',
  'smart_demo_progress_click',
  'smart_demo_pause',
  'smart_demo_resume',
  'smart_demo_interaction',
  'smart_demo_checkpoint',
  'smart_demo_close',
  'smart_demo_complete',
  'smart_pricing_click',
  'smart_pricing_view',
  'smart_inclusions_expand',
  'smart_contact_click',
  'smart_checkout_click',
  'tool_impression',
  'tool_started',
  'tool_component_selected',
  'tool_view_changed',
  'tool_selection_removed',
  'tool_configuration_completed',
  'tool_quote_opened',
  'tool_quote_completed',
] as const
export type SmartEventName = (typeof SMART_EVENTS)[number]

/** Written by our server only. A browser that sends one of these is ignored. */
export const SMART_SERVER_EVENTS = ['smart_checkout_redirect', 'smart_checkout_started', 'smart_payment_completed'] as const
export type SmartServerEventName = (typeof SMART_SERVER_EVENTS)[number]

export const TRANSITIONS = ['open', 'automatic', 'next_button', 'previous', 'progress_bar', 'price_button', 'replay', 'close'] as const
export type Transition = (typeof TRANSITIONS)[number]

/** "interrupted" is never sent. The dashboard uses it when a run simply stops reporting. */
export const CLOSE_REASONS = ['close_button', 'outside_click', 'escape', 'page_exit', 'replay'] as const
export type CloseReason = (typeof CLOSE_REASONS)[number]

export const ENTRIES = ['mobile_card', 'desktop_card', 'end_of_page', 'other'] as const
export type Entry = (typeof ENTRIES)[number]

export const SCENARIOS = ['quote_request', 'part_pick', 'warning_light', 'wash', 'damage', 'truck_build', 'edition'] as const

export const TOOL_IDS = [
  'parts_finder', 'symptom_explorer', 'detail_studio', 'damage_studio', 'tire_studio', 'paint_studio', 'truck_studio',
  'truck_edition', 'system_check', 'part_check', 'emergency', 'engine_request', 'exhaust_request', 'tire_size', 'tire_finder',
  'stance', 'customizer', 'build_planner', 'inventory', 'problem_picker', 'room_studio', 'room_builder',
] as const
export type ToolId = (typeof TOOL_IDS)[number]

export function entryFromSource(source: string): Entry {
  if (source === 'mobile_bar') return 'mobile_card'
  if (source === 'desktop_card') return 'desktop_card'
  if (source === 'end_section') return 'end_of_page'
  return 'other'
}

export interface SmartEventInput {
  event: SmartEventName
  /** Page view this happened in. */
  view?: string
  runId?: string
  previousRunId?: string
  /** Which visit to a stage within the run; returning to a stage starts a new one. */
  visit?: number
  stage?: StageId
  stageIndex?: number
  previousStage?: StageId
  nextStage?: StageId
  transition?: Transition
  closeReason?: CloseReason
  substep?: string
  interaction?: string
  entry?: Entry
  scenario?: string
  /** Milliseconds since the preview page was opened. */
  pageMs?: number
  /** Totals of the run (or of the page view for smart_preview_*) up to this moment. */
  elapsedMs?: number
  visibleMs?: number
  activeMs?: number
  autoplayMs?: number
  pausedMs?: number
  idleMs?: number
  /** Totals of the current stage visit up to this moment. */
  stageElapsedMs?: number
  stageVisibleMs?: number
  interactions?: number
  stageInteractions?: number
  tool?: ToolId
  item?: string
  count?: number
  added?: boolean
}

/** One event on the wire. `id` stays the same on every retry, which is what makes delivery safe to repeat. */
export interface SmartEvent extends SmartEventInput {
  id: string
  at: number
}

export interface SmartEnvelope {
  attributionId: string
  visitorId: string
  sessionId: string
  returning: boolean
  path: string
  uiVersion: string
  industry?: string
  device: 'mobile' | 'desktop'
  viewport: string
  trackingVersion: number
  sentAt: number
  test?: boolean
  batch: SmartEvent[]
}

const ID = /^[A-Za-z0-9-]{8,64}$/
const PREDEFINED = /^[a-z0-9][a-z0-9:_.-]{0,59}$/
const LONG_NUMBER = /\d{6,}/
const DAY = 24 * 60 * 60 * 1000

/** Ids from the page's own markup are stored. Anything that could be typed by a person or hold a phone number is not. */
export function predefinedId(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const id = value.trim().toLowerCase().replace(/\s+/g, '-')
  if (id.startsWith('typed:')) return 'typed'
  return PREDEFINED.test(id) && !LONG_NUMBER.test(id) ? id : undefined
}

const oneOf = <T extends string>(list: readonly T[], value: unknown): T | undefined =>
  typeof value === 'string' && (list as readonly string[]).includes(value) ? value as T : undefined
const uuid = (value: unknown) => typeof value === 'string' && ID.test(value) ? value : undefined
const whole = (value: unknown, max: number) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.min(Math.round(value), max) : undefined

/** Keeps the known fields of one browser event and drops everything else. Null when it is not a valid event. */
export function sanitizeSmartEvent(raw: unknown): SmartEvent | null {
  if (!raw || typeof raw !== 'object') return null
  const input = raw as Record<string, unknown>
  const event = oneOf(SMART_EVENTS, input.event)
  const id = uuid(input.id)
  const at = whole(input.at, Number.MAX_SAFE_INTEGER)
  if (!event || !id || at === undefined) return null
  const stage = oneOf(STAGES, input.stage)
  const tool = oneOf(TOOL_IDS, input.tool)
  if (event.startsWith('tool_') && !tool) return null
  if (event.startsWith('smart_demo_') && !uuid(input.runId)) return null
  const clean: SmartEvent = {
    id, event, at,
    view: uuid(input.view),
    runId: uuid(input.runId),
    previousRunId: uuid(input.previousRunId),
    visit: whole(input.visit, 999),
    stage,
    stageIndex: stage ? STAGES.indexOf(stage) + 1 : undefined,
    previousStage: oneOf(STAGES, input.previousStage),
    nextStage: oneOf(STAGES, input.nextStage),
    transition: oneOf(TRANSITIONS, input.transition),
    closeReason: oneOf(CLOSE_REASONS, input.closeReason),
    substep: stage && typeof input.substep === 'string' && SUBSTEPS[stage].includes(input.substep) ? input.substep : undefined,
    interaction: predefinedId(input.interaction),
    entry: oneOf(ENTRIES, input.entry),
    scenario: oneOf(SCENARIOS, input.scenario),
    tool,
    item: predefinedId(input.item),
    count: whole(input.count, 99),
    added: input.added === true ? true : undefined,
    interactions: whole(input.interactions, 9999),
    stageInteractions: whole(input.stageInteractions, 9999),
  }
  for (const key of ['pageMs', 'elapsedMs', 'visibleMs', 'activeMs', 'autoplayMs', 'pausedMs', 'idleMs', 'stageElapsedMs', 'stageVisibleMs'] as const) {
    clean[key] = whole(input[key], DAY)
  }
  return Object.fromEntries(Object.entries(clean).filter(([, value]) => value !== undefined)) as unknown as SmartEvent
}

/**
 * When it happened, on our clock. The visitor's clock is only used for the distance between the event and the delivery,
 * so a phone set to the wrong date cannot move events to another day.
 */
export function occurredAt(at: number, sentAt: number, receivedAt: number): string {
  const age = Math.min(Math.max(sentAt - at, 0), DAY)
  return new Date(receivedAt - age).toISOString()
}
