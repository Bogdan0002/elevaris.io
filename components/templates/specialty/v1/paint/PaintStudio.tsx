'use client'

import { useEffect, useRef, useState } from 'react'
import { useInView } from 'framer-motion'
import { ArrowRight, Check, Columns2, RotateCcw } from 'lucide-react'
import type { PartsVehicle } from '@/lib/previews/specialty/parts-map'
import { concernsRequest, useConcerns } from '../concerns-store'
import { useSpecialty } from '../shared'
import { VehicleSwitch } from '../studio'
import { Comparison } from '../truck/Comparison'
import { colors, finishes, type Finish, type PaintColor, type PaintView } from './palette'
import { PaintVehicle } from './PaintVehicle'
import s from './paint.module.css'

export const rememberVehicle = (vehicle: PartsVehicle) => concernsRequest.put({
  id: 'vehicle-kind', area: 'Vehicle type', label: vehicle === 'car' ? 'Car' : 'Pickup', option: '',
})

const scopes = ['Whole vehicle', 'Selected panels', 'Restoration inquiry']
const views = [['driver', 'Side'], ['front', 'Front'], ['rear', 'Rear']] as const

export function PaintStudio({ vehicle, onVehicleChange, color, onColor: setColor, preset }: {
  color: PaintColor
  onColor: (color: PaintColor) => void
  vehicle: PartsVehicle
  onVehicleChange: (vehicle: PartsVehicle) => void
  preset?: { restoration: boolean }
}) {
  const { requestQuote } = useSpecialty()
  const list = useConcerns()
  const [finish, setFinish] = useState<Finish>('Metallic')
  const [scope, setScope] = useState(scopes[0])
  const [view, setView] = useState<PaintView>('driver')
  const [compare, setCompare] = useState(false)
  const [replay, setReplay] = useState(0)
  const stage = useRef<HTMLDivElement>(null)
  const lastPreset = useRef<typeof preset>()
  const visible = useInView(stage, { once: true, amount: 0.3 })
  const marked = list.filter(item => item.id.startsWith('damage:')).length

  function select(nextColor = color, nextFinish = finish, nextScope = scope) {
    setColor(nextColor)
    setFinish(nextFinish)
    setScope(nextScope)
    return savePaint(nextColor.name, nextFinish, nextScope, vehicle)
  }

  useEffect(() => {
    if (!preset || lastPreset.current === preset) return
    lastPreset.current = preset
    const next = preset.restoration ? scopes[2] : scopes[0]
    setScope(next)
    // Opening a problem sets the project type without submitting a default color.
    if (list.some(item => item.id === 'paint-spec')) savePaint(color.name, finish, next, vehicle)
  }, [preset, list, color, finish, vehicle])

  return <section className={s.wrap} aria-label="Paint studio">
    <div className={s.intro}>
      <h2>See your {vehicle === 'car' ? 'car' : 'truck'} <em>in a new color.</em></h2>
      <p>Pick a color and finish. Tap Compare and drag the handle to see the original alongside your idea.</p>
    </div>
    <div className={s.workbench}>
      <div className={s.viewer} ref={stage}>
        <div className={s.bar}>
          <div className={s.views} role="group" aria-label="Paint view">
            {views.map(([key, label]) => <button key={key} aria-pressed={key === view} onClick={() => setView(key)}>{label}</button>)}
          </div>
          <VehicleSwitch vehicle={vehicle} onPick={onVehicleChange} />
        </div>
        <Comparison compare={compare} labels={['Original', 'Your color']} styles={s} sliderLabel="Compare original and custom paint"
          before={<PaintVehicle vehicle={vehicle} view={view} />}>
          <PaintVehicle vehicle={vehicle} view={view} paint={visible ? { ...color, finish } : undefined} replay={replay} />
        </Comparison>
        <div className={s.tools}>
          <button aria-pressed={compare} onClick={() => setCompare(!compare)}><Columns2 /> Compare</button>
          <button onClick={() => { setCompare(false); setReplay(n => n + 1) }}><RotateCcw /> Replay paint</button>
        </div>
      </div>
      <div className={s.controls}>
        <div className={s.label}><span>Body color</span><strong aria-live="polite">{color.name}</strong></div>
        <div className={s.swatches} role="group" aria-label="Body color">
          {colors.map(item => <button key={item.hex} data-color={item.name} title={item.name} aria-label={item.name}
            aria-pressed={color === item} onClick={() => select(item)}>
            <span style={{ backgroundColor: item.hex }}>{color === item && <Check />}</span>
          </button>)}
        </div>
        <div className={s.label}>Finish</div>
        <div className={s.finishes} role="group" aria-label="Finish">
          {finishes.map(item => <button key={item} aria-pressed={item === finish} onClick={() => select(color, item)}>{item}</button>)}
        </div>
        <label className={s.label} htmlFor="paint-scope">Project</label>
        <select id="paint-scope" value={scope} onChange={event => select(color, finish, event.target.value)}>
          {scopes.map(item => <option key={item}>{item}</option>)}
        </select>
        <p>Illustrative colors and finishes. Ask the shop about availability and exact paint matching.</p>
        {!!marked && <p>{marked} damage {marked === 1 ? 'mark' : 'marks'} included in your request.</p>}
        <button data-paint-send className={s.primary} onClick={() => {
          const option = select()
          requestQuote(marked ? 'several' : option)
        }}>Request a project estimate <ArrowRight /></button>
      </div>
    </div>
  </section>
}

function savePaint(name: string, finish: Finish, scope: string, vehicle: PartsVehicle) {
  const option = scope === scopes[2] ? 'restoration' : 'custom'
  rememberVehicle(vehicle)
  concernsRequest.put({ id: 'paint-spec', area: 'Paint concept', label: name + ' · ' + finish + ' finish · ' + scope, option })
  return option
}
