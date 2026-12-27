'use client'

import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Check, ChevronsLeftRight, Plus } from 'lucide-react'
import type { PartsScene } from '@/lib/previews/specialty/parts-map'
import type { WashTool } from '@/lib/previews/specialty/types'
import { PaintLayer } from './Showroom'
import { TOOL_LOOKS, draw, drawJet, spawn, type Particle } from './tool-fx'

const CELL = 24
const DONE_AT = 0.72
const FADE = 'linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent), linear-gradient(transparent, #000 12%, #000 86%, transparent)'

export interface WashHandle {
  /** Washes the whole vehicle on its own. */
  washAll: () => void
  dirtyAgain: () => void
}

interface Saved { canvas: HTMLCanvasElement; before: HTMLCanvasElement; left: Set<number>; body: Set<number>; total: number; done: boolean }
interface Bubble { x: number; y: number; r: number; born: number; life: number; vx: number; vy: number }

/** A dirty vehicle on top of the clean one. Dragging rubs the dirt off, and the last bits rinse away on their own. */
export const WashStage = forwardRef<WashHandle, {
  scene: PartsScene
  dirty: string
  sceneKey: string
  /** How strong the dirt is, 0 to 1. */
  amount: number
  still: boolean
  /** Body color, and the picture that says where the paint is. */
  paint?: string
  mask?: string
  /** Seats and carpets are vacuumed instead of foamed, and the picture fills the box. */
  inside?: boolean
  /** A whole room wiped with suds. Goes together with `inside`. */
  wipe?: boolean
  /** A tool of the trade in the hand instead of a sponge. Goes together with `wipe`. */
  tool?: WashTool
  /** Drawn over the picture, for example rain. */
  children?: ReactNode
  /** Points on the clean picture that can be tapped. */
  spots?: Array<{ id: string; label: string; at: [number, number]; on: boolean }>
  onSpot?: (id: string) => void
  /** Water beads on the clean paint. */
  beads?: boolean
  /** Parts that light up once, for the service that was just picked. */
  flash?: { parts: RegExp; at: number } | null
  /** Cleans this view on its own as soon as its pictures are there. */
  auto?: string | null
  /** Shows the dirty side again behind a line that can be dragged. */
  compare?: boolean
  onProgress?: (percent: number) => void
  onDone: () => void
  onTouch: () => void
}>(function WashStage({ scene, dirty, sceneKey, amount, still, paint = 'white', mask, inside = false, wipe = false, tool, children, spots, onSpot, beads = false, flash, auto, compare = false, onProgress, onDone, onTouch }, handle) {
  const id = useId().replace(/:/g, '')
  const boxRef = useRef<HTMLDivElement>(null)
  const dirtRef = useRef<HTMLCanvasElement>(null)
  const foamRef = useRef<HTMLCanvasElement>(null)
  const beforeRef = useRef<HTMLCanvasElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const saved = useRef(new Map<string, Saved>())
  const current = useRef<Saved | null>(null)
  const bubbles = useRef<Bubble[]>([])
  const bits = useRef<Particle[]>([])
  const toolRef = useRef<HTMLDivElement>(null)
  const hoseRef = useRef<SVGSVGElement>(null)
  /** Where the tool is, how far it is turned, and whether it is working right now. */
  const spot = useRef<[number, number]>([0, 0])
  const angle = useRef(0)
  const active = useRef(false)
  const guided = useRef(false)
  const nib = useRef<number | null>(null)
  const frame = useRef(0)
  const run = useRef(0)
  const last = useRef<[number, number] | null>(null)
  const greeted = useRef(false)
  const [fit, setFit] = useState({ scale: 0, left: 0, top: 0 })
  const [clean, setClean] = useState(false)
  const [ready, setReady] = useState(false)
  const [split, setSplit] = useState(0.5)
  const percent = useRef(-1)
  const shown = useRef(fit)
  shown.current = fit
  const [width, height] = scene.size
  const dust = inside && !wipe
  const look = tool && TOOL_LOOKS[tool]
  const brush = look ? look.brush * (fit.scale && fit.scale < 0.55 ? 1.32 : 1) : wipe ? (fit.scale && fit.scale < 0.55 ? 118 : 84) : fit.scale && fit.scale < 0.55 ? 66 : 50
  const outline = useMemo(() => scene.parts.map((item) => item.d).join(' '), [scene])
  const callbacks = useRef({ onDone, onTouch, onProgress })
  callbacks.current = { onDone, onTouch, onProgress }
  const report = useCallback((state: Saved) => {
    const next = state.done ? 100 : Math.min(99, Math.round((1 - state.left.size / Math.max(1, state.total)) * (100 / DONE_AT)))
    if (next === percent.current) return
    percent.current = next
    callbacks.current.onProgress?.(next)
  }, [])
  const drops = useMemo(() => (beads ? scatter(width, height) : []), [beads, width, height])

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const measure = () => {
      const { width: bw, height: bh } = box.getBoundingClientRect()
      const [fx, fy, fw, fh] = scene.frame
      const scale = inside ? Math.max(bw / fw, bh / fh) : Math.min((bw * 0.96) / fw, (bh * 0.8) / fh)
      setFit({ scale, left: bw / 2 - (fx + fw / 2) * scale, top: bh * (inside ? 0.5 : 0.51) - (fy + fh / 2) * scale })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [scene, inside])

  /** The dirt on its own, see-through where the vehicle is clean, plus the squares that still hold some. */
  const soil = useCallback(async (): Promise<Saved> => {
    const [mud, base] = await Promise.all([load(dirty), load(scene.image)])
    const canvas = lift(mud, base, width, height, Boolean(scene.mirrored))
    const before = document.createElement('canvas')
    before.width = width
    before.height = height
    before.getContext('2d')!.drawImage(canvas, 0, 0)
    const left = dirtyCells(mud, base, width, height, Boolean(scene.mirrored))
    if (inside && boxRef.current) {
      // Only what fits in the box can be cleaned by hand.
      const { scale, left: x, top: y } = shown.current
      const { width: bw, height: bh } = boxRef.current.getBoundingClientRect()
      left.forEach((cell) => {
        const [cx, cy] = [((cell % 1000) + 0.5) * CELL * scale + x, (Math.floor(cell / 1000) + 0.5) * CELL * scale + y]
        if (cx < 0 || cy < 0 || cx > bw || cy > bh) left.delete(cell)
      })
    }
    return { canvas, before, left, body: new Set(left), total: left.size, done: false }
  }, [dirty, height, inside, scene, width])

  // Put the dirt on, or bring back the state this view was left in.
  useEffect(() => {
    let gone = false
    window.cancelAnimationFrame(run.current)
    last.current = null
    current.current = null
    setReady(false)
    const paint = (state: Saved) => {
      const canvas = dirtRef.current
      if (gone || !canvas) return
      current.current = state
      const pen = canvas.getContext('2d')!
      pen.globalCompositeOperation = 'source-over'
      pen.clearRect(0, 0, width, height)
      pen.drawImage(state.canvas, 0, 0)
      const old = beforeRef.current?.getContext('2d')
      old?.clearRect(0, 0, width, height)
      old?.drawImage(state.before, 0, 0)
      percent.current = -1
      report(state)
      setClean(state.done)
      setReady(true)
    }
    const known = saved.current.get(sceneKey)
    if (known) paint(known)
    else soil().then((state) => { saved.current.set(sceneKey, state); paint(state) }).catch(() => undefined)
    return () => { gone = true }
  }, [sceneKey, soil, report, width, height])

  /** Puts the tool on this spot of the picture and turns it the way it is moving. */
  const hold = useCallback((x: number, y: number) => {
    const node = toolRef.current
    if (!look || !node) return
    const { scale, left, top } = shown.current
    const [dx, dy] = [x - spot.current[0], y - spot.current[1]]
    const far = Math.hypot(dx, dy)
    if (far > 1.5) {
      if (look.lean === 'follow') {
        const want = (Math.atan2(-dx, dy) * 180) / Math.PI
        if (Math.abs(want) <= 112) angle.current += (want - angle.current) * Math.min(1, far / 70)
      } else angle.current += (Math.max(-look.lean, Math.min(look.lean, dx * 0.7)) - angle.current) * 0.18
    }
    spot.current = [x, y]
    const [ox, oy] = look.away || [0, 0]
    const [sx, sy] = [left + (x + ox * brush) * scale, top + (y + oy * brush) * scale]
    node.style.transform = `translate(${sx}px, ${sy}px) rotate(${angle.current}deg)`
    if (hoseRef.current && boxRef.current) {
      const { clientWidth: bw, clientHeight: bh } = boxRef.current
      const path = `M${sx} ${sy}C${sx + bw * 0.12} ${sy + bh * 0.42} ${bw * 0.82} ${bh * 0.5} ${bw * 0.94} ${bh + 40}`
      hoseRef.current.querySelectorAll('path').forEach((item) => item.setAttribute('d', path))
    }
  }, [brush, look])
  // The tool lies ready on the picture before anybody touches it.
  useEffect(() => {
    if (!look || !ready || !fit.scale) return
    if (!spot.current[0]) spot.current = [scene.frame[0] + scene.frame[2] * 0.6, scene.frame[1] + scene.frame[3] * 0.52]
    hold(...spot.current)
  }, [fit, hold, look, ready, scene])

  const drawFoam = useCallback(() => {
    const canvas = foamRef.current
    if (!canvas) return
    const pen = canvas.getContext('2d')!
    const now = performance.now()
    pen.clearRect(0, 0, width, height)
    if (look) {
      bits.current = bits.current.filter((item) => now - item.born < item.life)
      const [x, y] = spot.current
      if (look.away && active.current) drawJet(pen, [x + look.away[0] * brush, y + look.away[1] * brush], [x, y], nib.current || brush)
      for (const item of bits.current) draw(pen, item, now, spot.current)
      pen.globalAlpha = 1
      frame.current = bits.current.length || active.current ? window.requestAnimationFrame(drawFoam) : 0
      return
    }
    bubbles.current = bubbles.current.filter((item) => now - item.born < item.life)
    for (const item of bubbles.current) {
      const age = (now - item.born) / item.life
      const [x, y, r] = [item.x + item.vx * age, item.y + item.vy * age * age, item.r * (dust ? 1 - age * 0.7 : 1 - age * 0.35)]
      pen.globalAlpha = (1 - age) * 0.9
      pen.beginPath()
      pen.arc(x, y, r, 0, Math.PI * 2)
      if (dust) {
        pen.fillStyle = '#d9c7a4'
        pen.fill()
        continue
      }
      pen.fillStyle = 'rgba(244,249,255,0.78)'
      pen.fill()
      pen.lineWidth = 1.2
      pen.strokeStyle = 'rgba(255,255,255,0.95)'
      pen.stroke()
      pen.beginPath()
      pen.arc(x - r * 0.32, y - r * 0.34, r * 0.24, 0, Math.PI * 2)
      pen.fillStyle = '#fff'
      pen.fill()
    }
    pen.globalAlpha = 1
    frame.current = bubbles.current.length ? window.requestAnimationFrame(drawFoam) : 0
  }, [brush, dust, look, width, height])
  useEffect(() => () => {
    window.cancelAnimationFrame(frame.current)
    window.cancelAnimationFrame(run.current)
  }, [])

  const finish = useCallback(() => {
    const state = current.current
    if (!state || state.done) return
    state.done = true
    active.current = false
    guided.current = false
    nib.current = null
    window.cancelAnimationFrame(run.current)
    state.canvas.getContext('2d')!.clearRect(0, 0, width, height)
    setClean(true)
    setSplit(0.5)
    report(state)
    callbacks.current.onDone()
  }, [report, width, height])

  const rub = useCallback((x: number, y: number) => {
    const state = current.current
    const canvas = dirtRef.current
    if (!state || !canvas || state.done) return
    const reachOf = nib.current || brush
    hold(x, y)
    const from = last.current || [x, y]
    const distance = Math.hypot(x - from[0], y - from[1])
    const steps = Math.max(1, Math.ceil(distance / (reachOf / 3)))
    const pens = [canvas.getContext('2d')!, state.canvas.getContext('2d')!]
    for (let step = 1; step <= steps; step += 1) {
      const px = from[0] + ((x - from[0]) * step) / steps
      const py = from[1] + ((y - from[1]) * step) / steps
      for (const pen of pens) {
        const soft = pen.createRadialGradient(px, py, reachOf * (look?.edge ?? 0.45), px, py, reachOf)
        soft.addColorStop(0, 'rgba(0,0,0,1)')
        soft.addColorStop(1, 'rgba(0,0,0,0)')
        pen.globalCompositeOperation = 'destination-out'
        pen.fillStyle = soft
        pen.beginPath()
        pen.arc(px, py, reachOf, 0, Math.PI * 2)
        pen.fill()
      }
      const before = state.left.size
      const reach = Math.ceil(reachOf / CELL)
      const [cx, cy] = [Math.floor(px / CELL), Math.floor(py / CELL)]
      for (let row = cy - reach; row <= cy + reach; row += 1) {
        for (let column = cx - reach; column <= cx + reach; column += 1) {
          if (Math.hypot((column + 0.5) * CELL - px, (row + 0.5) * CELL - py) < reachOf * 0.85) state.left.delete(row * 1000 + column)
        }
      }
      if (tool && !still) spawn(bits.current, tool, px, py, reachOf, state.left.size < before, performance.now())
      else if (!still) {
        for (let index = 0; index < 4; index += 1) {
          const angle = Math.random() * Math.PI * 2
          const spread = Math.random() * brush * (dust ? 1.5 : 0.95)
          const [bx, by] = [px + Math.cos(angle) * spread, py + Math.sin(angle) * spread]
          if (!inside && !state.body.has(Math.floor(by / CELL) * 1000 + Math.floor(bx / CELL))) continue
          // Suds slide down the panel; dust gets pulled into the nozzle.
          bubbles.current.push(dust
            ? { x: bx, y: by, r: 1 + Math.random() * 2.6, born: performance.now(), life: 220 + Math.random() * 260, vx: px - bx, vy: py - by }
            : { x: bx, y: by, r: 2.5 + Math.random() * 10, born: performance.now(), life: 700 + Math.random() * 1100, vx: (Math.random() - 0.5) * 14, vy: 24 + Math.random() * 90 })
        }
      }
    }
    last.current = [x, y]
    if (!frame.current && !still) frame.current = window.requestAnimationFrame(drawFoam)
    if (state.total && 1 - state.left.size / state.total >= DONE_AT) finish()
    else report(state)
  }, [brush, drawFoam, dust, finish, hold, inside, look, report, still, tool])

  /** Moves the sponge or the tool along a list of points by itself. A null lifts it off the picture. */
  const guide = useCallback((points: Array<[number, number] | null>, ms: number, then?: () => void, size?: number) => {
    window.cancelAnimationFrame(run.current)
    last.current = null
    nib.current = size || null
    active.current = true
    guided.current = true
    const legs = points.slice(1).flatMap((to, index) => { const from = points[index]; return from && to ? [{ from, to, fresh: !points[index - 1] }] : [] })
    let at = -1
    const lengths = legs.map(({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1]))
    const total = lengths.reduce((sum, value) => sum + value, 0)
    const began = performance.now()
    const tick = () => {
      const passed = Math.min(1, (performance.now() - began) / ms)
      let rest = passed * total
      let index = 0
      while (index < lengths.length - 1 && rest > lengths[index]) {
        rest -= lengths[index]
        index += 1
      }
      const part = lengths[index] ? Math.min(1, rest / lengths[index]) : 1
      while (at < index) {
        if (at >= 0) rub(...legs[at].to)
        at += 1
        if (legs[at].fresh) last.current = null
      }
      const { from, to } = legs[index]
      rub(from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part)
      if (passed < 1 && !current.current?.done) run.current = window.requestAnimationFrame(tick)
      else {
        last.current = null
        active.current = false
        guided.current = false
        nib.current = null
        then?.()
      }
    }
    run.current = window.requestAnimationFrame(tick)
  }, [rub])

  // One pass across the doors when the section comes into view, so nobody has to be told what to do.
  useEffect(() => {
    const box = boxRef.current
    if (!box || !ready || greeted.current || still) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || greeted.current) return
      greeted.current = true
      observer.disconnect()
      const [fx, fy, fw, fh] = scene.frame
      const [mx, my] = scene.parts[0]?.center || [fx + fw / 2, fy + fh / 2]
      // The pressure washer draws a face in the dirt, which is what everybody does with one.
      if (tool === 'jet') window.setTimeout(() => guide([[mx - 58, my - 62], [mx - 58, my - 26], null, [mx + 58, my - 62], [mx + 58, my - 26], null, ...Array.from({ length: 13 }, (_, index): [number, number] => { const turn = Math.PI * (0.95 - (0.9 * index) / 12); return [mx + Math.cos(turn) * 128, my + 22 + Math.sin(turn) * 62] })], 2100, undefined, 24), 350)
      else if (tool === 'squeegee') window.setTimeout(() => guide([[mx - fw * 0.12, fy + fh * 0.14], [mx - fw * 0.12, fy + fh * 0.72]], 1300), 350)
      else if (tool) window.setTimeout(() => guide([[mx - fw * 0.16, my + fh * 0.03], [mx + fw * 0.12, my - fh * 0.04]], 1300), 350)
      else window.setTimeout(() => guide([[fx + fw * 0.34, fy + fh * 0.5], [fx + fw * 0.6, fy + fh * 0.44]], 900), 350)
    }, { threshold: 0.6 })
    observer.observe(box)
    return () => observer.disconnect()
  }, [ready, scene, guide, still, tool])

  const washAll = useCallback(() => {
      greeted.current = true
      if (still) return finish()
      const [fx, fy, fw, fh] = scene.frame
      const rows = Math.ceil(fh / (brush * 1.25))
      const points: Array<[number, number]> = []
      for (let row = 0; row <= rows; row += 1) {
        const y = fy + (fh * row) / rows
        points.push(...((row % 2 ? [[fx + fw, y], [fx, y]] : [[fx, y], [fx + fw, y]]) as Array<[number, number]>))
      }
      guide(points, tool ? 2800 : 1900, finish)
  }, [brush, finish, guide, scene, still, tool])

  const wanted = useRef<string | null>(null)
  useEffect(() => {
    if (!auto || auto === wanted.current || !ready || !auto.startsWith(`${sceneKey}#`)) return
    if (!current.current) return
    wanted.current = auto
    if (!current.current.done) washAll()
  }, [auto, ready, sceneKey, washAll])

  useImperativeHandle(handle, () => ({
    washAll,
    dirtyAgain() {
      window.cancelAnimationFrame(run.current)
      saved.current.delete(sceneKey)
      current.current = null
      setClean(false)
      soil().then((state) => {
        saved.current.set(sceneKey, state)
        current.current = state
        const view = dirtRef.current?.getContext('2d')
        if (!view) return
        view.globalCompositeOperation = 'source-over'
        view.clearRect(0, 0, width, height)
        view.drawImage(state.canvas, 0, 0)
        report(state)
      }).catch(() => undefined)
    },
  }), [height, report, sceneKey, soil, washAll, width])

  const point = (event: React.PointerEvent): [number, number] => {
    const box = dirtRef.current!.getBoundingClientRect()
    return [((event.clientX - box.left) / box.width) * width, ((event.clientY - box.top) / box.height) * height]
  }
  const ring = (event: React.PointerEvent, show: boolean) => {
    const node = ringRef.current
    const box = boxRef.current?.getBoundingClientRect()
    if (!node || !box) return
    if (look) return
    node.style.opacity = show && !clean ? '1' : '0'
    if (compare && clean) node.style.opacity = '0'
    node.style.transform = `translate(${event.clientX - box.left}px, ${event.clientY - box.top}px) translate(-50%, -50%)`
  }

  const slide = (event: React.PointerEvent) => {
    const box = boxRef.current!.getBoundingClientRect()
    setSplit(Math.min(0.98, Math.max(0.02, (event.clientX - box.left) / box.width)))
  }
  const comparing = compare && clean
  // Where the line sits inside the picture, which can be wider or narrower than the box.
  const cut = fit.scale && boxRef.current ? ((split * boxRef.current.clientWidth - fit.left) / (width * fit.scale)) * 100 : 50

  return (
    <div
      ref={boxRef}
      data-wash
      data-clean={clean}
      className={`absolute inset-0 select-none ${comparing ? 'cursor-ew-resize' : clean ? '' : 'cursor-none'}`}
      style={{ touchAction: 'pan-y' }}
      onPointerDown={(event) => {
        greeted.current = true
        window.cancelAnimationFrame(run.current)
        last.current = null
        nib.current = null
        guided.current = false
        active.current = !clean
        if (event.pointerType === 'mouse') event.currentTarget.setPointerCapture(event.pointerId)
        callbacks.current.onTouch()
        if (comparing) return slide(event)
        rub(...point(event))
        ring(event, true)
      }}
      onPointerMove={(event) => {
        if (comparing) return void ((event.buttons || event.pointerType === 'touch') && slide(event))
        ring(event, event.pointerType === 'mouse' || event.buttons > 0)
        if (look && !clean && !guided.current && event.pointerType === 'mouse') hold(...point(event))
        if (event.buttons || event.pointerType === 'touch') rub(...point(event))
      }}
      onPointerUp={(event) => { last.current = null; if (!guided.current) active.current = false; if (event.pointerType !== 'mouse') ring(event, false) }}
      onPointerCancel={(event) => { last.current = null; if (!guided.current) active.current = false; ring(event, false) }}
      onPointerLeave={(event) => { last.current = null; if (!guided.current) active.current = false; ring(event, false) }}
    >
      <div
        className="absolute"
        style={{
          left: fit.left, top: fit.top, width: width * fit.scale, height: height * fit.scale,
          maskImage: inside ? undefined : FADE,
          WebkitMaskImage: inside ? undefined : FADE,
          maskComposite: 'intersect',
          WebkitMaskComposite: 'source-in',
        }}
      >
        <div className="absolute inset-0 [isolation:isolate]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={scene.image} alt="" draggable={false} className="absolute inset-0 h-full w-full" style={{ transform: scene.mirrored ? 'scaleX(-1)' : undefined, filter: clean && !wipe ? 'saturate(1.08) contrast(1.05) brightness(1.03)' : undefined, transition: 'filter 900ms ease' }} />
        {mask && <PaintLayer mask={mask} paint={paint} mirrored={scene.mirrored} />}
        </div>
        <canvas ref={beforeRef} width={width} height={height} data-before className="pointer-events-none absolute inset-0 h-full w-full" style={{ opacity: comparing ? 1 : 0, clipPath: `inset(0 ${Math.min(100, Math.max(0, 100 - cut))}% 0 0)` }} />
        <canvas ref={dirtRef} width={width} height={height} className="absolute inset-0 h-full w-full transition-opacity duration-500" style={{ opacity: clean ? 0 : amount }} />
        {children}
        <canvas ref={foamRef} width={width} height={height} className="pointer-events-none absolute inset-0 h-full w-full" />
        {tool && clean && !still && !comparing && (
          <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            {scene.parts.slice(0, 4).map((item, index) => (
              <motion.path key={item.key} d="M0 -34C3 -8 8 -3 34 0C8 3 3 8 0 34C-3 8 -8 3 -34 0C-8 -3 -3 -8 0 -34Z" fill="#fff" initial={{ x: item.center[0] + 40, y: item.center[1] - 34, scale: 0, rotate: -30, opacity: 1 }} animate={{ scale: [0, 1.15, 0], rotate: 45, opacity: [1, 1, 0] }} transition={{ duration: 0.95, delay: 0.35 + index * 0.17 }} />
            ))}
          </svg>
        )}
        {beads && clean && !comparing && (
          <svg data-beads viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            <clipPath id={`${id}-wet`}>{scene.parts.filter((item) => !/wheel|tire|glass|light|window|windshield|grille/.test(item.key)).map((item) => <path key={item.key} d={item.d} />)}</clipPath>
            <g transform={scene.mirrored ? `translate(${width} 0) scale(-1 1)` : undefined}>
              <motion.g clipPath={`url(#${id}-wet)`} initial={{ opacity: still ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: still ? 0 : 0.7 }}>
                {drops.map(([x, y, r]) => (
                  <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
                    <ellipse rx={r} ry={r * 1.12} cy={r * 0.35} fill="#000" opacity=".28" />
                    <ellipse rx={r} ry={r * 1.12} fill="#dff1ff" fillOpacity=".34" stroke="#fff" strokeOpacity=".55" strokeWidth=".6" />
                    <circle cx={-r * 0.3} cy={-r * 0.4} r={r * 0.3} fill="#fff" />
                  </g>
                ))}
              </motion.g>
            </g>
          </svg>
        )}
        {flash && (
          <svg key={flash.at} data-flash viewBox={`0 0 ${width} ${height}`} className={`pointer-events-none absolute inset-0 h-full w-full ${wipe ? '' : '[mix-blend-mode:screen]'}`} aria-hidden>
            <motion.g transform={scene.mirrored ? `translate(${width} 0) scale(-1 1)` : undefined} initial={{ opacity: 0 }} animate={{ opacity: still ? [0.6, 0] : [0, 1, 0.35, 1, 0] }} transition={{ duration: 1.9, delay: 0.1 }}>
              {scene.parts.filter((item) => flash.parts.test(item.key)).map((item) => <path key={item.key} d={item.d} fill={wipe ? 'var(--brand)' : 'var(--mark)'} fillOpacity=".42" stroke={wipe ? 'var(--brand)' : 'var(--mark)'} strokeWidth={wipe ? 5 : 2.5} strokeLinejoin="round" />)}
            </motion.g>
          </svg>
        )}
        {clean && !still && !inside && (
          <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            <defs>
              <clipPath id={`${id}-body`}><path d={outline} /></clipPath>
              <linearGradient id={`${id}-shine`}><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
            </defs>
            <g transform={scene.mirrored ? `translate(${width} 0) scale(-1 1)` : undefined}>
              <g clipPath={`url(#${id}-body)`}>
                <motion.g initial={{ x: -260 }} animate={{ x: width + 260 }} transition={{ duration: 1.15, delay: 0.15, ease: 'easeInOut' }}>
                  <rect x="-110" y="-60" width="200" height={height + 120} fill={`url(#${id}-shine)`} transform="skewX(-22)" />
                </motion.g>
              </g>
              {scene.parts.filter((item) => /^(headlight|wheel|door-f|quarter|tailgate|trunk|hood)/.test(item.key)).slice(0, 5).map((item, index) => (
                <motion.path
                  key={item.key}
                  d="M0 -26C2.500 -6 6 -2.500 26 0C6 2.500 2.500 6 0 26C-2.500 6 -6 2.500 -26 0C-6 -2.500 -2.500 -6 0 -26Z"
                  fill="#fff"
                  initial={{ x: item.center[0], y: item.center[1] - 18, scale: 0, rotate: -30, opacity: 1 }}
                  animate={{ scale: [0, 1.1, 0], rotate: 40, opacity: [1, 1, 0] }}
                  transition={{ duration: 0.9, delay: 0.45 + index * 0.16 }}
                />
              ))}
            </g>
          </svg>
        )}
      </div>
      {inside && clean && !still && (
        <motion.div aria-hidden className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent" initial={{ left: '-40%' }} animate={{ left: '110%' }} transition={{ duration: 1.1, ease: 'easeInOut' }} />
      )}
      {clean && !comparing && spots?.map((spot) => {
        const [x, y] = [fit.left + spot.at[0] * fit.scale, fit.top + spot.at[1] * fit.scale]
        const { clientWidth: bw = 0, clientHeight: bh = 0 } = boxRef.current || {}
        if (x < 22 || y < 60 || x > bw - 22 || y > bh - 74) return null
        // The name goes to the side that has room for it.
        const left = x > bw * 0.62
        return (
          <motion.button
            key={spot.id}
            type="button"
            data-choice={spot.id}
            aria-pressed={spot.on}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onSpot?.(spot.id)}
            initial={still ? false : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: still ? 0 : 0.6, duration: 0.3 }}
            className={`absolute flex h-11 items-center gap-1.5 ${left ? 'flex-row-reverse' : ''}`}
            style={{ [left ? 'right' : 'left']: left ? bw - x - 22 : x - 22, top: y - 22 }}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center">
              <span className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-white shadow-[0_2px_10px_rgba(0,0,0,0.45)] transition ${spot.on ? 'bg-[var(--brand)] text-[var(--on-brand)]' : 'bg-white text-black'}`}>{spot.on ? <Check className="h-4 w-4" strokeWidth={3.5} /> : <Plus className="h-4 w-4" strokeWidth={3} />}</span>
            </span>
            <span className="hidden whitespace-nowrap rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-white backdrop-blur sm:block">{spot.label}</span>
          </motion.button>
        )
      })}
      {comparing && (
        <div data-compare role="slider" tabIndex={0} aria-label="Before and after" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(split * 100)} onKeyDown={(event) => { if (event.key === 'ArrowLeft') setSplit((value) => Math.max(0.02, value - 0.05)); if (event.key === 'ArrowRight') setSplit((value) => Math.min(0.98, value + 0.05)) }} className="absolute inset-y-0 w-11 -translate-x-1/2 cursor-ew-resize outline-none [touch-action:none]" style={{ left: `${split * 100}%` }}>
          <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_12px_#000]" />
          <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow-xl"><ChevronsLeftRight className="h-5 w-5" /></span>
          <span className="absolute right-full top-[24%] mr-1 bg-black/70 px-2 py-1 text-xs font-bold text-white">Before</span>
          <span className="absolute left-full top-[24%] ml-1 bg-black/70 px-2 py-1 text-xs font-bold text-white">After</span>
        </div>
      )}
      {look && (
        <>
          {tool === 'vacuum' && (
            <svg ref={hoseRef} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-500 ${ready && !clean ? '' : 'opacity-0'}`}>
              {([['#17191c', 0.62, ''], ['#4b525a', 0.54, '3 5'], ['rgba(255,255,255,0.16)', 0.14, '']] as const).map(([color, wide, dash]) => <path key={color} fill="none" stroke={color} strokeWidth={brush * wide * fit.scale} strokeDasharray={dash || undefined} />)}
            </svg>
          )}
          <div ref={toolRef} data-tool-in-hand={tool} aria-hidden className={`pointer-events-none absolute left-0 top-0 h-0 w-0 transition-opacity duration-500 ${ready && !clean ? '' : 'opacity-0'}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={look.image} alt="" draggable={false} className={`absolute max-w-none drop-shadow-[0_10px_14px_rgba(0,0,0,0.4)] ${tool === 'vacuum' && !still ? 'animate-[spin_0.7s_linear_infinite]' : ''}`} style={{ width: look.size * brush * fit.scale, height: look.size * brush * fit.scale, left: -look.grip[0] * look.size * brush * fit.scale, top: -look.grip[1] * look.size * brush * fit.scale, transformOrigin: `${look.grip[0] * 100}% ${look.grip[1] * 100}%` }} />
          </div>
        </>
      )}
      <div ref={ringRef} aria-hidden className="pointer-events-none absolute left-0 top-0 rounded-full border-2 border-white/90 bg-white/10 opacity-0 shadow-[0_0_24px_rgba(255,255,255,0.35)] transition-opacity" style={{ width: brush * 1.7 * fit.scale, height: brush * 1.7 * fit.scale }} />
    </div>
  )
})

const pictures = new Map<string, Promise<HTMLImageElement>>()
export function load(src: string): Promise<HTMLImageElement> {
  const known = pictures.get(src)
  if (known) return known
  const next = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
  pictures.set(src, next)
  return next
}

/** Water drops in fixed places, so they do not jump around between renders. */
function scatter(width: number, height: number): Array<[number, number, number]> {
  let seed = 7
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 420 }, () => [Math.round(next() * width), Math.round(next() * height), Math.round((1.1 + next() ** 3 * 4.2) * 10) / 10])
}

/** Takes the dirt off the dirty picture, so any paint color can sit under it. */
function lift(mud: HTMLImageElement, base: HTMLImageElement, width: number, height: number, mirrored: boolean): HTMLCanvasElement {
  const sheet = (image: HTMLImageElement) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const pen = canvas.getContext('2d', { willReadFrequently: true })!
    if (mirrored) {
      pen.translate(width, 0)
      pen.scale(-1, 1)
    }
    pen.drawImage(image, 0, 0, width, height)
    pen.setTransform(1, 0, 0, 1, 0, 0)
    return { canvas, pen, data: pen.getImageData(0, 0, width, height) }
  }
  const top = sheet(mud)
  const [a, b] = [top.data.data, sheet(base).data.data]
  for (let at = 0; at < a.length; at += 4) {
    const change = Math.max(Math.abs(a[at] - b[at]), Math.abs(a[at + 1] - b[at + 1]), Math.abs(a[at + 2] - b[at + 2]))
    a[at + 3] = Math.max(0, Math.min(255, (change - 6) * 6))
  }
  top.pen.putImageData(top.data, 0, 0)
  return top.canvas
}

/** Which squares of the picture hold dirt, found by comparing the dirty and the clean render. */
function dirtyCells(mud: HTMLImageElement, base: HTMLImageElement, width: number, height: number, mirrored: boolean): Set<number> {
  const columns = Math.floor(width / CELL)
  const rows = Math.floor(height / CELL)
  const read = (image: HTMLImageElement) => {
    const canvas = document.createElement('canvas')
    canvas.width = columns
    canvas.height = rows
    const pen = canvas.getContext('2d', { willReadFrequently: true })!
    pen.drawImage(image, 0, 0, columns, rows)
    return pen.getImageData(0, 0, columns, rows).data
  }
  const [a, b] = [read(mud), read(base)]
  const cells = new Set<number>()
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const at = (row * columns + column) * 4
      const change = Math.abs(a[at] - b[at]) + Math.abs(a[at + 1] - b[at + 1]) + Math.abs(a[at + 2] - b[at + 2])
      if (change > 36) cells.add(row * 1000 + (mirrored ? columns - 1 - column : column))
    }
  }
  return cells
}
