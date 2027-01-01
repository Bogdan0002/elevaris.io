'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { Maximize, Minus, Plus } from 'lucide-react'
import type { ProjectAction } from '@/lib/fence/project'
import type { Property } from '@/lib/fence/property'
import { alongRun, distanceFt, feet, gateSwings, movePoint, moveRun, nearestOnRun, placeGate, readRoute, slidePath, straighten, type RouteReading, type Run, type Sketch, type XY } from '@/lib/fence/route'
import type { LotStretch } from '@/lib/fence/suggest'
import { aroundPoints, fitBlock, keepInside, panBy, scaleBar, toScreen, toYard, zoomAt, type PlanView } from '@/lib/fence/view'
import { YARD, YARD_IMAGE, YARD_IMAGE_SMALL } from '@/lib/fence/yard'
import p from './plan.module.css'

export type Selection = { kind: 'point' | 'run' | 'gate'; id: string } | null
type Drag = { kind: 'point'; id: string; at: XY } | { kind: 'gate'; id: string; run: string; centerFt: number } | { kind: 'run'; id: string; by: XY }

/** What a finger has to miss by before something else is meant. */
const GRAB = 26

/**
 * The yard from above. A short tap adds a corner, dragging a corner moves it, dragging anything else moves the view,
 * and two fingers zoom and pan. A pinch never leaves a corner behind. Everything is kept in feet; pixels only exist
 * between here and the screen.
 */
