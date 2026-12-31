'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { finishOf, type FenceDesign } from '@/lib/fence/design'
import type { Track } from '@/lib/fence/events'
import { localPlane, type GeoPoint } from '@/lib/fence/geo'
import { wallsOf, type RouteReading } from '@/lib/fence/route'
import { loadMaps, refused } from './GoogleGround'
import t from './studio.module.css'

const METERS = 0.3048

/**
 * Google's own 3D picture of the neighborhood, with the line as a plain wall and the gates left open. An extra look at
 * where things stand, nothing more: boards, gates and slopes belong to our own view. Nothing is read from Google's
 * picture or kept. It only opens when asked for, because every opening is paid.
 */
export function GoogleAround({ mapKey, origin, seaM, route, design, onClose, onFail, track }: {
  mapKey: string
  origin: GeoPoint
  /** The ground here, in meters above the sea. */
  seaM: number
  route: RouteReading
  design: FenceDesign
  onClose: () => void
  onFail: () => void
  track: Track
}) {
  const box = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  const now = useRef({ route, design, onFail })
  now.current = { route, design, onFail }

  useEffect(() => {
    let over = false
    const fail = () => { if (!over) { over = true; now.current.onFail() } }
    const late = window.setTimeout(fail, 20_000)
    const started = performance.now()
    const element = box.current!
    refused.add(fail)
    loadMaps(mapKey).then((maps) => maps.importLibrary('maps3d')).then(({ Map3DElement, Polyline3DElement }) => {
      if (over) return
      const { route: line, design: look } = now.current
      const plane = localPlane(origin)
      const [east, north] = [line.points.map((item) => item.point.eastFt), line.points.map((item) => item.point.northFt)]
      const [w, e, s, n] = [Math.min(...east), Math.max(...east), Math.min(...north), Math.max(...north)]
      const center = plane.toGeo({ eastFt: (w + e) / 2, northFt: (s + n) / 2 })
      const map = new Map3DElement({
        mode: 'SATELLITE', center: { lat: center.latitude, lng: center.longitude, altitude: seaM + 2 },
        range: Math.max(70, Math.hypot(e - w, n - s) * METERS * 2.4), tilt: 58, heading: 20, gestureHandling: 'GREEDY',
      })
      for (const wall of wallsOf(line)) map.append(new Polyline3DElement({
        path: [wall.from, wall.to].map((at) => { const { latitude: lat, longitude: lng } = plane.toGeo(at); return { lat, lng, altitude: look.height * METERS } }),
        altitudeMode: 'RELATIVE_TO_GROUND', extruded: true, strokeColor: finishOf(look).swatch, strokeWidth: 6, outerColor: '#0c302a', outerWidth: 0.35, drawsOccludedSegments: true,
      }))
      map.addEventListener('gmp-error', fail)
      map.addEventListener('gmp-steadychange', (event) => {
        if (over || !(event as Event & { isSteady?: boolean }).isSteady) return
        clearTimeout(late)
        setSeen((before) => { if (!before) track('lookup_timed', { provider: 'google-3d', ms: performance.now() - started }); return true })
      })
      element.replaceChildren(map)
      track('provider_used', { provider: 'google-3d' })
    }).catch(fail)
    // Out of the page it gives its graphics memory back, so our own view has room again.
    return () => { over = true; clearTimeout(late); refused.delete(fail); element.replaceChildren() }
  }, [mapKey, origin, seaM, track])

  return (
    <div className={t.view} data-around>
      <div ref={box} className={t.around} role="group" aria-label="The neighborhood in 3D, by Google, with your fence line" />
      {!seen && <p className={t.loading}>Loading the surroundings</p>}
      <button type="button" className={`${t.chip} ${t.whereChip}`} onClick={onClose}><ArrowLeft size={16} aria-hidden /> Back to my fence</button>
      <p className={t.aroundNote}>Overview only. The picture is from Google and may be older. Your fence is a plain wall here and can sit a little off.</p>
    </div>
  )
}
