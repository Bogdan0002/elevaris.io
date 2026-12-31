/**
 * What we count, in one list for the browser, the server and Ops. Only the words below and plain numbers are ever
 * stored: no address, no coordinates, no typed text, no link and no contact details.
 */
export const FENCE_EVENTS = [
  'homepage_viewed', 'designer_started', 'first_change', 'material_selected', 'view_changed', 'gate_added',
  'address_search_started', 'property_confirmed', 'lot_found', 'lot_unavailable', 'suggestion_accepted', 'suggestion_edited',
  'map_skipped', 'drawing_started', 'drawing_completed', 'scene_ready', 'scene_fallback', 'share_created',
  'landing_viewed', 'planner_started', 'layout_confirmed', 'layout_skipped', 'phone_clicked', 'main_site_clicked',
  'request_started', 'validation_issue', 'submit_succeeded', 'submit_failed', 'installer_preview_viewed',
  // How long lookups take and what a provider gets called for. Kept apart from what people do.
  'lookup_timed', 'provider_used',
  // Only the server writes these.
  'crm_delivered', 'crm_failed',
] as const
export type FenceEvent = (typeof FENCE_EVENTS)[number]
export const SERVER_EVENTS: readonly FenceEvent[] = ['crm_delivered', 'crm_failed', 'submit_succeeded']

/** These can happen many times in a visit. All others count once per session. */
export const REPEATING_EVENTS: readonly FenceEvent[] = ['material_selected', 'view_changed', 'gate_added', 'validation_issue', 'submit_failed', 'lookup_timed', 'provider_used', 'crm_failed', 'share_created']

/** Allowed words per detail. Anything else is dropped, in the browser and again on the server. */
export const FENCE_DETAILS = {
  entry: ['home', 'designer', 'planner', 'shared', 'embed', 'landing'],
  path: ['design', 'quick'],
  place: ['studio', 'yard', 'yard-3d', 'home'],
  view: ['front', 'back', 'gate', 'start', 'privacy', 'aerial', 'eye', 'walk', 'dusk'],
  gate: ['walk', 'double', 'slide'],
  reason: ['no-webgl', 'context-lost', 'timeout', 'failed', 'none', 'several', 'outside', 'road', 'unavailable', 'limited', 'no-key', 'rejected', 'offline', 'server', 'invalid'],
  issue: ['first-name', 'zip', 'email', 'phone', 'length', 'plan'],
  choice: ['backyard', 'back', 'sides', 'own'],
  provider: ['google-map', 'google-search', 'google-3d', 'lot', 'building', 'terrain'],
  length: ['drawn', 'entered', 'needs-measuring', 'not-given'],
} as const
import type { Source } from './source'

export type FenceDetails = { [K in keyof typeof FENCE_DETAILS]?: (typeof FENCE_DETAILS)[K][number] } & {
  /** Where the visit came from. The words are checked in lib/fence/source.ts. */
  source?: Source
  page?: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  utm_content?: string
  /** Catalog ids. Checked against the catalog, not against the lists above. */
  style?: string
  finish?: string
  height?: number
  /** Milliseconds, at most ten minutes. */
  ms?: number
}

/** After this long without an event, the next one starts a new visit. Ops explains it with the same number. */
export const SESSION_MINUTES = 30

export type Track = (event: FenceEvent, details?: FenceDetails) => void