export function PlanMap({ sketch, property, mode, placing, selected, straight, view, onView, onSelect, onAct, onSay, onSpot, fitKey, background, sides, loose = false }: {
  sketch: Sketch
  property: Property
  /** `draw`: taps add corners. `move`: taps select. `pin`: the next tap marks the house. `sides`: taps choose sides of the lot. `look`: nothing changes. */
  mode: 'draw' | 'move' | 'pin' | 'sides' | 'look'
  /** The next tap on a run puts this gate there. */
  placing: string | null
  selected: Selection
  straight: boolean
  view: PlanView | null
  onView: (view: PlanView) => void
  onSelect: (selected: Selection) => void
  onAct: (action: ProjectAction) => void
  onSay: (text: string) => void
  onSpot?: (at: XY) => void
  /** Changing it frames the whole line. */
  fitKey: number
  /** A real map behind the drawing. It only follows the view. */
  background?: (view: PlanView) => ReactNode
  /** A layout with a direction of its own, so up is not north. */
  loose?: boolean
  sides?: { all: LotStretch[]; picked: number[]; onPick: (index: number) => void }
}) {
  const box = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [finger, setFinger] = useState<{ x: number; y: number } | null>(null)
  const [hover, setHover] = useState<XY | null>(null)
  const [aiming, setAiming] = useState(false)
  const drawing = mode === 'draw' && !sketch.closed
  const live = useRef({ view, sketch, drag, property })
  live.current = { view, sketch, drag, property }
  /** Letting go counts from where the finger was last, also when a slow phone has not drawn that yet. */
  const hold = (next: Drag | null) => { live.current.drag = next; setDrag(next) }
  const bounds = property.kind === 'sample' ? YARD.picture : null
  // Framed by us. From the first touch on, the visitor decides what is in view.
  const framed = useRef(true)
  const frame = (size: { width: number; height: number }) => {
    const { sketch: at, property: land } = live.current
    const small = size.width < 560
    const room = small ? { x: 44, top: 74, bottom: 56 } : { x: 76, top: 84, bottom: 74 }
    if (at.points.length > 1) return fitBlock(size, aroundPoints(at.points), bounds, room)
    if (land.kind === 'real') {
      if (land.lot) return fitBlock(size, aroundPoints(land.lot.ring), null, room)
      // Room for a yard around the house, because that is what gets drawn.
      const near = land.house && aroundPoints(land.house.ring)
      return near ? fitBlock(size, { west: near.west - 45, east: near.east + 45, south: near.south - 45, north: near.north + 45 }, null, { x: 4, top: 4, bottom: 4 }) : fitBlock(size, { west: -70, east: 70, south: -70, north: 70 }, null, { x: 4, top: 4, bottom: 4 })
    }
    return fitBlock(size, YARD.view, bounds, { x: 4, top: 4, bottom: 4 })
  }

  const shown = drag?.kind === 'point' ? movePoint(sketch, drag.id, drag.at) : drag?.kind === 'gate' ? placeGate(sketch, drag.id, drag.run, drag.centerFt) : drag?.kind === 'run' ? moveRun(sketch, drag.id, drag.by) : sketch
  const route = readRoute(shown)

  // ---- Size ----
  const setView = useRef(onView)
  setView.current = onView
  useEffect(() => {
    const element = box.current!
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element
      if (!width || !height) return
      const { view: now } = live.current
      if (now && now.width === width && now.height === height) return
      // The same spot stays in the middle when the phone turns or the sheet opens.
      setView.current(now && !framed.current ? keepInside({ ...now, width, height }, bounds) : frame({ width, height }))
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(element)
    return () => watcher.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bounds])
  useEffect(() => {
    const { clientWidth: width, clientHeight: height } = box.current!
    if (!width || !height) return
    framed.current = true
    setView.current(frame({ width, height }))
    // Only when asked, or when there is other land to look at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, property.lot, property.kind])

  // React listens to wheel passively, and the page must not scroll away under the map.
  useEffect(() => {
    const element = box.current!
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      framed.current = false
      const { view: now } = live.current
      const { left, top } = element.getBoundingClientRect()
      if (now) setView.current(zoomAt(now, Math.exp(-Math.max(-140, Math.min(140, event.deltaY)) * (event.ctrlKey ? 0.009 : 0.0016)), event.clientX - left, event.clientY - top, bounds))
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [bounds])

  // ---- Fingers ----
  type Grabbed = { kind: 'point'; id: string; offset: XY } | { kind: 'gate'; id: string; run: Run } | { kind: 'run'; id: string; start: XY } | null
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<null | { from: { x: number; y: number }; grabbed: Grabbed; moved: boolean; many: boolean; touch: boolean }>(null)

  const local = (event: { clientX: number; clientY: number }) => {
    const { left, top } = box.current!.getBoundingClientRect()
    return { x: event.clientX - left, y: event.clientY - top }
  }
  const inside = (at: XY): XY => (bounds ? { eastFt: Math.min(bounds.east - 3, Math.max(bounds.west + 3, at.eastFt)), northFt: Math.min(bounds.north - 3, Math.max(bounds.south + 3, at.northFt)) } : at)

  function pointAt(x: number, y: number) {
    let best: { id: string; gap: number } | null = null
    for (const point of sketch.points) {
      const [px, py] = toScreen(view!, point)
      const gap = Math.hypot(px - x, py - y)
      if (gap < GRAB && (!best || gap < best.gap)) best = { id: point.id, gap }
    }
    return best?.id ?? null
  }
  function runAt(x: number, y: number, reach: number): { run: Run; alongFt: number } | null {
    const at = toYard(view!, x, y)
    let best: { run: Run; alongFt: number; away: number } | null = null
    for (const run of route.runs) {
      const { alongFt, awayFt } = nearestOnRun(run.from, run.to, at)
      if (awayFt * view!.scale < reach && (!best || awayFt < best.away)) best = { run, alongFt, away: awayFt }
    }
    return best
  }
  function gateAt(x: number, y: number) {
    return route.gates.find(({ run, centerFt, gate }) => {
      const [gx, gy] = toScreen(view!, alongRun(run, centerFt))
      return Math.hypot(gx - x, gy - y) < Math.max(GRAB, (view!.scale * gate.widthFt) / 2)
    }) ?? null
  }
  function sideAt(x: number, y: number) {
    const at = toYard(view!, x, y)
    let best: { index: number; away: number } | null = null
    for (const side of sides?.all ?? []) for (let i = 0; i < side.points.length - 1; i++) {
      const away = nearestOnRun(side.points[i], side.points[i + 1], at).awayFt
      if (away * view!.scale < 34 && (!best || away < best.away)) best = { index: side.index, away }
    }
    return best?.index ?? null
  }
  function lineUp(at: XY, id: string | null): XY {
    if (!straight) return inside(at)
    const { points } = sketch
    const index = id ? points.findIndex((point) => point.id === id) : points.length
    const beside = [points[index - 1] ?? (sketch.closed ? points[points.length - 1] : undefined), id ? points[index + 1] ?? (sketch.closed ? points[0] : undefined) : undefined].filter((point) => point !== undefined)
    return inside(straighten(beside, at, 12 / view!.scale))
  }

  function down(event: ReactPointerEvent) {
    if (!view || (event.pointerType === 'mouse' && event.button !== 0)) return
    // Our own buttons, and the links a map provider asks for.
    if ((event.target as HTMLElement).closest('[data-control], a, summary')) return
    const at = local(event)
    if (drawing) framed.current = false
    box.current!.setPointerCapture(event.pointerId)
    fingers.current.set(event.pointerId, at)
    if (fingers.current.size > 1) {
      // A second finger means zooming. Whatever the first one had started is dropped.
      if (gesture.current) gesture.current.many = true
      hold(null)
      setFinger(null)
      setHover(null)
      return
    }
    let grabbed: Grabbed = null
    if ((mode === 'draw' || mode === 'move') && !placing) {
      const under = toYard(view, at.x, at.y)
      const point = sketch.points.find((item) => item.id === pointAt(at.x, at.y))
      const gate = gateAt(at.x, at.y)
      const run = selected?.kind === 'run' ? runAt(at.x, at.y, 22) : null
      if (point) grabbed = { kind: 'point', id: point.id, offset: { eastFt: point.eastFt - under.eastFt, northFt: point.northFt - under.northFt } }
      else if (gate) grabbed = { kind: 'gate', id: gate.gate.id, run: gate.run }
      // Only a run that is already chosen moves as a whole, so nobody shifts one by accident while looking around.
      else if (run && run.run.id === selected?.id) grabbed = { kind: 'run', id: run.run.id, start: under }
    }
    gesture.current = { from: at, grabbed, moved: false, many: false, touch: event.pointerType !== 'mouse' }
  }

  function move(event: ReactPointerEvent) {
    if (!view) return
    const at = local(event)
    const last = fingers.current.get(event.pointerId)
    if (!last) {
      if (event.pointerType === 'mouse') {
        setAiming(false)
        setHover(!drawing || (event.target as HTMLElement).closest('[data-control]') ? null : lineUp(toYard(view, at.x, at.y), null))
      }
      return
    }
    const now = gesture.current
    if (!now) return
    if (fingers.current.size === 2) {
      const [other] = Array.from(fingers.current).filter(([id]) => id !== event.pointerId).map(([, spot]) => spot)
      const before = Math.hypot(last.x - other.x, last.y - other.y)
      const after = Math.hypot(at.x - other.x, at.y - other.y)
      const middle = { x: (at.x + other.x) / 2, y: (at.y + other.y) / 2 }
      fingers.current.set(event.pointerId, at)
      framed.current = false
      const moved = panBy(live.current.view!, (at.x - last.x) / 2, (at.y - last.y) / 2, bounds)
      const next = before > 10 && after > 10 ? zoomAt(moved, after / before, middle.x, middle.y, bounds) : moved
      live.current.view = next
      onView(next)
      return
    }
    fingers.current.set(event.pointerId, at)
    if (now.many) return
    if (!now.moved) {
      if (Math.hypot(at.x - now.from.x, at.y - now.from.y) < (now.touch ? 9 : 4)) return
      now.moved = true
      setHover(null)
      if (now.grabbed && now.grabbed.kind !== 'run') onSelect({ kind: now.grabbed.kind, id: now.grabbed.id })
    }
    const under = toYard(live.current.view!, at.x, at.y)
    const { grabbed } = now
    if (grabbed && now.touch) setFinger(at)
    if (grabbed?.kind === 'point') hold({ kind: 'point', id: grabbed.id, at: lineUp({ eastFt: under.eastFt + grabbed.offset.eastFt, northFt: under.northFt + grabbed.offset.northFt }, grabbed.id) })
    else if (grabbed?.kind === 'gate') hold({ kind: 'gate', id: grabbed.id, run: grabbed.run.id, centerFt: nearestOnRun(grabbed.run.from, grabbed.run.to, under).alongFt })
    else if (grabbed?.kind === 'run') hold({ kind: 'run', id: grabbed.id, by: { eastFt: under.eastFt - grabbed.start.eastFt, northFt: under.northFt - grabbed.start.northFt } })
    else {
      framed.current = false
      const next = panBy(live.current.view!, at.x - last.x, at.y - last.y, bounds)
      live.current.view = next
      onView(next)
    }
  }

  function up(event: ReactPointerEvent) {
    if (!fingers.current.delete(event.pointerId)) return
    const now = gesture.current
    if (fingers.current.size) return
    gesture.current = null
    const moving = live.current.drag
    hold(null)
    setFinger(null)
    if (!now || now.many || event.type === 'pointercancel') return
    if (now.moved) {
      if (moving?.kind === 'point') onAct({ type: 'move', id: moving.id, to: moving.at })
      if (moving?.kind === 'gate') onAct({ type: 'gate-place', id: moving.id, run: moving.run, centerFt: moving.centerFt })
      if (moving?.kind === 'run') onAct({ type: 'move-run', run: moving.id, by: moving.by })
      return
    }
    tap(now.from.x, now.from.y)
  }

  function tap(x: number, y: number) {
    if (mode === 'look') return onSay('This is only for looking. Switch to the plan to change the line.')
    if (mode === 'pin') return onSpot?.(toYard(view!, x, y))
    if (mode === 'sides') {
      const side = sideAt(x, y)
      return side === null ? onSay('Tap one of the lines around the lot.') : sides?.onPick(side)
    }
    if (placing) {
      const hit = runAt(x, y, 36)
      if (!hit) return onSay('Tap the fence line where the gate should go.')
      return onAct({ type: 'gate-place', id: placing, run: hit.run.id, centerFt: hit.alongFt })
    }
    const id = pointAt(x, y)
    if (id) return onSelect({ kind: 'point', id })
    const gate = gateAt(x, y)
    if (gate) return onSelect({ kind: 'gate', id: gate.gate.id })
    const hit = runAt(x, y, drawing ? 11 : 22)
    if (hit) return onSelect({ kind: 'run', id: hit.run.id })
    if (drawing) return add(lineUp(toYard(view!, x, y), null))
    onSelect(null)
  }
  function add(at: XY) {
    const last = sketch.points[sketch.points.length - 1]
    if (last && distanceFt(last, at) < 2) return onSay('That is less than 2 ft from the last corner. Tap a little further away.')
    onAct({ type: 'add', at })
  }

  // ---- Keyboard: a crosshair instead of a finger ----
  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== box.current || !view) return
    const step = event.shiftKey ? 10 : 2
    const turns: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    const start = hover && aiming ? hover : sketch.points[sketch.points.length - 1] ?? { eastFt: Math.round(view.eastFt), northFt: Math.round(view.northFt) }
    if (turns[event.key]) {
      const next = inside({ eastFt: start.eastFt + turns[event.key][0], northFt: start.northFt + turns[event.key][1] })
      setAiming(true)
      setHover(next)
      const [x, y] = toScreen(view, next)
      if (x < 30 || y < 30 || x > view.width - 30 || y > view.height - 30) onView(keepInside({ ...view, eastFt: next.eastFt, northFt: next.northFt }, bounds))
    } else if ((event.key === 'Enter' || event.key === ' ') && (drawing || mode === 'pin')) {
      if (!hover || !aiming) { setAiming(true); setHover(start) }
      else if (mode === 'pin') onSpot?.(hover)
      else add(hover)
    } else if (event.key === '+' || event.key === '=') zoom(1.35)
    else if (event.key === '-') zoom(1 / 1.35)
    else return
    event.preventDefault()
  }
  function pointKey(event: KeyboardEvent, id: string) {
    const point = sketch.points.find((item) => item.id === id)
    if (!point || mode === 'look') return
    const step = event.shiftKey ? 5 : 1
    const turns: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    if (turns[event.key]) onAct({ type: 'move', id, to: inside({ eastFt: point.eastFt + turns[event.key][0], northFt: point.northFt + turns[event.key][1] }) })
    else if (event.key === 'Delete' || event.key === 'Backspace') onAct({ type: 'remove', id })
    else if (event.key === 'Escape') onSelect(null)
    else return
    event.preventDefault()
    event.stopPropagation()
  }

  const zoom = (factor: number) => {
    framed.current = false
    if (view) onView(zoomAt(view, factor, view.width / 2, view.height / 2, bounds))
  }
  const fit = () => {
    framed.current = true
    if (view) onView(frame(view))
  }

  const bar = view && scaleBar(view.scale, view.width < 560 ? 80 : 110)
  const loupe = drag && finger && view && (() => {
    const at = drag.kind === 'point' ? drag.at : toYard(view, finger.x, finger.y)
    // Above the finger, or beside it near the top edge.
    const high = finger.y > 170
    const left = Math.min(view.width - 66, Math.max(66, high ? finger.x : finger.x + (finger.x > view.width / 2 ? -116 : 116)))
    return { view: { eastFt: at.eastFt, northFt: at.northFt, scale: Math.min(34, view.scale * 2.1), width: 124, height: 124 }, left: left - 62, top: high ? finger.y - 156 : Math.max(8, finger.y - 62) }
  })()
  const middles = view && mode === 'move' && !drag && !placing && sketch.points.length < 32 ? route.runs.filter((run) => selected?.kind === 'run' && selected.id === run.id) : []

  return (
    <div
      ref={box} className={p.map} data-mode={mode} data-over={background ? '' : undefined} data-dragging={drag ? '' : undefined}
      tabIndex={0} role="application" aria-label={drawing ? 'Yard plan. Arrow keys move the crosshair, Enter puts a corner there.' : 'Yard plan. Tab to the corners to move them with the arrow keys.'}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onPointerLeave={() => { if (!aiming) setHover(null) }} onKeyDown={key} onBlur={(event) => { if (event.target === box.current && aiming) { setAiming(false); setHover(null) } }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {view && (background ? background(view) : <Ground view={view} property={property} />)}
      {view && property.kind === 'real' && <Land view={view} property={property} over={Boolean(background)} />}
      {view && sides && <Sides view={view} sides={sides} />}
      {view && <Line {...{ view, route, sketch: shown, selected, placing }} preview={drawing && hover && !drag ? hover : null} aiming={aiming} />}
      {view && mode !== 'sides' && mode !== 'pin' && route.points.map(({ point, name }, i) => {
        const [x, y] = toScreen(view, point)
        const last = i === route.points.length - 1
        const chosen = selected?.kind === 'point' && selected.id === point.id
        return (
          <button
            type="button" key={point.id} className={p.corner} style={{ transform: `translate(${x}px, ${y}px)` }}
            data-first={i === 0 || undefined} data-last={(last && i > 0 && drawing) || undefined} data-chosen={chosen || undefined}
            aria-pressed={chosen} aria-label={`Corner ${name}${i === 0 ? ', start' : last && !sketch.closed ? ', end' : ''}. Arrow keys move it one foot, Delete removes it.`}
            onFocus={(event) => { if (event.target.matches(':focus-visible')) onSelect({ kind: 'point', id: point.id }) }} onClick={(event) => { if (!event.detail) onSelect({ kind: 'point', id: point.id }) }} onKeyDown={(event) => pointKey(event, point.id)}
          ><span>{name}</span></button>
        )
      })}
      {view && middles.map((run) => {
        const [x, y] = toScreen(view, alongRun(run, run.lengthFt * (route.gates.some((item) => item.run.id === run.id && Math.abs(item.centerFt - run.lengthFt / 2) < item.gate.widthFt / 2 + 2) ? 0.75 : 0.5)))
        return <button type="button" key={run.id} data-control className={p.middle} style={{ transform: `translate(${x}px, ${y}px)` }} aria-label={`Add a corner on ${run.name}`} onClick={() => onAct({ type: 'split', run: run.id, atFt: nearestOnRun(run.from, run.to, toYard(view, x, y)).alongFt })}><Plus size={18} strokeWidth={2.6} aria-hidden /></button>
      })}
      {loupe && (
        <div className={p.loupe} style={{ left: loupe.left, top: loupe.top }} aria-hidden>
          {/* A provider's imagery is never magnified or copied, so over a real map the loupe shows the drawing alone. */}
          {!background && <Ground view={loupe.view} property={property} />}
          {property.kind === 'real' && <Land view={loupe.view} property={property} plain />}
          <Line view={loupe.view} route={route} sketch={shown} selected={null} placing={null} preview={null} aiming={false} plain />
          <svg width="124" height="124" viewBox="0 0 124 124"><path d="M62 46v32M46 62h32" stroke="#fff" strokeWidth="4" /><path d="M62 46v32M46 62h32" stroke="var(--ink)" strokeWidth="1.5" /></svg>
        </div>
      )}
      {view && bar && (
        <>
          <div className={p.scale} aria-hidden>
            {!loose && <><svg width="14" height="22" viewBox="0 0 16 24"><path d="M8 1 14 15 8 12 2 15z" fill="currentColor" /></svg><span className={p.north}>N</span></>}
            <span className={p.ruler} style={{ width: bar.width }}>{bar.ft} ft</span>
          </div>
          <div className={p.zoom} role="group" aria-label="Map view" data-control>
            <button type="button" aria-label="Zoom in" onClick={() => zoom(1.45)}><Plus size={19} aria-hidden /></button>
            <button type="button" aria-label="Zoom out" onClick={() => zoom(1 / 1.45)}><Minus size={19} aria-hidden /></button>
            <button type="button" aria-label={sketch.points.length > 1 ? 'Fit the whole line' : 'Show the whole yard'} onClick={fit}><Maximize size={17} aria-hidden /></button>
          </div>
        </>
      )}
    </div>
  )
}

/** The invented yard as a picture, or plain paper with a grid for a real one. */
function Ground({ view, property }: { view: PlanView; property: Property }) {
  if (property.kind === 'sample') {
    const { west, east, south, north } = YARD.picture
    const [x, y] = toScreen(view, { eastFt: west, northFt: north })
    return (
      <img
        className={p.yard} alt="" draggable={false} src={YARD_IMAGE} srcSet={`${YARD_IMAGE_SMALL} 1400w, ${YARD_IMAGE} 2640w`} sizes="(max-width: 900px) 420px, 1200px"
        style={{ width: (east - west) * view.scale, height: (north - south) * view.scale, transform: `translate(${x}px, ${y}px)` }}
      />
    )
  }
  const step = view.scale > 5 ? 10 : view.scale > 2 ? 20 : 50
  const size = step * view.scale
  const [x, y] = toScreen(view, { eastFt: 0, northFt: 0 })
  const lines = (from: number, most: number) => Array.from({ length: Math.ceil(most / size) + 1 }, (_, i) => (((from % size) + size) % size) + i * size)
  return (
    <svg className={p.paper} width={view.width} height={view.height} aria-hidden>
      {lines(x, view.width).map((at) => <path key={`x${at}`} d={`M${at.toFixed(1)} 0V${view.height}`} />)}
      {lines(y, view.height).map((at) => <path key={`y${at}`} d={`M0 ${at.toFixed(1)}H${view.width}`} />)}
    </svg>
  )
}

const ringPath = (view: PlanView, ring: readonly XY[]) => `${ring.map((at, i) => { const [x, y] = toScreen(view, at); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}` }).join('')}Z`

/** What is known about a real lot. Thin and dashed, so nobody mistakes it for the fence. */
function Land({ view, property, over = false, plain = false }: { view: PlanView; property: Property; over?: boolean; plain?: boolean }) {
  const { lot, house, others } = property
  const middle = house && toScreen(view, aroundMiddle(house.ring))
  return (
    <svg className={p.land} width={view.width} height={view.height} data-over={over || undefined} aria-hidden>
      {lot && <path className={p.lot} d={[lot.ring, ...lot.holes].map((ring) => ringPath(view, ring)).join('')} fillRule="evenodd" />}
      {!over && others.map((item, i) => <path key={i} className={p.shed} d={ringPath(view, item.ring)} />)}
      {!over && house && <path className={p.house} d={ringPath(view, house.ring)} />}
      {!over && !plain && house && middle && <text x={middle[0]} y={middle[1] + 5} textAnchor="middle">House</text>}
    </svg>
  )
}
const aroundMiddle = (ring: readonly XY[]) => { const { west, east, south, north } = aroundPoints(ring); return { eastFt: (west + east) / 2, northFt: (south + north) / 2 } }

function Sides({ view, sides }: { view: PlanView; sides: { all: LotStretch[]; picked: number[] } }) {
  return (
    <svg className={p.line} width={view.width} height={view.height} aria-hidden>
      {sides.all.map((side) => {
        const d = side.points.map((at, i) => { const [x, y] = toScreen(view, at); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}` }).join('')
        const on = sides.picked.includes(side.index)
        const [x, y] = toScreen(view, side.middle)
        return (
          <g key={side.index}>
            <path d={d} stroke="#fff" strokeWidth={on ? 13 : 10} strokeLinecap="round" fill="none" opacity=".92" />
            <path d={d} stroke={on ? 'var(--accent)' : 'var(--ink)'} strokeWidth={on ? 8 : 4} strokeLinecap="round" fill="none" strokeDasharray={on ? undefined : '2 9'} />
            <g transform={`translate(${Math.min(view.width - 22, Math.max(22, x))} ${Math.min(view.height - 22, Math.max(66, y))})`}><circle r="15" fill={on ? 'var(--accent)' : '#fff'} stroke="var(--ink)" strokeWidth={on ? 0 : 1.5} /><text textAnchor="middle" y="5" className={p.pill} fill={on ? '#fff' : 'var(--ink)'}>{side.name.replace(/^Side /, '')}</text></g>
          </g>
        )
      })}
    </svg>
  )
}

