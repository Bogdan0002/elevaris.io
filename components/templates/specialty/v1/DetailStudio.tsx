'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, ChevronsLeftRight, Droplets, RotateCcw, Sparkles, Wind } from 'lucide-react'
import { PARTS_SCENES, type PartsScene, type PartsVehicle } from '@/lib/previews/specialty/parts-map'
import { concernsRequest, onStudio, useConcerns } from './concerns-store'
import { PAINTS, PaintSwatches } from './Showroom'
import { WashStage, load, type WashHandle } from './WashStage'
import { StageFrame, StudioSection, VehicleSwitch, settle, useNear } from './studio'
import { radius, useHeading, useSpecialty } from './shared'

type View = 'driver' | 'front' | 'rear' | 'inside'
const VIEWS: Array<{ id: View; label: string; short: string }> = [
  { id: 'driver', label: 'Side', short: 'Side' },
  { id: 'front', label: 'Front', short: 'Front' },
  { id: 'rear', label: 'Rear', short: 'Rear' },
  { id: 'inside', label: 'Inside', short: 'Inside' },
]
const CABIN: PartsScene = { image: '/machine-studio/cabin-clean.webp', lit: '', size: [924, 576], frame: [0, 0, 924, 576], parts: [] }
const face = (view: View) => (view === 'driver' ? 'side' : view)
const sceneOf = (vehicle: PartsVehicle, view: View) => (view === 'inside' ? CABIN : PARTS_SCENES[vehicle][view])
const dirtyArt = (vehicle: PartsVehicle, view: View) => (view === 'inside' ? '/machine-studio/cabin-dirty.webp' : `/detail-studio/${vehicle}-${face(view)}-dirty.webp`)

