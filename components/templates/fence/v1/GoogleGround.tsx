'use client'

import { useEffect, useRef, useState } from 'react'
import type { Track } from '@/lib/fence/events'
import { localPlane, scaleForZoom, zoomForScale, type GeoPoint } from '@/lib/fence/geo'
import type { PlanView } from '@/lib/fence/view'
import s from './fence.module.css'
import p from './plan.module.css'
import t from './studio.module.css'

/* Only what is used here, so the project needs no extra types for a script that comes from Google. */
interface GoogleMap { moveCamera(camera: { center: { lat: number; lng: number }; zoom: number }): void; getZoom(): number | undefined }
interface Maps {
  importLibrary(name: 'maps'): Promise<{ Map: new (box: HTMLElement, options: Record<string, unknown>) => GoogleMap }>
  importLibrary(name: 'maps3d'): Promise<{ Map3DElement: new (options: Record<string, unknown>) => HTMLElement; Polyline3DElement: new (options: Record<string, unknown>) => HTMLElement }>
  importLibrary(name: 'places'): Promise<{ BasicPlaceAutocompleteElement: new (options: Record<string, unknown>) => HTMLElement }>
  event: { addListenerOnce(map: GoogleMap, name: string, done: () => void): void }
}
type Page = Window & { google?: { maps?: Maps }; __fenceMaps?: () => void; gm_authFailure?: () => void }

let loading: Promise<Maps> | null = null
export const refused = new Set<() => void>()

