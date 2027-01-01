'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { STYLES } from '@/lib/fence/catalog'
import { finishOf, type FenceDesign } from '@/lib/fence/design'
import type { GeoPoint } from '@/lib/fence/geo'
import { cameraFor } from '@/lib/fence/map/camera'
import type { CameraId, GroundLine, GroundView, MapProvider, MapTrouble, PlacedModels, UsageMeter, WorldView } from '@/lib/fence/map/types'
import { placeAt, type Pose } from '@/lib/fence/placement'
import { alongRun, inward, wallsOf, type RouteReading, type XY } from '@/lib/fence/route'
import type { FenceModelMaker } from './scene/modules'
import t from './studio.module.css'
import g from './property.module.css'

export const TROUBLE: Record<MapTrouble, string> = {
  'no-key': 'No map key is set, so real properties can’t be shown. Everything else works.',
  refused: 'The map service refused the request. The key may be wrong, or today’s free requests are used up.',
  quota: 'Today’s free map requests are used up. They start again at midnight in California.',
  offline: 'The map service isn’t answering. Check your connection and try again.',
  'no-3d': 'The 3D map can’t run in this browser. The satellite map still works.',
}

const lineOf = (route: RouteReading, pose: Pose, design: FenceDesign): GroundLine => ({
  color: finishOf(design).swatch,
  walls: wallsOf(route).map(({ from, to }) => ({ from: placeAt(pose, from), to: placeAt(pose, to) })),
  gates: route.gates.map(({ run, fromFt, toFt }) => ({ from: placeAt(pose, alongRun(run, fromFt)), to: placeAt(pose, alongRun(run, toFt)) })),
})

/** A band along the fence, from `out` feet outside to `into` feet inside the yard. Openings are left out if asked. */
const bands = (route: RouteReading, pose: Pose, out: number, into: number, over: number, openings = false): XY[][] => route.runs.flatMap((run) => {
  const side = inward(run, route.outside)
  const at = (s: number, o: number) => { const p = alongRun(run, s); return placeAt(pose, { eastFt: p.eastFt + side.eastFt * o, northFt: p.northFt + side.northFt * o }) }
  const cuts = openings ? route.gates.filter((item) => item.run.id === run.id).sort((a, b) => a.fromFt - b.fromFt) : []
  const starts = [-over, ...cuts.map((item) => item.toFt)], ends = [...cuts.map((item) => item.fromFt), run.lengthFt + over]
  return starts.map((from, i) => [at(from, -out), at(ends[i], -out), at(ends[i], into), at(from, into)])
})

/** Seen through, so there is hardly a shadow at its foot. */
const airy = ({ style }: FenceDesign) => STYLES[style].privacy === 'open'

/** A small cross where the layout will start. */
const cross = (pose: Pose): GroundLine => ({ color: '#ffb648', gates: [], walls: [[3, 0], [0, 3]].map(([e, n]) => ({ from: { eastFt: pose.eastFt - e, northFt: pose.northFt - n }, to: { eastFt: pose.eastFt + e, northFt: pose.northFt + n } })) })
const nothing: GroundLine = { walls: [], gates: [], color: '#fff' }

interface Common { provider: MapProvider; meter: UsageMeter; origin: GeoPoint; route: RouteReading; pose: Pose; design: FenceDesign; onTap: (at: XY) => void; onFail: (why: MapTrouble) => void; /** Not put down yet. */ hidden: boolean; /** The first of the two taps, waiting for the second. */ mark: boolean }

