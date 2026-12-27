'use client'

import { useState } from 'react'
import { ArrowRight, Columns2, RotateCcw, Check } from 'lucide-react'
import { useSpecialty } from '../shared'
import { describe, factory, lifts, paints, quoteValues, tires, wheels, type Build } from './build'
import { TruckRender, WheelSample } from './TruckRender'
import { Comparison } from './Comparison'
import s from './truck.module.css'

const groups = [
  { key: 'wheel', label: 'Wheels', options: wheels },
  { key: 'tire', label: 'Tires', options: tires },
  { key: 'paint', label: 'Paint', options: paints.map(p => p.name) },
] as const

export default function TruckBuilder({ build, onChange }: { build: Build; onChange: (build: Build) => void }) {
  const { requestQuote } = useSpecialty()
  const [compare, setCompare] = useState(false)
  const [tab, setTab] = useState(0)
  const change = (key: keyof Build, value: number) => onChange({ ...build, [key]: value })
  return (
    <div className={s.builder}>
      <div className={s.viewer} data-truck-controls>
        <div className={s.tools}>
          <b>Ford F-250</b>
          <button type="button" aria-pressed={compare} onClick={() => setCompare(!compare)}><Columns2 size={16}/>Compare</button>
          <button type="button" onClick={() => { onChange(factory); setCompare(false); setTab(0) }}><RotateCcw size={15}/>Reset</button>
        </div>
        <Comparison styles={s} compare={compare} before={<TruckRender build={factory}/>}><TruckRender build={build}/></Comparison>
        <div className={s.suspension}>
          <p>Suspension height <strong>{lifts[build.lift]}</strong></p>
          <input type="range" aria-label="Suspension height" aria-valuetext={lifts[build.lift]} min="0" max="4" step="1" value={build.lift}
            style={{ backgroundImage: `linear-gradient(90deg, var(--brand) ${build.lift*25}%, #424748 ${build.lift*25}%)` }}
            onChange={event => change('lift', event.target.valueAsNumber)}/>
          <div className={s.ticks}>
            {lifts.map((label, index) => <button type="button" key={label} aria-label={label} aria-pressed={build.lift === index} onClick={() => change('lift', index)}>{index < 2 ? label : (index-1)*2+'″'}</button>)}
          </div>
        </div>
      </div>
      <div className={s.options}>
        <div className={s.tabs}>{groups.map(({ label }, i) => <button type="button" key={label} aria-pressed={tab === i} onClick={() => setTab(i)}>{label}</button>)}</div>
        {groups.map(({ key, label, options }, i) => (
          <fieldset key={key} className={tab === i ? s.chosen : ''}>
            <legend>{label} <strong>{options[build[key]]}</strong></legend>
            <div className={s.swatches}>
              {options.map((name, j) => <button type="button" key={name} title={name} aria-label={name} aria-pressed={build[key] === j} onClick={() => change(key, j)}>
                {key === 'paint' ? <span className={s.paint} style={{ backgroundColor: paints[j].hex }}>{build[key] === j && <Check size={18}/>}</span> : <>
                  <WheelSample index={j} wheel={key === 'tire' ? build.wheel : undefined}/><span>{name}</span>
                </>}
              </button>)}
            </div>
          </fieldset>
        ))}
      </div>
      <div className={s.summary}>
        <h3>Your build</h3>
        <dl aria-live="polite">
          {Object.entries(describe(build)).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <button type="button" data-tool-send className={s.primary} onClick={() => requestQuote('build', undefined, undefined, quoteValues(build))}>
          Get a quote for my build <ArrowRight size={17}/>
        </button>
      </div>
      <p className={s.note}>Visual examples only. The shop will confirm compatibility, available products and pricing for your truck.</p>
    </div>
  )
}