/** Loads Google's script once per page, and only when someone asked for a real place. */
export function loadMaps(key: string): Promise<Maps> {
  loading ??= new Promise<Maps>((resolve, reject) => {
    const page = window as Page
    // Google calls this for a wrong key, a website that is not on its list, or an account without billing.
    page.gm_authFailure = () => refused.forEach((tell) => tell())
    page.__fenceMaps = () => (page.google?.maps ? resolve(page.google.maps) : reject(new Error('no maps')))
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?${new URLSearchParams({ key, v: 'weekly', loading: 'async', language: 'en', region: 'US', callback: '__fenceMaps' })}`
    script.async = true
    script.onerror = () => { loading = null; script.remove(); reject(new Error('not loaded')) }
    document.head.append(script)
  })
  return loading
}

/**
 * Google's own satellite map behind the drawing. It never takes a touch: PlanMap moves the view and this follows, so the
 * line and the ground can't drift apart. Nothing is read from the picture, copied or kept. `origin` stays the same for as
 * long as a property is open.
 */
export function GoogleGround({ mapKey, origin, view, onLimit, onFail, track }: {
  mapKey: string
  origin: GeoPoint
  view: PlanView
  /** Google has no sharper picture here. The drawing then stops at the same size. */
  onLimit: (scale: number) => void
  onFail: () => void
  track: Track
}) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<GoogleMap | null>(null)
  const now = useRef({ view, onFail, onLimit })
  now.current = { view, onFail, onLimit }
  const [seen, setSeen] = useState(false)
  const { latitude, longitude } = origin

  const follow = () => {
    if (!map.current) return
    const { view: at } = now.current
    const center = localPlane({ latitude, longitude }).toGeo(at)
    // Google counts in tiles of 256 pixels, zoomForScale in 512.
    const zoom = zoomForScale(at.scale, latitude) + 1
    map.current.moveCamera({ center: { lat: center.latitude, lng: center.longitude }, zoom })
    const got = map.current.getZoom()
    if (got !== undefined && got < zoom - 0.01) now.current.onLimit(scaleForZoom(got - 1, latitude))
  }

  useEffect(() => {
    let over = false
    const fail = () => { if (!over) { over = true; now.current.onFail() } }
    const late = window.setTimeout(fail, 12_000)
    const started = performance.now()
    refused.add(fail)
    loadMaps(mapKey).then(async (maps) => {
      const { Map } = await maps.importLibrary('maps')
      if (over || !box.current) return
      const { view: at } = now.current
      const center = localPlane({ latitude, longitude }).toGeo(at)
      const made = new Map(box.current, {
        center: { lat: center.latitude, lng: center.longitude }, zoom: zoomForScale(at.scale, latitude) + 1, mapTypeId: 'satellite',
        disableDefaultUI: true, gestureHandling: 'none', keyboardShortcuts: false, clickableIcons: false, isFractionalZoomEnabled: true, tilt: 0, backgroundColor: '#6f7f5d',
      })
      map.current = made
      track('provider_used', { provider: 'google-map' })
      maps.event.addListenerOnce(made, 'tilesloaded', () => {
        clearTimeout(late)
        if (over) return
        setSeen(true)
        follow()
        track('lookup_timed', { provider: 'google-map', ms: performance.now() - started })
      })
    }).catch(fail)
    return () => { over = true; clearTimeout(late); refused.delete(fail); map.current = null }
    // One map per property. The view follows below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapKey, latitude, longitude])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(follow, [view, latitude, longitude])

  return <div className={p.live} data-seen={seen || undefined}><div ref={box} className={p.liveMap} /></div>
}

/** West, south, east, north of Hillsborough County, roughly. Only a wish, other places are found too. */
const NEAR = { west: -82.65, south: 27.57, east: -82.05, north: 28.18 }

/**
 * Google's own address search, for places the county doesn't cover. Its answer only moves the map. It is never used to
 * look up a lot, which Google doesn't allow, and only the place's position leaves Google's own elements.
 */
export function GoogleSearch({ mapKey, onPick, track }: { mapKey: string; onPick: (at: GeoPoint) => void; track: Track }) {
  const field = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'broken'>('loading')
  const [at, setAt] = useState<GeoPoint | null>(null)

  useEffect(() => {
    let over = false
    const fail = () => { if (!over) setState('broken') }
    const late = window.setTimeout(fail, 12_000)
    refused.add(fail)
    loadMaps(mapKey).then((maps) => maps.importLibrary('places')).then(({ BasicPlaceAutocompleteElement }) => {
      if (over || !field.current) return
      clearTimeout(late)
      const search = new BasicPlaceAutocompleteElement({ includedRegionCodes: ['us'], locationBias: NEAR })
      search.setAttribute('aria-label', 'Search US addresses with Google')
      search.addEventListener('gmp-select', (event) => {
        const id = (event as Event & { place?: { id?: string } }).place?.id
        if (!id || !card.current) return
        track('provider_used', { provider: 'google-search' })
        setAt(null)
        // An older choice that answers late has nowhere to go once its card is gone.
        const details = document.createElement('gmp-place-details-compact') as HTMLElement & { place?: { location?: { lat(): number; lng(): number } } }
        const wanted = document.createElement('gmp-place-details-place-request') as HTMLElement & { place?: string }
        wanted.place = id
        const parts = document.createElement('gmp-place-content-config')
        parts.append(document.createElement('gmp-place-address'))
        details.append(wanted, parts)
        details.addEventListener('gmp-load', () => {
          const spot = details.place?.location
          if (!over && details.isConnected && spot) setAt({ latitude: spot.lat(), longitude: spot.lng() })
        })
        details.addEventListener('gmp-error', () => { if (details.isConnected) fail() })
        card.current.replaceChildren(details)
      })
      field.current.replaceChildren(search)
      setState('ready')
    }).catch(fail)
    return () => { over = true; clearTimeout(late); refused.delete(fail) }
  }, [mapKey, track])

  return (
    <div className={t.google}>
      {state === 'loading' && <p>Opening Google’s search</p>}
      {state === 'broken' && <p>Google’s search isn’t available right now. You can keep going in the sample yard.</p>}
      <div ref={field} hidden={state === 'broken'} />
      <div ref={card} hidden={state === 'broken'} />
      {at && state === 'ready' && <button type="button" className={s.button} data-small onClick={() => onPick(at)}>Use this place</button>}
      {state !== 'broken' && <p>Google receives what you type here.</p>}
    </div>
  )
}