'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Track } from '@/lib/fence/events'
import { localPlane, type GeoPoint } from '@/lib/fence/geo'
import { SAMPLE_PROPERTY, emptyProperty, type Lot, type LotAnswer, type Property, type Surroundings } from '@/lib/fence/property'
import type { XY } from '@/lib/fence/route'

export interface AddressMatch { id: string; line: string; city: string; zip: string; unit?: string; longitude: number; latitude: number }
export interface Credit { name: string; license?: string; url?: string }

/**
 * Which piece of land the plan is about. A real address lives here, in memory, and nowhere else: not in the address bar,
 * the browser's storage, the counting or a demo request.
 */
export type Place =
  | { is: 'sample' }
  | { is: 'looking'; address: string }
  /** Found something, and the homeowner says whether it is the right place. */
  | { is: 'check'; address: string; at: GeoPoint; answer: LotAnswer; property: Property; google?: boolean }
  | { is: 'mine'; address: string; at: GeoPoint; property: Property; lotStatus: LotAnswer['status']; google?: boolean }

export const addressLine = (match: AddressMatch) => [match.line, match.unit].filter(Boolean).join(', ')

async function ask<T>(path: string, body: unknown, signal: AbortSignal): Promise<{ status: number; data: T | null }> {
  const late = AbortSignal.timeout ? AbortSignal.timeout(14_000) : undefined
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: late && 'any' in AbortSignal ? AbortSignal.any([signal, late]) : signal, cache: 'no-store' })
  return { status: response.status, data: response.headers.get('content-type')?.includes('json') ? await response.json() as T : null }
}

const REASON = { none: 'none', road: 'road', outside: 'outside', unavailable: 'unavailable', limited: 'limited', unusual: 'several', several: 'several' } as const

export function useProperty(slug: string, track: Track) {
  const [place, setPlace] = useState<Place>({ is: 'sample' })
  const running = useRef<AbortController | null>(null)
  useEffect(() => () => running.current?.abort(), [])

  const look = useCallback(async (address: string, at: GeoPoint) => {
    running.current?.abort()
    const control = new AbortController()
    running.current = control
    setPlace({ is: 'looking', address })
    const started = performance.now()
    let answer: LotAnswer = { status: 'unavailable' }
    try {
      const { data } = await ask<LotAnswer>('/api/fence/lot', { slug, longitude: at.longitude, latitude: at.latitude }, control.signal)
      if (data && 'status' in data) answer = data
    } catch { /* Stays unavailable. The homeowner can still draw. */ }
    if (control.signal.aborted) return
    const lot = answer.status === 'found' ? answer.lot : null
    track('lookup_timed', { provider: 'lot', ms: performance.now() - started })
    if (lot) track('lot_found')
    else track('lot_unavailable', { reason: REASON[answer.status as keyof typeof REASON] ?? 'failed' })

    // House and ground are extras. The lot outline doesn't wait for them.
    setPlace({ is: 'check', address, at, answer, property: { ...emptyProperty, lot } })
    try {
      const { data } = await ask<Surroundings>('/api/fence/surroundings', { slug, longitude: at.longitude, latitude: at.latitude, ...(lot ? { lot: lot.ring.slice(0, 400) } : {}) }, control.signal)
      if (control.signal.aborted || !data || !('others' in data)) return
      setPlace((now) => (now.is === 'check' || now.is === 'mine') && now.at === at ? { ...now, property: { ...now.property, house: now.property.house ?? data.house, others: data.others, terrain: data.terrain } } : now)
    } catch { /* Unknown stays unknown. */ }
  }, [slug, track])

  return useMemo(() => ({
    place,
    property: place.is === 'check' || place.is === 'mine' ? place.property : SAMPLE_PROPERTY,
    pick: (match: AddressMatch) => { void look(addressLine(match), { longitude: match.longitude, latitude: match.latitude }) },
    /** Found by Google. Its position only moves the map. It must not be used to look up a lot, so there is no outline. */
    pickPlain(at: GeoPoint) { running.current?.abort(); setPlace({ is: 'check', address: 'The place you chose', at, answer: { status: 'none' }, property: emptyProperty, google: true }) },
    /** The pin stood in the wrong spot, like on the street or next door. */
    movePin(to: XY) {
      if ((place.is === 'check' || place.is === 'mine') && !place.google) void look(place.address, localPlane(place.at).toGeo(to))
    },
    choose(lot: Lot) { setPlace((now) => (now.is === 'check' ? { ...now, answer: { status: 'found', lot }, property: { ...now.property, lot } } : now)) },
    confirm() {
      if (place.is !== 'check') return
      track('property_confirmed')
      setPlace({ is: 'mine', address: place.address, at: place.at, property: place.property, lotStatus: place.answer.status, google: place.google })
    },
    setStreet(street: number | null) { setPlace((now) => (now.is === 'mine' ? { ...now, property: { ...now.property, street } } : now)) },
    /** A house the homeowner placed by hand, or null for none. */
    setHouse(house: Property['house']) { setPlace((now) => (now.is === 'mine' ? { ...now, property: { ...now.property, house } } : now)) },
    sample() { running.current?.abort(); setPlace({ is: 'sample' }) },
  }), [place, look, track])
}
export type PropertyControl = ReturnType<typeof useProperty>
