'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { DoorClosed, DoorOpen, Minus, Plus } from 'lucide-react'
import { designImage, designPhrase, type FenceDesign } from '@/lib/fence/design'
import { drawPlan } from '@/lib/fence/request'
import { readRoute, type Sketch } from '@/lib/fence/route'
import type { PlanView } from '@/lib/fence/view'
import { PlanDrawing } from './PlanDrawing'
import type { StageStatus } from './StageView'
import type { YardStage, YardView as Viewpoint } from './scene/yardStage'
import s from './fence.module.css'
import p from './planner.module.css'

/**
 * The drawn line in 3D. It loads behind the plan while someone is still drawing, stays asleep until it is shown, and
 * is one and the same scene until the planner closes.
 */
export function YardView({ design, sketch, shown, from, active, onRun, stage, status, onStatus }: {
  design: FenceDesign
  sketch: Sketch
  shown: boolean
  /** What the flat plan shows, so the first look starts from the same place. */
  from: PlanView | null
  active: string | null
  onRun: (id: string | null) => void
  stage: MutableRefObject<YardStage | null>
  status: StageStatus
  onStatus: (status: StageStatus) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const letters = useRef<HTMLDivElement>(null)
  const latest = useRef({ design, sketch, onRun, onStatus })
  latest.current = { design, sketch, onRun, onStatus }
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState<Viewpoint | null>('whole')
  const [open, setOpen] = useState(false)
  const [houseHidden, setHouseHidden] = useState(false)
  const reading = readRoute(sketch)
  const placed = Boolean(reading.gate)
  const swings = status === 'live' && placed && Boolean(stage.current?.canSwing())

  useEffect(() => {
    let stopped = false
    let made: YardStage | null = null
    const canvas = document.createElement('canvas')
    canvas.className = p.canvas
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', 'Live 3D view of your drawn fence. Use the arrow keys to look around, plus and minus to zoom.')
    box.current!.prepend(canvas)
    latest.current.onStatus('loading')

    import('./scene/yardStage')
      .then(({ createYardStage }) => {
        if (stopped) return
        made = createYardStage(canvas, {
          design: latest.current.design,
          sketch: latest.current.sketch,
          reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
          onRun: (id) => latest.current.onRun(id),
          onMove: () => setView(null),
          onHouse: setHouseHidden,
          onMarks: (marks) => {
            const seen = new Map(marks.map((mark) => [mark.id, mark]))
            Array.from(letters.current?.children ?? []).forEach((child) => {
              const element = child as HTMLElement
              const mark = seen.get(element.dataset.id!)
              element.style.visibility = mark ? 'visible' : 'hidden'
              if (mark) element.style.transform = `translate(${mark.x.toFixed(1)}px, ${mark.y.toFixed(1)}px)`
            })
          },
          onReady: () => {
            if (stopped || !made) return
            // Whatever changed while it was loading.
            made.setDesign(latest.current.design)
            made.setSketch(latest.current.sketch)
            stage.current = made
            canvas.dataset.live = ''
            latest.current.onStatus('live')
          },
          onLost: () => {
            if (stopped) return
            stage.current = null
            delete canvas.dataset.live
            if (attempt < 2) setAttempt(attempt + 1)
            else latest.current.onStatus('simple')
          },
        })
        // The automated checks measure the real geometry through this.
        ;(window as unknown as { __yardStage: YardStage }).__yardStage = made
      })
      .catch((error) => {
        if (process.env.NODE_ENV !== 'production') console.warn('No 3D:', error)
        if (!stopped) latest.current.onStatus('simple')
      })

    return () => {
      stopped = true
      stage.current = null
      made?.dispose()
      canvas.remove()
    }
  }, [attempt, stage])

  useEffect(() => { stage.current?.setDesign(design) }, [design, stage])
  useEffect(() => { stage.current?.setSketch(sketch) }, [sketch, stage])
  useEffect(() => { stage.current?.setActive(active) }, [active, stage, status])
  useEffect(() => { if (!placed) setOpen(false) }, [placed])
  const start = useRef(from)
  start.current = from
  useEffect(() => {
    if (shown && status === 'live') stage.current?.arrive(start.current)
  }, [shown, status, stage])

  function look(next: Viewpoint) {
    setView(next)
    stage.current?.view(next)
  }
  function swing(next: boolean) {
    setOpen(next)
    stage.current?.setGateOpen(next)
  }

  const views: [Viewpoint, string][] = [['whole', 'Fit'], ['aerial', 'Aerial'], ['yard', 'Yard view'], ...(placed ? [['gate', 'Gate detail'] as [Viewpoint, string]] : [])]
  return (
    <div className={p.space} data-shown={shown || undefined} data-status={status}>
      <div className={p.box} ref={box} />
      {status === 'live' && <div className={p.letters} ref={letters} aria-hidden>{reading.points.map(({ point, name }) => <span key={point.id} data-id={point.id}><b>{name}</b></span>)}</div>}
      {status === 'live' && (
        <>
          <div className={p.spaceTop}>
            <p className={p.tag}>Approximate 3D fence layout · surroundings illustrative</p>
            {placed && (swings
              ? <button type="button" className={s.chip} data-strong onClick={() => swing(!open)}>{open ? <DoorClosed size={18} aria-hidden /> : <DoorOpen size={18} aria-hidden />} {open ? 'Close gate' : 'Open gate'}</button>
              : <p className={p.tag}>Gate shown closed. The installer checks which way it can open.</p>)}
          </div>
          {houseHidden && <p className={p.houseNote}>House hidden so you can see the fence</p>}
          <div className={p.spaceBottom}>
            <div className={s.views} role="group" aria-label="Viewpoint">
              {views.map(([id, name]) => <button type="button" key={id} aria-pressed={view === id} aria-label={name} onClick={() => look(id)}>{id === 'gate' ? <>Gate<span className={p.wide}>&nbsp;detail</span></> : id === 'yard' ? <>Yard<span className={p.wide}>&nbsp;view</span></> : name}</button>)}
            </div>
            <div className={`${s.zoom} ${p.wideFlex}`} role="group" aria-label="Zoom">
              <button type="button" aria-label="Zoom out" onClick={() => stage.current?.zoom(-1)}><Minus size={18} aria-hidden /></button>
              <button type="button" aria-label="Zoom in" onClick={() => stage.current?.zoom(1)}><Plus size={18} aria-hidden /></button>
            </div>
          </div>
        </>
      )}
      {status === 'simple' && (
        <div className={p.flat}>
          <p role="status">3D isn’t available on this device. This is your plan with its measurements, and everything else still works.</p>
          {reading.ok && <PlanDrawing plan={drawPlan(sketch)} />}
          <figure><img src={designImage(design, 'small')} width={360} height={240} alt="" /><figcaption>{designPhrase(design)}</figcaption></figure>
        </div>
      )}
    </div>
  )
}
