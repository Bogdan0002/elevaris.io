'use client'

import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Check, Droplets, RotateCcw, Sparkles } from 'lucide-react'
import { PARTS_SCENES, type PartsVehicle } from '@/lib/previews/specialty/parts-map'
import { concernsRequest, onStudio, useConcerns } from './concerns-store'
import { WashStage, load, type WashHandle } from './WashStage'
import { StageFrame, StudioSection, VehicleSwitch, settle, useNear } from './studio'
import { radius, useHeading, useSpecialty } from './shared'

type View = 'driver' | 'front' | 'rear'
const VIEWS: Array<{ id: View; label: string; short: string }> = [
  { id: 'driver', label: 'Side', short: 'Side' },
  { id: 'front', label: 'Front', short: 'Front' },
  { id: 'rear', label: 'Rear', short: 'Rear' },
]
const dirtyArt = (vehicle: PartsVehicle, view: View) => `/detail-studio/${vehicle}-${view === 'driver' ? 'side' : view}-dirty.webp`

/** Detailers: the visitor washes a muddy truck or car, then picks what theirs needs. */
export function DetailStudio() {
  const { profile } = useSpecialty()
  const heading = useHeading()
  const still = Boolean(useReducedMotion())
  const data = profile.detailStudio
  const list = useConcerns()
  const [vehicle, setVehicle] = useState<PartsVehicle>('truck')
  const [view, setView] = useState<View>('driver')
  const [touched, setTouched] = useState(false)
  const [done, setDone] = useState<Record<string, boolean>>({})
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const wash = useRef<WashHandle>(null)
  const [near, wake] = useNear(sectionRef)
  const key = `${vehicle}-${view}`
  const level = data?.levels.find((item) => list.some((entry) => entry.id === `level:${item.id}`))
  const picked = (id: string) => list.some((entry) => entry.id === `detail:${id}`)

  useEffect(() => {
    if (!near) return
    const timer = window.setTimeout(() => VIEWS.forEach((item) => {
      void load(dirtyArt(vehicle, item.id)).catch(() => undefined)
      void load(PARTS_SCENES[vehicle][item.id].image).catch(() => undefined)
    }), 600)
    return () => window.clearTimeout(timer)
  }, [near, vehicle])

  const toggle = (id: string) => {
    const choice = data?.choices.find((item) => item.id === id)
    if (!choice) return
    if (picked(id)) concernsRequest.remove(`detail:${id}`)
    else concernsRequest.put({ id: `detail:${id}`, area: choice.group, label: choice.label, option: choice.option })
  }
  const latest = useRef({ toggle, picked })
  latest.current = { toggle, picked }
  useEffect(() => onStudio((target) => {
    wake()
    if (target.view && target.view !== 'passenger') setView(target.view as View)
    if (target.pick && !latest.current.picked(target.pick)) latest.current.toggle(target.pick)
  }), [wake])

  if (!data) return null
  const groups = Array.from(new Set(data.choices.map((item) => item.group)))
  const isClean = Boolean(done[key])

  return (
    <StudioSection
      id="detail-studio"
      copy={data}
      sectionRef={sectionRef}
      stage={(
        <StageFrame
          stageRef={stageRef}
          tabs={VIEWS}
          active={view}
          onTab={(id) => { setView(id as View); settle(stageRef.current, still) }}
          footer={(
            <div className="border-t border-white/10 bg-[var(--bg)] p-3">
              <p className="mb-2 text-xs font-semibold text-white/70">How dirty is yours?</p>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="How dirty is it">
                {data.levels.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-level={item.id}
                    aria-pressed={level?.id === item.id}
                    onClick={() => {
                      data.levels.forEach((other) => other.id !== item.id && concernsRequest.remove(`level:${other.id}`))
                      if (level?.id === item.id) concernsRequest.remove(`level:${item.id}`)
                      else concernsRequest.put({ id: `level:${item.id}`, area: 'Condition', label: item.label, option: '' })
                    }}
                    className={`${radius} min-h-11 border px-2 py-1.5 text-[13px] font-semibold leading-tight transition ${level?.id === item.id ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.25)] text-white' : 'border-white/15 text-white/75 hover:border-white/40'}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        >
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(var(--brand-rgb),0.22),transparent_62%)]" />
          {near && (
            <WashStage
              ref={wash}
              scene={PARTS_SCENES[vehicle][view]}
              dirty={dirtyArt(vehicle, view)}
              sceneKey={key}
              amount={level?.amount ?? 1}
              still={still}
              onTouch={() => setTouched(true)}
              onDone={() => setDone((value) => ({ ...value, [key]: true }))}
            />
          )}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
            <p className={`${heading} pt-2 text-xl text-white [text-shadow:0_1px_8px_#000] sm:text-3xl`} aria-live="polite">
              {isClean ? data.doneTitle : touched ? data.washingTitle : data.dragTitle}
            </p>
            <VehicleSwitch vehicle={vehicle} onPick={setVehicle} />
          </div>
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-end">
            <button
              type="button"
              data-wash-all
              onClick={() => {
                setTouched(true)
                if (isClean) {
                  wash.current?.dirtyAgain()
                  setDone((value) => ({ ...value, [key]: false }))
                } else wash.current?.washAll()
              }}
              className={`${radius} pointer-events-auto flex h-11 items-center gap-2 border border-white/25 bg-black/65 px-4 text-[13px] font-bold text-white backdrop-blur transition hover:border-white/70`}
            >
              {isClean ? <><RotateCcw className="h-4 w-4" /> Get it dirty again</> : <><Droplets className="h-4 w-4" /> Wash it for me</>}
            </button>
          </div>
        </StageFrame>
      )}
      side={(
        <div className={`${radius} border border-white/10 bg-[var(--bg)] p-4 md:p-5`}>
          <p className={`${heading} flex items-center gap-2 text-2xl text-white`}><Sparkles className="h-5 w-5 text-[var(--mark)]" /> {data.choiceTitle}</p>
          {groups.map((group) => (
            <div key={group} className="mt-3.5">
              <p className="mb-1.5 text-xs font-semibold text-white/65">{group}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {data.choices.filter((item) => item.group === group).map((item) => {
                  const on = picked(item.id)
                  return (
                    <button key={item.id} type="button" data-choice={item.id} aria-pressed={on} onClick={() => toggle(item.id)} className={`${radius} flex min-h-[3.25rem] items-center gap-2.5 border px-3 py-2 text-left text-sm font-semibold leading-tight transition ${on ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.25)] text-white' : 'border-white/15 text-white/85 hover:border-white/40'}`}>
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${on ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/35'}`}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}</span>
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      canSend={() => concernsRequest.put({ id: 'vehicle-kind', area: 'Vehicle', label: vehicle === 'truck' ? 'Pickup' : 'Car', option: '' })}
    />
  )
}
