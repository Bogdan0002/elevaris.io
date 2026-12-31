import type { MapUse, UsageMeter } from './types'

/**
 * Counts what this browser has asked the map provider for today. The provider has the last word: other browsers and
 * other keys are not in here. Numbers only, never an address or a position.
 */
const KEY = 'fence-map-use'
/** The Demo Key allows 100 a day for each API. Both maps belong to the same one. */
export const DAILY = { maps: 90, address: 90 }
const none: Record<MapUse, number> = { 'map-2d': 0, 'map-3d': 0, 'address-session': 0 }
type Store = Pick<Storage, 'getItem' | 'setItem'>

/** The provider's day starts at midnight in California. */
const dayOf = (now: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(now)

export function createMeter(store: Store, now = () => new Date()): UsageMeter {
  function today(): Record<MapUse, number> {
    try {
      const kept = JSON.parse(store.getItem(KEY) ?? 'null') as { day?: string; used?: Partial<Record<MapUse, number>> } | null
      return kept?.day === dayOf(now()) ? { ...none, ...kept.used } : { ...none }
    } catch { return { ...none } }
  }
  const left = (use: MapUse) => {
    const used = today()
    return Math.max(0, use === 'address-session' ? DAILY.address - used[use] : DAILY.maps - used['map-2d'] - used['map-3d'])
  }
  return {
    today, left,
    spend(use) {
      if (left(use) < 1) return false
      const used = today()
      try { store.setItem(KEY, JSON.stringify({ day: dayOf(now()), used: { ...used, [use]: used[use] + 1 } })) } catch { /* Private windows may refuse. The provider still counts. */ }
      return true
    },
  }
}