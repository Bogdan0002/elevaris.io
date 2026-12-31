'use client'

import { useEffect, useRef } from 'react'
import type { Map as MapboxMap } from 'mapbox-gl'
import { localPlane, zoomForScale, type GeoPoint } from '@/lib/fence/geo'
import type { PlanView } from '@/lib/fence/view'
import p from './planner.module.css'

/**
 * Satellite picture behind the drawing. It never takes a touch itself: PlanMap moves the view and this follows it,
 * so the line and the ground can't drift apart. North up, no tilt. `origin` is fixed for as long as a property is open.
 */
export function LiveMap({ token, origin, view, onFail }: { token: string; origin: GeoPoint; view: PlanView; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<MapboxMap | null>(null)
  const now = useRef({ view, onFail })
  now.current = { view, onFail }
  const plane = useRef(localPlane(origin))

  const camera = (at: PlanView) => {
    const { longitude, latitude } = plane.current.toGeo(at)
    return { center: [longitude, latitude] as [number, number], zoom: zoomForScale(at.scale, latitude), bearing: 0, pitch: 0 }
  }

  useEffect(() => {
    let stopped = false
    let shown = false
    const fail = () => { if (!stopped) { stopped = true; now.current.onFail() } }
    const late = window.setTimeout(() => { if (!shown) fail() }, 12000)
    // @ts-expect-error The stylesheet has no types.
    Promise.all([import('mapbox-gl'), import('mapbox-gl/dist/mapbox-gl.css')])
      .then(([{ default: mapbox }]) => {
        if (stopped) return
        const made = new mapbox.Map({
          accessToken: token, container: box.current!, style: 'mapbox://styles/mapbox/satellite-v9', projection: 'mercator',
          interactive: false, attributionControl: true, performanceMetricsCollection: false, fadeDuration: 0, maxZoom: 24, ...camera(now.current.view),
        })
        map.current = made
        let tiles = 0
        made.on('data', (event) => { if ('tile' in event && (event.tile as { state?: string } | undefined)?.state === 'loaded') tiles++ })
        // One missing tile is no reason to give up. No picture at all is.
        made.once('idle', () => (tiles ? (shown = true) : fail()))
        made.on('error', ({ error }) => { if (!shown && [401, 403, 404, 429].includes((error as { status?: number }).status ?? 0)) fail() })
      })
      .catch(fail)
    return () => {
      stopped = true
      clearTimeout(late)
      map.current?.remove()
      map.current = null
    }
    // One map per property. The view follows below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  useEffect(() => {
    map.current?.resize()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.width, view.height])
  useEffect(() => {
    map.current?.jumpTo(camera(view))
  }, [view])

  return <div ref={box} className={p.live} />
}
