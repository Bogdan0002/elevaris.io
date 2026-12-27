'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronRight, Columns2, Play, RotateCcw } from 'lucide-react'
import { Comparison } from '../Comparison'
import { WheelSample } from '../TruckRender'
import { RamRender } from './RamRender'
import { accessories, describe, duration, original, paints, rims, sequence, signature, stances, steps, tires, type Concept } from './options'
import s from './edition.module.css'

interface Props {
  build: Concept
  update: (build: Concept) => void
  step: number
  choose: (step: number) => void
  inquire: () => void
}

export default function Configurator({ build, update, step, choose, inquire }: Props) {
  const [compare, setCompare] = useState(false)
  const [frame, setFrame] = useState<number | null>(null)
  const [played, setPlayed] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])
  const playing = frame !== null
  const current = playing ? sequence[frame].build : build
  const details = describe(current)
  const cancel = () => timers.current.forEach(id => window.clearTimeout(id))
  useEffect(() => cancel, [])

  // Only move the viewport when the truck or the open controls would be obscured.
  function align() {
    requestAnimationFrame(() => {
      const el = stage.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const header = document.querySelector('header')?.getBoundingClientRect().bottom || 0
      const bottom = window.innerHeight - (window.innerWidth < 768 ? 130 : 94)
      const offset = Math.min(rect.top - header, Math.max(0, rect.bottom - bottom))
      if (Math.abs(offset) > 2) window.scrollBy({
        top: offset, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    })
  }
  function select(index: number) {
    choose(index)
    align()
  }

  const transform = () => {
    cancel()
    align()
    setCompare(false)
    setPlayed(true)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      update(signature)
      return
    }
    setFrame(0)
    timers.current = sequence.map(({ at }, i) => window.setTimeout(() => setFrame(i), at))
    timers.current.push(window.setTimeout(() => { update(signature); setFrame(null) }, duration))
  }

  function reset() {
    cancel()
    setFrame(null)
    setPlayed(false)
    setCompare(false)
    choose(0)
    update(original)
  }

  const toggle = (id: number) => update({ ...build, extras: build.extras.includes(id)
    ? build.extras.filter(i => i !== id) : [...build.extras, id].sort((a,b) => a-b) })

  return <>
    <div className={s.config} ref={stage}>
      <div className={s.viewer} data-stage={frame ?? 'idle'}>
        <div className={s.tools}>
          <span>RAM 1500 <small>/ Concept</small></span>
          <button type="button" disabled={playing} aria-pressed={compare} onClick={() => setCompare(!compare)}><Columns2/> Compare</button>
          <button type="button" onClick={reset}><RotateCcw/> Reset</button>
        </div>
        <Comparison compare={compare} styles={s} labels={['Factory RAM', 'Your Black Mountain']} before={<RamRender build={original}/>}>
          <RamRender build={current}/>
        </Comparison>
        <div className={s.play}>
          <button type="button" disabled={playing} onClick={transform}>
            {played && !playing ? <RotateCcw/> : <Play fill="currentColor"/>}
            {playing ? (frame ? '0' + frame + ' / ' + steps[frame-1] : 'Factory RAM') : played ? 'Replay transformation' : 'Transform my truck'}
          </button>
        </div>
      </div>

      <div className={s.panel}>
        <div className={s.steps} role="group" aria-label="Configuration steps">
          {steps.map((label,i) => <button key={label} type="button" aria-pressed={step === i} onClick={() => select(i)}><small>0{i+1}</small>{label}</button>)}
        </div>
        <fieldset className={s.picker} disabled={playing}>
          <legend>{step === 4 ? current.extras.length + ' accessories' : Object.values(details)[step]}</legend>
          {step === 0 && <div className={s.swatches}>
            {paints.map(({name,hex},i) => <button key={name} type="button" aria-label={name} title={name} aria-pressed={current.paint === i} onClick={() => update({ ...build, paint:i })}>
              <span style={{backgroundColor:hex}}/>
            </button>)}
          </div>}
          {step === 1 && <div className={s.range}>
            <input type="range" min="0" max="3" value={current.lift} aria-label="Suspension stance" aria-valuetext={details.Stance}
              style={{backgroundImage:'linear-gradient(to right,#EB2028 ' + current.lift * 100/3 + '%,#616369 0%)'}}
              onChange={e => update({ ...build, lift:e.currentTarget.valueAsNumber })}/>
            <div>{stances.map((label,i) => <button key={label} type="button" aria-pressed={current.lift===i} onClick={() => update({ ...build,lift:i })}>{label}</button>)}</div>
          </div>}
          {(step === 2 || step === 3) && <div className={s.samples}>
            {(step === 2 ? rims : tires).map((label,i) => <button type="button" key={label} aria-pressed={current[step === 2 ? 'wheel' : 'tire']===i} onClick={() => update({ ...build, [step === 2 ? 'wheel' : 'tire']:i })}>
              <WheelSample index={i} wheel={step === 3 ? current.wheel : undefined}/>{label}
            </button>)}
          </div>}
          {step === 4 && <div className={s.extras}>
            {accessories.map((name,i) => <button type="button" key={name} aria-pressed={current.extras.includes(i)} onClick={() => toggle(i)}><Check/>{name}</button>)}
          </div>}
        </fieldset>
        {step < 4 && <button className={s.next} type="button" onClick={() => select(step+1)}>Next · {steps[step+1]} <ChevronRight size={16}/></button>}
      </div>
    </div>

    <div className={s.summary}>
      <h3>Your Black Mountain</h3>
      <dl aria-live={playing ? 'off' : 'polite'}>
        {Object.entries(details).map(([field,text]) => <div key={field}><dt>{field}</dt><dd>{text}</dd></div>)}
      </dl>
      <button className={s.primary} type="button" disabled={playing} onClick={inquire}>Inquire about this build <ArrowUpRight/></button>
    </div>
    <p className={s.note}>Illustrative configurations only. Tecstar and participating dealerships confirm specifications, available options and pricing.</p>
  </>
}
