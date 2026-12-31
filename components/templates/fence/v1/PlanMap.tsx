'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { Maximize, Minus, Plus } from 'lucide-react'
import type { PlanAction } from '@/lib/fence/project'
import { alongRun, distanceFt, feet, gateSwing, movePoint, nearestOnRun, placeGate, readRoute, straighten, type RouteReading, type Run, type Sketch } from '@/lib/fence/route'
import { aroundPoints, fitBlock, keepInside, panBy, scaleBar, toScreen, toYard, zoomAt, type PlanView } from '@/lib/fence/view'
import { YARD, YARD_IMAGE, YARD_IMAGE_SMALL } from '@/lib/fence/yard'
import p from './planner.module.css'

export type Selection = { kind: 'point' | 'run'; id: string } | { kind: 'gate' } | null
type XY = { eastFt: number; northFt: number }
type Drag = { kind: 'point'; id: string; at: XY } | { kind: 'gate'; centerFt: number }

/** What a finger has to miss by before something else is meant. */
const GRAB = 24

/**
 * The yard from above. A short tap adds a corner, dragging a corner moves it, dragging anything else moves the view,
 * and two fingers zoom. Everything is kept in feet; pixels only exist between here and the screen.
 */
export function PlanMap({ sketch, drawing, placing, selected, straight, view, onView, onSelect, onAct, onSay, fitKey, background }: {
  sketch: Sketch
  /** Taps add corners. */
  drawing: boolean
  /** The next tap on a run puts the gate there. */
  placing: boolean
  selected: Selection
  straight: boolean
  view: PlanView | null
  onView: (view: PlanView) => void
  onSelect: (selected: Selection) => void
  onAct: (action: PlanAction) => void
  onSay: (text: string) => void
  /** Changing it frames the whole line. */
  fitKey: number
  /** Replaces the sample picture, for a real map. It only follows the view. */
  background?: (view: PlanView) => ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [hover, setHover] = useState<XY | null>(null)
  const [aiming, setAiming] = useState(false)
  const live = useRef({ view, sketch, drag })
  live.current = { view, sketch, drag }
  const bounds = sketch.source === 'sample' ? YARD.picture : null
  // Framed by us. From the first touch on, the visitor decides what is in view.
  const framed = useRef(true)
  const frame = (size: { width: number; height: number }, points: Sketch['points']) => (points.length > 1 ? fitBlock(size, aroundPoints(points), bounds, size.width < 560 ? { ...ROOM, top: 80 } : ROOM) : fitBlock(size, bounds ? YARD.view : AROUND_HOME, bounds, { x: 4, top: 4, bottom: 4 }))

  const shown = drag?.kind === 'point' ? movePoint(sketch, drag.id, drag.at) : drag?.kind === 'gate' && sketch.gate?.placement ? placeGate(sketch, `${sketch.gate.placement.fromId}>${sketch.gate.placement.toId}`, drag.centerFt) : sketch
  const route = readRoute(shown)

  // ---- Size ----
  const setView = useRef(onView)
  setView.current = onView
  useEffect(() => {
    const element = box.current!
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element
      if (!width || !height) return
      const { view: now, sketch: at } = live.current
      if (now && now.width === width && now.height === height) return
      // The same spot stays in the middle when the phone turns or the tray opens.
      setView.current(now && !framed.current ? keepInside({ ...now, width, height }, bounds) : frame({ width, height }, at.points))
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(element)
    return () => watcher.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bounds])
  useEffect(() => {
    const { view: now, sketch: at } = live.current
    if (!fitKey || !now) return
    framed.current = true
    setView.current(frame(now, at.points))
    // Only when asked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey])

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
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<null | { from: { x: number; y: number }; grabbed: { kind: 'point'; id: string; offset: XY } | { kind: 'gate' } | null; moved: boolean; many: boolean }>(null)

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
    if (!route.gate) return false
    const [gx, gy] = toScreen(view!, alongRun(route.gate.run, route.gate.centerFt))
    return Math.hypot(gx - x, gy - y) < Math.max(GRAB, view!.scale * 2.2)
  }
  function lineUp(at: XY, id: string | null): XY {
    if (!straight) return inside(at)
    const { points } = sketch
    const index = id ? points.findIndex((point) => point.id === id) : points.length
    const beside = [points[index - 1] ?? (sketch.closed ? points[points.length - 1] : undefined), id ? points[index + 1] ?? (sketch.closed ? points[0] : undefined) : undefined].filter((point) => point !== undefined)
    return inside(straighten(beside, at, 14 / view!.scale))
  }

  function down(event: ReactPointerEvent) {
    if (!view || (event.pointerType === 'mouse' && event.button !== 0)) return
    // Our own buttons, and the links the map provider asks for.
    if ((event.target as HTMLElement).closest('[data-control], a, summary')) return
    const at = local(event)
    if (drawing) framed.current = false
    box.current!.setPointerCapture(event.pointerId)
    fingers.current.set(event.pointerId, at)
    if (fingers.current.size > 1) {
      // A second finger means zooming. Whatever the first one had started is dropped.
      if (gesture.current) gesture.current.many = true
      setDrag(null)
      setHover(null)
      return
    }
    const id = pointAt(at.x, at.y)
    const point = sketch.points.find((item) => item.id === id)
    const under = toYard(view, at.x, at.y)
    const grabbed = point && !placing ? { kind: 'point' as const, id: point.id, offset: { eastFt: point.eastFt - under.eastFt, northFt: point.northFt - under.northFt } } : gateAt(at.x, at.y) ? { kind: 'gate' as const } : null
    gesture.current = { from: at, grabbed, moved: false, many: false }
  }

  function move(event: ReactPointerEvent) {
    if (!view) return
    const at = local(event)
    const last = fingers.current.get(event.pointerId)
    if (!last) {
      if (event.pointerType === 'mouse') {
        setAiming(false)
        setHover((event.target as HTMLElement).closest('[data-control]') ? null : lineUp(toYard(view, at.x, at.y), null))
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
      if (Math.hypot(at.x - now.from.x, at.y - now.from.y) < (event.pointerType === 'mouse' ? 4 : 9)) return
      now.moved = true
      setHover(null)
      if (now.grabbed?.kind === 'point') onSelect({ kind: 'point', id: now.grabbed.id })
      if (now.grabbed?.kind === 'gate') onSelect({ kind: 'gate' })
    }
    const under = toYard(live.current.view!, at.x, at.y)
    if (now.grabbed?.kind === 'point') setDrag({ kind: 'point', id: now.grabbed.id, at: lineUp({ eastFt: under.eastFt + now.grabbed.offset.eastFt, northFt: under.northFt + now.grabbed.offset.northFt }, now.grabbed.id) })
    else if (now.grabbed?.kind === 'gate' && route.gate) setDrag({ kind: 'gate', centerFt: nearestOnRun(route.gate.run.from, route.gate.run.to, under).alongFt })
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
    setDrag(null)
    if (!now || now.many || event.type === 'pointercancel') return
    if (now.moved) {
      if (moving?.kind === 'point') onAct({ type: 'move', id: moving.id, to: moving.at })
      if (moving?.kind === 'gate' && route.gate) onAct({ type: 'place-gate', run: route.gate.run.id, centerFt: moving.centerFt })
      return
    }
    tap(now.from.x, now.from.y)
  }

  function tap(x: number, y: number) {
    if (placing) {
      const hit = runAt(x, y, 34)
      if (!hit) return onSay('Tap one of the runs to put the gate there.')
      onAct({ type: 'place-gate', run: hit.run.id, centerFt: hit.alongFt })
      return
    }
    if (route.gate && gateAt(x, y) && !pointAt(x, y)) return onSelect({ kind: 'gate' })
    const id = pointAt(x, y)
    if (id) return onSelect({ kind: 'point', id })
    const hit = runAt(x, y, drawing ? 11 : 20)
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
    } else if ((event.key === 'Enter' || event.key === ' ') && drawing) {
      if (hover && aiming) add(hover)
      else { setAiming(true); setHover(start) }
    } else if (event.key === '+' || event.key === '=') zoom(1.35)
    else if (event.key === '-') zoom(1 / 1.35)
    else return
    event.preventDefault()
  }
  function pointKey(event: KeyboardEvent, id: string) {
    const point = sketch.points.find((item) => item.id === id)
    if (!point) return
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
    if (view) onView(frame(view, sketch.points))
  }

  const bar = view && scaleBar(view.scale)
  const placed = view && bounds && { corner: toScreen(view, { eastFt: bounds.west, northFt: bounds.north }), width: (bounds.east - bounds.west) * view.scale, height: (bounds.north - bounds.south) * view.scale }

  return (
    <div
      ref={box} className={p.map} data-drawing={drawing || undefined} data-dragging={drag ? '' : undefined}
      tabIndex={0} role="application" aria-label={drawing ? 'Yard plan. Arrow keys move the crosshair, Enter puts a corner there.' : 'Yard plan. Tab to the corners to move them with the arrow keys.'}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onPointerLeave={() => { if (!aiming) setHover(null) }} onKeyDown={key} onBlur={(event) => { if (event.target === box.current && aiming) { setAiming(false); setHover(null) } }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {view && (background ? background(view) : placed && (
        <img
          className={p.yard} alt="" draggable={false} src={YARD_IMAGE} srcSet={`${YARD_IMAGE_SMALL} 1400w, ${YARD_IMAGE} 2640w`} sizes="(max-width: 900px) 420px, 1200px"
          style={{ width: placed.width, height: placed.height, transform: `translate(${placed.corner[0]}px, ${placed.corner[1]}px)` }}
        />
      ))}
      {view && <Line {...{ view, route, sketch: shown, selected, placing }} preview={drawing && hover && !drag && !sketch.closed ? hover : null} aiming={aiming} />}
      {view && route.points.map(({ point, name }, i) => {
        const [x, y] = toScreen(view, point)
        const last = i === route.points.length - 1
        const chosen = selected?.kind === 'point' && selected.id === point.id
        return (
          <button
            type="button" key={point.id} className={p.corner} style={{ transform: `translate(${x}px, ${y}px)` }}
            data-first={i === 0 || undefined} data-last={(last && i > 0 && !sketch.closed) || undefined} data-chosen={chosen || undefined}
            aria-pressed={chosen} aria-label={`Corner ${name}${i === 0 ? ', start' : last && !sketch.closed ? ', end' : ''}. Arrow keys move it one foot, Delete removes it.`}
            onFocus={(event) => { if (event.target.matches(':focus-visible')) onSelect({ kind: 'point', id: point.id }) }} onClick={(event) => { if (!event.detail) onSelect({ kind: 'point', id: point.id }) }} onKeyDown={(event) => pointKey(event, point.id)}
          ><span>{name}</span></button>
        )
      })}
      {view && bar && (
        <>
          <div className={p.scale} aria-hidden>
            <svg width="16" height="24" viewBox="0 0 16 24"><path d="M8 1 14 15 8 12 2 15z" fill="currentColor" /></svg>
            <span className={p.north}>N</span>
            <span className={p.ruler} style={{ width: bar.width }}>{bar.ft} ft</span>
          </div>
          <div className={p.zoom} role="group" aria-label="Map view" data-control>
            <button type="button" aria-label="Zoom in" onClick={() => zoom(1.45)}><Plus size={19} aria-hidden /></button>
            <button type="button" aria-label="Zoom out" onClick={() => zoom(1 / 1.45)}><Minus size={19} aria-hidden /></button>
            <button type="button" aria-label={sketch.points.length > 1 ? 'Fit route' : 'Show the whole yard'} onClick={fit}><Maximize size={17} aria-hidden /><span>Fit</span></button>
          </div>
        </>
      )}
    </div>
  )
}

/** A house with its yard, around the point the address search gave us. */
const AROUND_HOME = { west: -80, east: 80, south: -80, north: 80 }
const ROOM = { x: 58, top: 62, bottom: 62 }

/** The line itself, its lengths and the gate. Drawn in pixels, so strokes and letters keep their size at every zoom. */
function Line({ view, route, sketch, selected, placing, preview, aiming }: { view: PlanView; route: RouteReading; sketch: Sketch; selected: Selection; placing: boolean; preview: XY | null; aiming: boolean }) {
  const bad = new Set(route.issues.flatMap((issue) => issue.runs))
  const spots = route.runs.map((run) => ({ run, a: toScreen(view, run.from), b: toScreen(view, run.to) }))
  const { gate } = route
  const last = sketch.points[sketch.points.length - 1]
  const outward = route.outside === 'right' ? 1 : -1

  // Labels stand on the outside. Where two would overlap, the longer run keeps its own.
  const taken: [number, number][] = sketch.points.map((point) => toScreen(view, point))
  const labels = [...spots].sort((x, y) => y.run.lengthFt - x.run.lengthFt).flatMap(({ run, a, b }) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const chosen = selected?.kind === 'run' && selected.id === run.id
    if (length < 46 && !chosen) return []
    // Clear of the gate's own label.
    const t = gate?.run === run ? (gate.centerFt / run.lengthFt < 0.5 ? (gate.toFt / run.lengthFt + 1) / 2 : gate.fromFt / run.lengthFt / 2) : 0.5
    const [nx, ny] = [(-(b[1] - a[1]) / (length || 1)) * outward, ((b[0] - a[0]) / (length || 1)) * outward]
    const [x, y] = [a[0] + (b[0] - a[0]) * t + nx * 30, a[1] + (b[1] - a[1]) * t + ny * 20]
    if (!chosen && taken.some(([tx, ty]) => Math.abs(tx - x) < 44 && Math.abs(ty - y) < 24)) return []
    taken.push([x, y])
    return [{ run, x, y, chosen, wrong: bad.has(run.id) }]
  })
  const path = (points: readonly (readonly [number, number])[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')

  let mark: ReactNode = null
  if (gate) {
    const [from, to, hinge, center] = [gate.fromFt, gate.toFt, gate.hingeFt, gate.centerFt].map((ft) => toScreen(view, alongRun(gate.run, ft)))
    const swing = gateSwing(gate, route.outside).map((at) => toScreen(view, at))
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1
    const [nx, ny] = [(-(to[1] - from[1]) / length) * 7, ((to[0] - from[0]) / length) * 7]
    const chosen = selected?.kind === 'gate'
    const text = view.width < 560 ? `Gate · ${feet(gate.centerFt)} from ${gate.run.fromName}` : `4 ft walk gate · ${feet(gate.centerFt)} from ${gate.run.fromName}`
    const wide = text.length * 7.6 + 22
    // Inside the yard, where the swing is, or wherever it stays on the screen.
    const [ix, iy] = [(-nx / 7) * outward, (-ny / 7) * outward]
    const lx = Math.min(view.width - wide / 2 - 8, Math.max(wide / 2 + 8, center[0] + ix * (wide / 2 + view.scale * 4 + 14)))
    const ly = Math.min(view.height - 60, Math.max(64, center[1] + iy * (view.scale * 4 + 24)))
    mark = (
      <g>
        <path d={`${path([hinge, ...swing])}Z`} fill="rgb(233 183 110 / 42%)" />
        <path d={path(swing)} fill="none" stroke="#fff" strokeWidth="1.500" strokeDasharray="4 3" />
        <path d={path([hinge, swing[swing.length - 1]])} stroke="#fff" strokeWidth="5.500" strokeLinecap="round" />
        <path d={path([hinge, swing[swing.length - 1]])} stroke="#a9640c" strokeWidth="3" strokeLinecap="round" />
        <path d={path([from, to])} stroke="#fff7e8" strokeWidth={chosen ? 13 : 10} />
        <path d={path([from, to])} stroke="#d98a1f" strokeWidth={chosen ? 5 : 3.5} strokeDasharray="3 3" />
        {[from, to].map(([x, y], i) => <g key={i}><path d={path([[x - nx * 1.25, y - ny * 1.25], [x + nx * 1.25, y + ny * 1.25]])} stroke="#fff" strokeWidth="7" strokeLinecap="round" /><path d={path([[x - nx, y - ny], [x + nx, y + ny]])} stroke="#6f4106" strokeWidth="4" strokeLinecap="round" /></g>)}
        <g transform={`translate(${lx} ${ly})`}>
          <rect x={-wide / 2} y={-14} width={wide} height={28} rx={8} fill={chosen ? '#e9b76e' : '#fff'} stroke={sketch.gate?.check ? '#a9640c' : 'rgb(13 53 45 / 22%)'} strokeWidth={sketch.gate?.check ? 2 : 1} />
          <text textAnchor="middle" y="5" className={p.pill}>{text}</text>
        </g>
      </g>
    )
  }

  return (
    <svg className={p.line} width={view.width} height={view.height} aria-hidden>
      {preview && !aiming && last && <path d={path([toScreen(view, last), toScreen(view, preview)])} stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".55" />}
      {spots.map(({ run, a, b }) => <path key={run.id} d={path([a, b])} stroke="#fbfaf4" strokeWidth={selected?.kind === 'run' && selected.id === run.id ? 15 : 10} strokeLinecap="round" opacity=".94" />)}
      {spots.map(({ run, a, b }) => {
        const chosen = selected?.kind === 'run' && selected.id === run.id
        const wrong = bad.has(run.id)
        return (
          <g key={run.id}>
            <path d={path([a, b])} stroke={wrong ? '#b3301c' : chosen ? '#e0921e' : '#0f5a47'} strokeWidth={chosen ? 9 : 5.5} strokeLinecap="round" strokeDasharray={wrong ? '9 9' : undefined} />
            {chosen && !wrong && <path d={path([a, b])} stroke="#fff" strokeWidth="2" strokeDasharray="2 10" strokeLinecap="round" />}
            {placing && <path d={path([a, b])} stroke="#e9b76e" strokeWidth="3" strokeDasharray="1 8" strokeLinecap="round" />}
          </g>
        )
      })}
      {mark}
      {preview && last && (
        <g>
          <path d={path([toScreen(view, last), toScreen(view, preview)])} stroke="#0f5a47" strokeWidth="3" strokeDasharray="7 7" strokeLinecap="round" />
          <Pill at={toScreen(view, { eastFt: (last.eastFt + preview.eastFt) / 2, northFt: (last.northFt + preview.northFt) / 2 })} text={feet(distanceFt(last, preview))} soft />
        </g>
      )}
      {preview && (aiming || !last) && (() => {
        const [x, y] = toScreen(view, preview)
        return aiming ? <path d={`M${x - 14} ${y}h28M${x} ${y - 14}v28`} stroke="#fff" strokeWidth="3" style={{ filter: 'drop-shadow(0 0 1px #0d352d)' }} /> : <circle cx={x} cy={y} r="8" fill="rgb(255 255 255 / 70%)" stroke="#0f5a47" strokeWidth="2.500" />
      })()}
      {labels.map(({ run, x, y, chosen, wrong }) => <Pill key={run.id} at={[x, y]} text={feet(run.lengthFt)} tone={wrong ? 'bad' : chosen ? 'active' : undefined} />)}
    </svg>
  )
}

function Pill({ at: [x, y], text, tone, soft }: { at: readonly [number, number]; text: string; tone?: 'active' | 'bad'; soft?: boolean }) {
  const wide = text.length * 8.2 + 16
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} opacity={soft ? 0.9 : 1}>
      <rect x={-wide / 2} y={-13} width={wide} height={26} rx={8} fill={tone === 'active' ? '#e9b76e' : tone === 'bad' ? '#fbe6e1' : '#fff'} stroke={tone === 'bad' ? '#b3301c' : 'rgb(13 53 45 / 22%)'} />
      <text textAnchor="middle" y="5" className={p.pill} fill={tone === 'bad' ? '#8c2413' : undefined}>{text}</text>
    </g>
  )
}
