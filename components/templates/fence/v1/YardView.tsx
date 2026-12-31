'use client'

import { useEffect, useRef, useState } from 'react'
import { DoorClosed, DoorOpen, Home, Minus, Moon, Plus, RotateCcw, Sun } from 'lucide-react'
import type { FenceDesign } from '@/lib/fence/design'
import type { Track } from '@/lib/fence/events'
import type { Property } from '@/lib/fence/property'
import { readRoute, type Sketch } from '@/lib/fence/route'
import type { PlanView } from '@/lib/fence/view'
import { Scene, type SceneStatus } from './Scene'
import { SketchDrawing } from './PlanDrawing'
import type { YardStage, YardView as Viewpoint } from './scene/yardStage'
import t from './studio.module.css'

/** The drawn line in 3D, on the sample yard or on what is known about the real one. Without 3D it is a drawing. */
export function YardView({ design, sketch, property, from, holder, status, onStatus, track }: {
  design: FenceDesign
  sketch: Sketch
  property: Property
  /** What the flat plan showed, so the first look starts from the same place. */
  from: PlanView | null
  holder: React.MutableRefObject<YardStage | null>
  status: SceneStatus
  onStatus: (status: SceneStatus) => void
  track: Track
}) {
  const letters = useRef<HTMLDivElement>(null)
  const [again, setAgain] = useState(0)
  const [view, setView] = useState<Viewpoint | null>('whole')
  const [open, setOpen] = useState(false)
  const [dusk, setDusk] = useState(false)
  const [house, setHouse] = useState(true)
  const [veiled, setVeiled] = useState(false)
  const now = useRef({ design, sketch, from, dusk, house })
  now.current = { design, sketch, from, dusk, house }
  const reading = readRoute(sketch)
  const live = status === 'live'
  const placed = reading.gates.length > 0
  const swings = live && placed && Boolean(holder.current?.canOpen())

  useEffect(() => { holder.current?.setDesign(design) }, [design, holder])
  useEffect(() => { holder.current?.setSketch(sketch) }, [sketch, holder])
  useEffect(() => { if (!placed) setOpen(false) }, [placed])

  function look(next: Viewpoint) {
    setView(next)
    holder.current?.view(next, view === next)
    track('view_changed', { place: 'yard-3d', view: next === 'whole' ? 'start' : next === 'yard' ? 'eye' : next })
  }

  if (status === 'simple') return (
    <div className={t.view} data-status={status}>
      <div className={t.paper}><SketchDrawing sketch={sketch} /></div>
      <div className={t.noScene}>
        <p>3D can’t run here right now. Your line and all lengths are safe.</p>
        <button type="button" className={t.chip} onClick={() => { onStatus('loading'); setAgain(again + 1) }}><RotateCcw size={16} aria-hidden /> Retry 3D</button>
      </div>
    </div>
  )
  return (
    <div className={t.view} data-status={status} data-yard>
      <Scene<YardStage>
        stage={holder} place="yard-3d" label="Live 3D view of your drawn fence." again={again} onStatus={onStatus} track={track}
        make={async (canvas, life) => {
          const { createYardStage } = await import('./scene/yardStage')
          return createYardStage(canvas, {
            design: now.current.design, sketch: now.current.sketch, property: property.kind === 'real' ? property : undefined,
            onMove: () => setView(null), onHouse: setVeiled, ...life,
            onMarks: (marks) => {
              const seen = new Map(marks.map((mark) => [mark.id, mark]))
              Array.from(letters.current?.children ?? []).forEach((child) => {
                const element = child as HTMLElement
                const mark = seen.get(element.dataset.id!)
                element.style.visibility = mark ? 'visible' : 'hidden'
                if (mark) element.style.transform = `translate(${mark.x.toFixed(1)}px, ${mark.y.toFixed(1)}px)`
              })
            },
          })
        }}
        onReady={(scene) => { scene.setDesign(now.current.design); scene.setSketch(now.current.sketch); scene.setDusk(now.current.dusk); scene.showHouse(now.current.house); scene.arrive(now.current.from) }}
      />
      {status === 'loading' && <p className={t.loading}>Building your fence in 3D</p>}
      <div className={t.letters} ref={letters} aria-hidden>
        {reading.points.map(({ point, name }) => <span key={point.id} data-id={point.id}><b>{name}</b></span>)}
        {reading.runs.map((run) => <span key={run.id} data-id={run.id} data-run><b>{Math.round(run.lengthFt)} ft</b></span>)}
      </div>
      {live && (
        <>
          <div className={t.side}>
            <button type="button" className={t.tool} aria-pressed={dusk} onClick={() => { setDusk(!dusk); holder.current?.setDusk(!dusk) }} aria-label="Evening light">{dusk ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}</button>
            {property.house && <button type="button" className={t.tool} aria-pressed={house} aria-label="Always show the whole house" title="Always show the whole house" onClick={() => { setHouse(!house); holder.current?.showHouse(!house) }}><Home size={20} aria-hidden /></button>}
            <span className={t.wideOnly} role="group" aria-label="Zoom">
              <button type="button" className={t.tool} aria-label="Zoom in" onClick={() => holder.current?.zoom(1)}><Plus size={20} aria-hidden /></button>
              <button type="button" className={t.tool} aria-label="Zoom out" onClick={() => holder.current?.zoom(-1)}><Minus size={20} aria-hidden /></button>
            </span>
          </div>
          {veiled && <p className={t.veiled}>House shown as an outline so you can see the fence behind it</p>}
          <div className={t.views} role="group" aria-label="Viewpoint">
            {([['whole', 'Whole yard'], ['aerial', 'From above'], ['yard', 'Eye level'], ...(placed ? [['gate', reading.gates.length < 2 ? 'Gate' : view === 'gate' ? 'Next gate' : 'Gates']] : [])] as [Viewpoint, string][]).map(([id, name]) => <button type="button" key={id} className={t.chip} aria-pressed={view === id} onClick={() => look(id)}>{name}</button>)}
            {swings && <button type="button" className={t.chip} onClick={() => { setOpen(!open); holder.current?.setGateOpen(!open) }}>{open ? <DoorClosed size={17} aria-hidden /> : <DoorOpen size={17} aria-hidden />} {open ? 'Close' : 'Open'}</button>}
          </div>
        </>
      )}
    </div>
  )
}
