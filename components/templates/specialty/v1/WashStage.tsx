'use client'

import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { PartsScene } from '@/lib/previews/specialty/parts-map'

const CELL = 24
const DONE_AT = 0.72

export interface WashHandle {
  /** Washes the whole vehicle on its own. */
  washAll: () => void
  dirtyAgain: () => void
}

interface Saved { canvas: HTMLCanvasElement; left: Set<number>; total: number; done: boolean }

/** A dirty vehicle on top of the clean one. Dragging rubs the dirt off, and the last bits rinse away on their own. */
export const WashStage = forwardRef<WashHandle, {
  scene: PartsScene
  dirty: string
  sceneKey: string
  /** How strong the dirt is, 0 to 1. */
  amount: number
  still: boolean
  onDone: () => void
  onTouch: () => void
}>(function WashStage({ scene, dirty, sceneKey, amount, still, onDone, onTouch }, handle) {
  const id = useId().replace(/:/g, '')
  const boxRef = useRef<HTMLDivElement>(null)
  const dirtRef = useRef<HTMLCanvasElement>(null)
  const foamRef = useRef<HTMLCanvasElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const saved = useRef(new Map<string, Saved>())
  const current = useRef<Saved | null>(null)
  const bubbles = useRef<Array<{ x: number; y: number; r: number; born: number; life: number; vy: number }>>([])
  const frame = useRef(0)
  const run = useRef(0)
  const last = useRef<[number, number] | null>(null)
  const greeted = useRef(false)
  const [fit, setFit] = useState({ scale: 0, left: 0, top: 0 })
  const [clean, setClean] = useState(false)
  const [ready, setReady] = useState(false)
  const [width, height] = scene.size
  const brush = fit.scale && fit.scale < 0.55 ? 66 : 50
  const outline = useMemo(() => scene.parts.map((item) => item.d).join(' '), [scene])
  const callbacks = useRef({ onDone, onTouch })
  callbacks.current = { onDone, onTouch }

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const measure = () => {
      const { width: bw, height: bh } = box.getBoundingClientRect()
      const [fx, fy, fw, fh] = scene.frame
      const scale = Math.min((bw * 0.96) / fw, (bh * 0.8) / fh)
      setFit({ scale, left: bw / 2 - (fx + fw / 2) * scale, top: bh * 0.51 - (fy + fh / 2) * scale })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [scene])

  // Put the dirt on, or bring back the state this view was left in.
  useEffect(() => {
    let gone = false
    window.cancelAnimationFrame(run.current)
    last.current = null
    setReady(false)
    const paint = (state: Saved) => {
      const canvas = dirtRef.current
      if (gone || !canvas) return
      current.current = state
      const pen = canvas.getContext('2d')!
      pen.globalCompositeOperation = 'source-over'
      pen.clearRect(0, 0, width, height)
      pen.drawImage(state.canvas, 0, 0)
      setClean(state.done)
      setReady(true)
    }
    const known = saved.current.get(sceneKey)
    if (known) {
      paint(known)
      return () => { gone = true }
    }
    Promise.all([load(dirty), load(scene.image)]).then(([mud, base]) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const pen = canvas.getContext('2d')!
      if (scene.mirrored) {
        pen.translate(width, 0)
        pen.scale(-1, 1)
      }
      pen.drawImage(mud, 0, 0, width, height)
      pen.setTransform(1, 0, 0, 1, 0, 0)
      const left = dirtyCells(mud, base, width, height, Boolean(scene.mirrored))
      const state = { canvas, left, total: left.size, done: false }
      saved.current.set(sceneKey, state)
      paint(state)
    }).catch(() => undefined)
    return () => { gone = true }
  }, [sceneKey, dirty, scene, width, height])

  const drawFoam = useCallback(() => {
    const canvas = foamRef.current
    if (!canvas) return
    const pen = canvas.getContext('2d')!
    const now = performance.now()
    pen.clearRect(0, 0, width, height)
    bubbles.current = bubbles.current.filter((item) => now - item.born < item.life)
    for (const item of bubbles.current) {
      const age = (now - item.born) / item.life
      pen.globalAlpha = (1 - age) * 0.85
      pen.beginPath()
      pen.arc(item.x, item.y + item.vy * age, item.r * (1 - age * 0.4), 0, Math.PI * 2)
      pen.fillStyle = '#f4f9ff'
      pen.fill()
    }
    pen.globalAlpha = 1
    frame.current = bubbles.current.length ? window.requestAnimationFrame(drawFoam) : 0
  }, [width, height])
  useEffect(() => () => {
    window.cancelAnimationFrame(frame.current)
    window.cancelAnimationFrame(run.current)
  }, [])

  const finish = useCallback(() => {
    const state = current.current
    if (!state || state.done) return
    state.done = true
    window.cancelAnimationFrame(run.current)
    state.canvas.getContext('2d')!.clearRect(0, 0, width, height)
    setClean(true)
    callbacks.current.onDone()
  }, [width, height])

  const rub = useCallback((x: number, y: number) => {
    const state = current.current
    const canvas = dirtRef.current
    if (!state || !canvas || state.done) return
    const from = last.current || [x, y]
    const distance = Math.hypot(x - from[0], y - from[1])
    const steps = Math.max(1, Math.ceil(distance / (brush / 3)))
    const pens = [canvas.getContext('2d')!, state.canvas.getContext('2d')!]
    for (let step = 1; step <= steps; step += 1) {
      const px = from[0] + ((x - from[0]) * step) / steps
      const py = from[1] + ((y - from[1]) * step) / steps
      for (const pen of pens) {
        const soft = pen.createRadialGradient(px, py, brush * 0.45, px, py, brush)
        soft.addColorStop(0, 'rgba(0,0,0,1)')
        soft.addColorStop(1, 'rgba(0,0,0,0)')
        pen.globalCompositeOperation = 'destination-out'
        pen.fillStyle = soft
        pen.beginPath()
        pen.arc(px, py, brush, 0, Math.PI * 2)
        pen.fill()
      }
      const reach = Math.ceil(brush / CELL)
      const [cx, cy] = [Math.floor(px / CELL), Math.floor(py / CELL)]
      for (let row = cy - reach; row <= cy + reach; row += 1) {
        for (let column = cx - reach; column <= cx + reach; column += 1) {
          if (Math.hypot((column + 0.5) * CELL - px, (row + 0.5) * CELL - py) < brush * 0.85) state.left.delete(row * 1000 + column)
        }
      }
      if (!still) {
        for (let index = 0; index < 3; index += 1) {
          const angle = Math.random() * Math.PI * 2
          const spread = Math.random() * brush * 0.8
          bubbles.current.push({ x: px + Math.cos(angle) * spread, y: py + Math.sin(angle) * spread, r: 2.5 + Math.random() * 9, born: performance.now(), life: 450 + Math.random() * 600, vy: 10 + Math.random() * 34 })
        }
      }
    }
    last.current = [x, y]
    if (!frame.current && !still) frame.current = window.requestAnimationFrame(drawFoam)
    if (state.total && 1 - state.left.size / state.total >= DONE_AT) finish()
  }, [brush, drawFoam, finish, still])

  /** Moves the sponge along a list of points by itself. */
  const guide = useCallback((points: Array<[number, number]>, ms: number, then?: () => void) => {
    window.cancelAnimationFrame(run.current)
    last.current = null
    const lengths = points.slice(1).map((point, index) => Math.hypot(point[0] - points[index][0], point[1] - points[index][1]))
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
      rub(points[index][0] + (points[index + 1][0] - points[index][0]) * part, points[index][1] + (points[index + 1][1] - points[index][1]) * part)
      if (passed < 1 && !current.current?.done) run.current = window.requestAnimationFrame(tick)
      else {
        last.current = null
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
      window.setTimeout(() => guide([[fx + fw * 0.34, fy + fh * 0.5], [fx + fw * 0.6, fy + fh * 0.44]], 900), 350)
    }, { threshold: 0.6 })
    observer.observe(box)
    return () => observer.disconnect()
  }, [ready, scene, guide, still])

  useImperativeHandle(handle, () => ({
    washAll() {
      greeted.current = true
      if (still) return finish()
      const [fx, fy, fw, fh] = scene.frame
      const rows = Math.ceil(fh / (brush * 1.25))
      const points: Array<[number, number]> = []
      for (let row = 0; row <= rows; row += 1) {
        const y = fy + (fh * row) / rows
        points.push(...((row % 2 ? [[fx + fw, y], [fx, y]] : [[fx, y], [fx + fw, y]]) as Array<[number, number]>))
      }
      guide(points, 1900, finish)
    },
    dirtyAgain() {
      window.cancelAnimationFrame(run.current)
      saved.current.delete(sceneKey)
      current.current = null
      setClean(false)
      Promise.all([load(dirty), load(scene.image)]).then(([mud, base]) => {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const pen = canvas.getContext('2d')!
        if (scene.mirrored) {
          pen.translate(width, 0)
          pen.scale(-1, 1)
        }
        pen.drawImage(mud, 0, 0, width, height)
        const left = dirtyCells(mud, base, width, height, Boolean(scene.mirrored))
        const state = { canvas, left, total: left.size, done: false }
        saved.current.set(sceneKey, state)
        current.current = state
        const view = dirtRef.current?.getContext('2d')
        if (!view) return
        view.globalCompositeOperation = 'source-over'
        view.clearRect(0, 0, width, height)
        view.drawImage(canvas, 0, 0)
      }).catch(() => undefined)
    },
  }), [brush, dirty, finish, guide, height, scene, sceneKey, still, width])

  const point = (event: React.PointerEvent): [number, number] => {
    const box = dirtRef.current!.getBoundingClientRect()
    return [((event.clientX - box.left) / box.width) * width, ((event.clientY - box.top) / box.height) * height]
  }
  const ring = (event: React.PointerEvent, show: boolean) => {
    const node = ringRef.current
    const box = boxRef.current?.getBoundingClientRect()
    if (!node || !box) return
    node.style.opacity = show && !clean ? '1' : '0'
    node.style.transform = `translate(${event.clientX - box.left}px, ${event.clientY - box.top}px) translate(-50%, -50%)`
  }

  return (
    <div
      ref={boxRef}
      data-wash
      data-clean={clean}
      className={`absolute inset-0 select-none ${clean ? '' : 'cursor-none'}`}
      style={{ touchAction: 'pan-y' }}
      onPointerDown={(event) => {
        greeted.current = true
        window.cancelAnimationFrame(run.current)
        last.current = null
        if (event.pointerType === 'mouse') event.currentTarget.setPointerCapture(event.pointerId)
        callbacks.current.onTouch()
        rub(...point(event))
        ring(event, true)
      }}
      onPointerMove={(event) => {
        ring(event, event.pointerType === 'mouse' || event.buttons > 0)
        if (event.buttons || event.pointerType === 'touch') rub(...point(event))
      }}
      onPointerUp={(event) => { last.current = null; if (event.pointerType !== 'mouse') ring(event, false) }}
      onPointerCancel={(event) => { last.current = null; ring(event, false) }}
      onPointerLeave={(event) => { last.current = null; ring(event, false) }}
    >
      <div
        className="absolute"
        style={{
          left: fit.left, top: fit.top, width: width * fit.scale, height: height * fit.scale,
          maskImage: 'linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent), linear-gradient(transparent, #000 12%, #000 86%, transparent)',
          WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent), linear-gradient(transparent, #000 12%, #000 86%, transparent)',
          maskComposite: 'intersect',
          WebkitMaskComposite: 'source-in',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={scene.image} alt="" draggable={false} className="absolute inset-0 h-full w-full" style={{ transform: scene.mirrored ? 'scaleX(-1)' : undefined, filter: clean ? 'saturate(1.08) contrast(1.05) brightness(1.03)' : undefined, transition: 'filter 900ms ease' }} />
        <canvas ref={dirtRef} width={width} height={height} className="absolute inset-0 h-full w-full transition-opacity duration-500" style={{ opacity: clean ? 0 : amount }} />
        <canvas ref={foamRef} width={width} height={height} className="pointer-events-none absolute inset-0 h-full w-full" />
        {clean && !still && (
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