/** The real property from straight above. Opened once per address and kept, because every opening counts. */
export function GroundMap({ provider, meter, origin, route, pose, design, onTap, onFail, hidden, mark, framed }: Common & { /** Changing it frames the fence again. */ framed: number }) {
  const box = useRef<HTMLDivElement>(null)
  const view = useRef<GroundView | null>(null)
  const [ready, setReady] = useState(false)
  const now = useRef({ route, pose, design, onTap, onFail })
  const line = mark ? cross(pose) : hidden ? nothing : lineOf(route, pose, design)
  const drawn = useRef(line)
  drawn.current = line
  now.current = { route, pose, design, onTap, onFail }
  const frame = () => { const { at, range } = cameraFor('satellite', now.current.route, now.current.pose, false); view.current?.look(at, range / 1.5) }

  useEffect(() => {
    let over = false
    const fail = (why: MapTrouble) => { if (!over) now.current.onFail(why) }
    // Development runs effects twice. A tick later, only one map is opened and counted.
    const start = window.setTimeout(() => {
    if (!meter.spend('map-2d')) return fail('quota')
    provider.ground(box.current!, origin, { ready: () => { if (!over) setReady(true) }, tap: (at) => now.current.onTap(at), fail }).then((made) => {
      if (over) return made.dispose()
      view.current = made
      made.show(drawn.current)
      frame()
    }).catch(() => fail('offline'))
    })
    return () => { over = true; clearTimeout(start); view.current?.dispose(); view.current = null }
    // One map per property.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, meter, origin])
  useEffect(() => { view.current?.show(drawn.current) }, [route, pose, design, hidden, mark])
  useEffect(() => { if (framed) frame() }, [framed])

  return <div className={t.view}><div ref={box} className={g.map} role="group" aria-label="Satellite map of the property with your fence" />{!ready && <p className={t.loading}>Loading the satellite map</p>}</div>
}

/** The real surroundings in 3D, drawn by the provider, with our own fence standing in them. */
export function WorldMap({ provider, meter, origin, route, pose, design, onTap, onFail, hidden, mark, camera, spin, move, open, clear, plain, onHeading, onSlow }: Common & {
  camera: CameraId
  /** Degrees to go around, for when a tree is in the way. */
  spin: number
  /** Counts up when the camera has to go, even to the view it already has. */
  move: number
  open: boolean
  clear: boolean
  /** Our pieces can't be shown or aren't wanted: a plain wall in their place. */
  plain: boolean
  onHeading: (read: () => number) => void
  /** The pieces couldn't be made here. */
  onSlow: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const view = useRef<WorldView | null>(null)
  const maker = useRef<FenceModelMaker | null>(null)
  const [there, setThere] = useState(false)
  const [ready, setReady] = useState(false)
  const [models, setModels] = useState<PlacedModels | null>(null)
  const upright = () => { const { clientWidth: w, clientHeight: h } = box.current!; return w < h * 0.75 }
  const wanted = () => {
    const to = cameraFor(camera, route, pose, upright())
    // Before the fence is put down, the place itself is what someone looks for.
    return hidden && camera === 'satellite' ? { ...to, at: pose, range: to.range * 1.9 } : { ...to, heading: (to.heading + spin) % 360 }
  }
  const now = useRef({ wanted, onTap, onFail, onHeading, onSlow })
  now.current = { wanted, onTap, onFail, onHeading, onSlow }

  useEffect(() => {
    let over = false
    const fail = (why: MapTrouble) => { if (!over) now.current.onFail(why) }
    const start = window.setTimeout(() => {
    if (!meter.spend('map-3d')) return fail('quota')
    provider.world(box.current!, origin, now.current.wanted(), { ready: () => { if (!over) setReady(true) }, tap: (at) => now.current.onTap(at), fail }).then((made) => {
      if (over) return made.dispose()
      view.current = made
      now.current.onHeading(() => made.heading())
      setThere(true)
    }).catch(() => fail('offline'))
    })
    return () => { over = true; clearTimeout(start); view.current?.dispose(); view.current = null; maker.current?.dispose(); maker.current = null }
    // One map per property.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, meter, origin])

  // The pieces depend on the design and the shape, never on where the fence stands. Moving it only moves them.
  useEffect(() => {
    if (plain) return
    let late = false
    const wait = window.setTimeout(async () => {
      try {
        const { createFenceModels } = await import('./scene/modules')
        if (late) return
        maker.current ??= createFenceModels({ light: Math.min(window.innerWidth, window.innerHeight) < 700 })
        const made = await maker.current.build(design, route, open ? 1 : 0)
        if (!late) setModels(made)
      } catch { if (!late) now.current.onSlow() }
    }, 120)
    return () => { late = true; clearTimeout(wait) }
  }, [design, route, open, plain])

  const placed = useMemo(() => models && { files: models.files, places: models.places.map((item) => ({ ...item, at: placeAt(pose, item.at), turn: item.turn + pose.turn })) }, [models, pose])
  useEffect(() => { if (there) view.current?.place(plain || hidden || mark || !placed ? { files: new Map(), places: [] } : placed) }, [there, placed, plain, hidden, mark])
  useEffect(() => { if (there) view.current?.outline(mark ? { ...cross(pose), heightFt: 0.4 } : plain && !hidden ? { ...lineOf(route, pose, design), heightFt: design.height } : { ...nothing, heightFt: 0 }) }, [there, plain, route, pose, design, hidden, mark])
  useEffect(() => { if (there) view.current?.shade(plain || hidden || mark ? [] : airy(design) ? bands(route, pose, 0.2, 0.35, 0, true) : bands(route, pose, 0.7, 1.5, 0, true)) }, [there, plain, route, pose, design, hidden, mark])
  useEffect(() => { if (there) view.current?.clear(clear && !hidden && !mark ? bands(route, pose, 2.5, 2.5, 1) : []) }, [there, clear, route, pose, hidden, mark])
  useEffect(() => { if (there) view.current?.fly(now.current.wanted(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1600) }, [there, camera, spin, move])

  return <div className={t.view}><div ref={box} className={g.map} role="group" aria-label="The property in 3D with your fence" />{!ready && <p className={t.loading}>Loading the neighborhood in 3D</p>}</div>
}

/** The provider's own address field. It has to stay as it comes. */
export function AddressBox({ provider, meter, onPick, onFail }: { provider: MapProvider; meter: UsageMeter; onPick: (at: GeoPoint) => void; onFail: (why: MapTrouble) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const now = useRef({ onPick, onFail })
  now.current = { onPick, onFail }
  useEffect(() => {
    if (!meter.left('address-session')) { now.current.onFail('quota'); return }
    return provider.search.mount(box.current!, {
      pick: (at) => { meter.spend('address-session'); now.current.onPick(at) },
      fail: (why) => now.current.onFail(why),
    })
  }, [provider, meter])
  return <div ref={box} className={g.address} />
}