/** What the picture does when a service is picked: where to look, which parts light up, and whether it gets cleaned. */
const SHOW: Record<string, { view?: View; parts?: RegExp; clean?: boolean }> = {
  exterior: { parts: /./, clean: true },
  correction: { parts: /door|fender|hood|quarter|bed|trunk|tailgate/, clean: true },
  ceramic: { parts: /door|fender|hood|quarter|bed|trunk|tailgate|roof/, clean: true },
  wheels: { view: 'driver', parts: /wheel|tire/ },
  headlights: { view: 'front', parts: /headlight/ },
  engine: { view: 'front', parts: /hood/ },
  interior: { view: 'inside', clean: true },
  pets: { view: 'inside', clean: true },
}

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
  const [percent, setPercent] = useState(0)
  const [paint, setPaint] = useState('white')
  const [compare, setCompare] = useState(false)
  const [flash, setFlash] = useState<{ parts: RegExp; at: number; label: string } | null>(null)
  const [auto, setAuto] = useState<string | null>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const wash = useRef<WashHandle>(null)
  const [near, wake] = useNear(sectionRef)
  const inside = view === 'inside'
  const key = inside ? 'inside' : `${vehicle}-${view}`
  const level = data?.levels.find((item) => list.some((entry) => entry.id === `level:${item.id}`))
  const picked = (id: string) => list.some((entry) => entry.id === `detail:${id}`)

  useEffect(() => {
    if (!near) return
    const timer = window.setTimeout(() => VIEWS.forEach((item) => {
      void load(dirtyArt(vehicle, item.id)).catch(() => undefined)
      void load(sceneOf(vehicle, item.id).image).catch(() => undefined)
    }), 600)
    return () => window.clearTimeout(timer)
  }, [near, vehicle])

  const toggle = (id: string) => {
    const choice = data?.choices.find((item) => item.id === id)
    if (!choice) return
    if (picked(id)) concernsRequest.remove(`detail:${id}`)
    else {
      concernsRequest.put({ id: `detail:${id}`, area: choice.group, label: choice.label, option: choice.option })
      const show = SHOW[id]
      if (!show) return
      const next = show.view || (inside ? 'driver' : view)
      const at = Date.now()
      setView(next)
      setCompare(false)
      setFlash({ parts: show.parts || /^$/, at, label: choice.label })
      if (show.clean) {
        setTouched(true)
        setAuto(`${next === 'inside' ? 'inside' : `${vehicle}-${next}`}#${at}`)
      }
    }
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
          onTab={(id) => { setView(id as View); setCompare(false); setFlash(null); settle(stageRef.current, still) }}
          footer={(
            <div className="grid gap-3 border-t border-white/10 bg-[var(--bg)] p-3 sm:grid-cols-[auto_1fr] sm:gap-6">
              {!inside && (
                <div>
                  <p className="mb-0.5 text-xs font-semibold text-white/70 sm:mb-1">What color is yours?</p>
                  <PaintSwatches value={paint} onPick={setPaint} />
                </div>
              )}
              <div className={inside ? 'sm:col-span-2' : ''}>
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
            </div>
          )}
        >
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(var(--brand-rgb),0.22),transparent_62%)]" />
          {near && (
            <WashStage
              ref={wash}
              scene={sceneOf(vehicle, view)}
              inside={inside}
              paint={paint}
              mask={inside ? undefined : `/machine-studio/${vehicle}-${face(view)}-paint.webp`}
              beads={!inside && picked('ceramic')}
              flash={flash}
              auto={auto}
              compare={compare}
              onProgress={setPercent}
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
              {isClean ? data.doneTitle : touched && percent > 0 ? data.washingTitle : inside ? 'Drag to vacuum it' : data.dragTitle}
              {touched && !isClean && percent > 0 && <span data-percent className="ml-2 text-[var(--mark)]">{percent}%</span>}
            </p>
            {!inside && <VehicleSwitch vehicle={vehicle} onPick={(next) => { setVehicle(next); setCompare(false) }} />}
          </div>
          <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-white/10"><div className="h-full bg-[var(--mark)] transition-[width] duration-200" style={{ width: `${isClean ? 100 : percent}%` }} /></div>
          {flash && (
            <motion.p key={flash.at} data-flash-label initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 3.6, times: [0, 0.08, 0.85, 1] }} className={`${radius} pointer-events-none absolute left-3 top-14 flex items-center gap-2 bg-[var(--brand)] px-3 py-2 text-[13px] font-bold text-[var(--on-brand)] shadow-lg sm:bottom-3 sm:top-auto`}><Check className="h-4 w-4" strokeWidth={3} /> {flash.label}</motion.p>
          )}
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-end gap-2">
            {isClean && (
              <button type="button" data-compare-toggle aria-pressed={compare} onClick={() => { setCompare((value) => !value); setFlash(null) }} className={`${radius} pointer-events-auto flex h-11 items-center gap-2 border px-4 text-[13px] font-bold backdrop-blur transition ${compare ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/25 bg-black/65 text-white hover:border-white/70'}`}>
                <ChevronsLeftRight className="h-4 w-4" /> Before / after
              </button>
            )}
            <button
              type="button"
              data-wash-all
              onClick={() => {
                setTouched(true)
                setCompare(false)
                if (isClean) {
                  wash.current?.dirtyAgain()
                  setDone((value) => ({ ...value, [key]: false }))
                } else wash.current?.washAll()
              }}
              className={`${radius} pointer-events-auto flex h-11 items-center gap-2 border border-white/25 bg-black/65 px-4 text-[13px] font-bold text-white backdrop-blur transition hover:border-white/70`}
            >
              {isClean ? <><RotateCcw className="h-4 w-4" /> <span className="sm:hidden">Again</span><span className="hidden sm:inline">Get it dirty again</span></> : inside ? <><Wind className="h-4 w-4" /> Vacuum it for me</> : <><Droplets className="h-4 w-4" /> Wash it for me</>}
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
      canSend={() => concernsRequest.put({ id: 'vehicle-kind', area: 'Vehicle', label: `${paint === 'white' ? '' : `${PAINTS.find((item) => item.id === paint)?.label} `}${vehicle === 'truck' ? 'pickup' : 'car'}`.replace(/^./, (letter) => letter.toUpperCase()), option: '' })}
    />
  )
}