type Spot = readonly [number, number]
const path = (points: readonly Spot[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')

/** The line itself, its lengths and the gates. Drawn in pixels, so strokes and letters keep their size at every zoom. */
function Line({ view, route, sketch, selected, placing, preview, aiming, plain = false }: { view: PlanView; route: RouteReading; sketch: Sketch; selected: Selection; placing: string | null; preview: XY | null; aiming: boolean; plain?: boolean }) {
  const bad = new Set(route.issues.flatMap((issue) => issue.runs))
  const small = view.width < 560
  const spots = route.runs.map((run) => ({ run, a: toScreen(view, run.from), b: toScreen(view, run.to) }))
  const last = sketch.points[sketch.points.length - 1]
  const outward = route.outside === 'right' ? 1 : -1

  // Gate names first, then lengths on the outside. Where two would overlap, the chosen and the longer one stay.
  const taken: { x: number; y: number; wide: number }[] = sketch.points.map((point) => { const [x, y] = toScreen(view, point); return { x, y, wide: 34 } })
  const room = (x: number, y: number, wide: number) => taken.every((item) => Math.abs(item.x - x) > (item.wide + wide) / 2 + 3 || Math.abs(item.y - y) > 27)
  const plus = !plain && selected?.kind === 'run' && spots.find((item) => item.run.id === selected.id)
  if (plus) taken.push({ x: (plus.a[0] + plus.b[0]) / 2, y: (plus.a[1] + plus.b[1]) / 2, wide: 40 })
  const gates = route.gates.map((placed) => {
    const { gate, run, fromFt, toFt, centerFt } = placed
    const [from, to, center] = [fromFt, toFt, centerFt].map((ft) => toScreen(view, alongRun(run, ft)))
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1
    const [nx, ny] = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length]
    const chosen = selected?.kind === 'gate' && selected.id === gate.id
    const text = chosen || !small ? `${gate.widthFt} ft gate · ${feet(centerFt)} from ${run.fromName}` : `${gate.widthFt} ft gate`
    const wide = text.length * 7.3 + 20
    // On the yard side, where it swings, or wherever it stays on the screen.
    const reach = view.scale * (gate.kind === 'slide' ? 0 : gate.kind === 'double' ? gate.widthFt / 2 : gate.widthFt)
    const [ix, iy] = [-nx * outward, -ny * outward]
    const x = Math.min(view.width - wide / 2 - 8, Math.max(wide / 2 + 8, center[0] + ix * (wide / 2 + reach + 12)))
    const y = Math.min(view.height - 54, Math.max(70, center[1] + iy * (reach + 24)))
    const fits = chosen || room(x, y, wide)
    if (fits) taken.push({ x, y, wide })
    return { placed, from, to, nx, ny, chosen, text, wide, x, y, fits }
  })
  // A length never covers the gate itself.
  for (const { from, to } of gates) taken.push({ x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2, wide: 30 })
  const labels = [...spots].sort((x, y) => Number(selected?.id === y.run.id) - Number(selected?.id === x.run.id) || y.run.lengthFt - x.run.lengthFt).flatMap(({ run, a, b }) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const chosen = selected?.kind === 'run' && selected.id === run.id
    if (length < (small ? 56 : 46) && !chosen) return []
    const text = feet(run.lengthFt)
    const wide = text.length * 8.2 + 16
    const [nx, ny] = [(-(b[1] - a[1]) / (length || 1)) * outward, ((b[0] - a[0]) / (length || 1)) * outward]
    for (const t of [0.5, 0.35, 0.65, 0.22, 0.78]) {
      const [x, y] = [a[0] + (b[0] - a[0]) * t + nx * (wide / 2 + 10), a[1] + (b[1] - a[1]) * t + ny * 24]
      const kept = { x: Math.min(view.width - wide / 2 - 6, Math.max(wide / 2 + 6, x)), y }
      if (!room(kept.x, kept.y, wide) && !(chosen && t === 0.78)) continue
      taken.push({ ...kept, wide })
      return [{ run, ...kept, text, chosen, wrong: bad.has(run.id) }]
    }
    return []
  })

  return (
    <svg className={p.line} width={view.width} height={view.height} aria-hidden>
      {route.open.map((run) => <path key={run.id} d={path([toScreen(view, run.from), toScreen(view, run.to)])} stroke="#fff" strokeWidth="3" strokeDasharray="3 8" strokeLinecap="round" opacity=".8" />)}
      {preview && !aiming && last && <path d={path([toScreen(view, last), toScreen(view, preview)])} stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".55" />}
      {spots.map(({ run, a, b }) => <path key={run.id} d={path([a, b])} stroke="#fffdf7" strokeWidth={selected?.kind === 'run' && selected.id === run.id ? 15 : 10} strokeLinecap="round" opacity=".95" />)}
      {spots.map(({ run, a, b }) => {
        const chosen = selected?.kind === 'run' && selected.id === run.id
        const wrong = bad.has(run.id)
        return (
          <g key={run.id}>
            <path d={path([a, b])} stroke={wrong ? '#b3301c' : chosen ? 'var(--accent)' : 'var(--action)'} strokeWidth={chosen ? 9 : 5.5} strokeLinecap="round" strokeDasharray={wrong ? '9 9' : undefined} />
            {placing && <path d={path([a, b])} stroke="#fff" strokeWidth="2.5" strokeDasharray="1 9" strokeLinecap="round" />}
          </g>
        )
      })}
      {gates.map(({ placed, from, to, nx, ny, chosen }) => {
        const { gate, run } = placed
        const slide = slidePath(placed, route.outside)
        const color = chosen ? 'var(--accent)' : '#8d5427'
        return (
          <g key={gate.id}>
            {gateSwings(placed, route.outside).map(({ hinge, arc }, i) => {
              const swing = [hinge, ...arc].map((at) => toScreen(view, at))
              return (
                <g key={i}>
                  <path d={`${path(swing)}Z`} fill="rgb(255 246 230 / 55%)" />
                  <path d={path(swing.slice(1))} stroke="#fff" strokeWidth="1.5" strokeDasharray="4 3" />
                  <path d={path([swing[0], swing[swing.length - 1]])} stroke="#fff" strokeWidth="5.5" strokeLinecap="round" />
                  <path d={path([swing[0], swing[swing.length - 1]])} stroke={color} strokeWidth="3" strokeLinecap="round" />
                </g>
              )
            })}
            {slide && (() => {
              const shift = (ft: number): Spot => { const [x, y] = toScreen(view, alongRun(run, ft)); return [x - nx * outward * 11, y - ny * outward * 11] }
              return <path d={path([shift(slide.fromFt), shift(slide.toFt)])} stroke={slide.fits ? color : '#b3301c'} strokeWidth="4" strokeDasharray="7 5" />
            })()}
            <path d={path([from, to])} stroke="#fffaf0" strokeWidth={chosen ? 13 : 10} />
            <path d={path([from, to])} stroke={color} strokeWidth={chosen ? 5 : 3.5} strokeDasharray="3 3" />
            {[from, to].map(([x, y], i) => <g key={i}><path d={path([[x - nx * 9, y - ny * 9], [x + nx * 9, y + ny * 9]])} stroke="#fff" strokeWidth="7" strokeLinecap="round" /><path d={path([[x - nx * 7, y - ny * 7], [x + nx * 7, y + ny * 7]])} stroke="#5f3714" strokeWidth="4" strokeLinecap="round" /></g>)}
          </g>
        )
      })}
      {preview && last && (
        <g>
          <path d={path([toScreen(view, last), toScreen(view, preview)])} stroke="var(--action)" strokeWidth="3" strokeDasharray="7 7" strokeLinecap="round" />
          <Pill x={(toScreen(view, last)[0] + toScreen(view, preview)[0]) / 2} y={(toScreen(view, last)[1] + toScreen(view, preview)[1]) / 2} text={feet(distanceFt(last, preview))} />
        </g>
      )}
      {preview && (aiming || !last) && (() => {
        const [x, y] = toScreen(view, preview)
        return aiming ? <path d={`M${x - 14} ${y}h28M${x} ${y - 14}v28`} stroke="#fff" strokeWidth="3" style={{ filter: 'drop-shadow(0 0 1px #0c302a)' }} /> : <circle cx={x} cy={y} r="8" fill="rgb(255 255 255 / 70%)" stroke="var(--action)" strokeWidth="2.5" />
      })()}
      {!plain && labels.map(({ run, x, y, text, chosen, wrong }) => <Pill key={run.id} x={x} y={y} text={text} tone={wrong ? 'bad' : chosen ? 'active' : undefined} />)}
      {!plain && gates.map((item) => item.fits && <Pill key={item.placed.gate.id} x={item.x} y={item.y} text={item.text} wide={item.wide} tone={item.chosen ? 'active' : undefined} />)}
    </svg>
  )
}

function Pill({ x, y, text, tone, wide = text.length * 8.2 + 16 }: { x: number; y: number; text: string; tone?: 'active' | 'bad'; wide?: number }) {
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <rect x={-wide / 2} y={-13} width={wide} height={26} rx={4} fill={tone === 'active' ? 'var(--accent)' : tone === 'bad' ? '#fbe6e1' : '#fffdf7'} stroke={tone === 'bad' ? '#b3301c' : tone ? 'none' : 'rgb(12 48 42 / 25%)'} />
      <text textAnchor="middle" y="5" className={p.pill} fill={tone === 'active' ? '#fff' : tone === 'bad' ? '#8c2413' : 'var(--ink)'}>{text}</text>
    </g>
  )
}
