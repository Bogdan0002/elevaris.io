'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Camera, Check } from 'lucide-react'
import { PARTS_SCENES, type PartShape, type PartsScene, type PartsVehicle } from '@/lib/previews/specialty/parts-map'
import type { DamageKind, StudioTarget } from '@/lib/previews/specialty/types'
import { concernsRequest, onStudio, useConcerns, type Concern } from './concerns-store'
import { DamageDefs, DamageMark } from './DamageMark'
import { StageFrame, StudioSection, VehicleSwitch, settle, useNear } from './studio'
import { radius, useHeading, useSpecialty } from './shared'

type View = 'driver' | 'front' | 'passenger' | 'rear'
const VIEWS: Array<{ id: View; label: string; short: string }> = [
  { id: 'driver', label: 'Driver side', short: 'Driver' },
  { id: 'front', label: 'Front', short: 'Front' },
  { id: 'passenger', label: 'Passenger side', short: 'Passenger' },
  { id: 'rear', label: 'Rear', short: 'Rear' },
]

interface Spot { part: string; kind: DamageKind; view: View; x: number; y: number; seed: number }

const markId = (part: string, kind: DamageKind) => `damage:${part}:${kind}`

/** Collision, body, paint and dent shops: the visitor marks the damage where it is on the vehicle. */
export function DamageStudio({ sharedVehicle, onVehicleChange, target }: {
  sharedVehicle?: PartsVehicle
  onVehicleChange?: (vehicle: PartsVehicle) => void
  target?: StudioTarget
}) {
  const { profile } = useSpecialty()
  const heading = useHeading()
  const still = Boolean(useReducedMotion())
  const data = profile.damageStudio
  const list = useConcerns()
  const [vehicle, setVehicle] = useState<PartsVehicle>(sharedVehicle || 'truck')
  const [view, setView] = useState<View>('front')
  const [kind, setKind] = useState<DamageKind>(data?.kinds[0].id || 'dent')
  const [partKey, setPartKey] = useState<string | null>(null)
  const [spots, setSpots] = useState<Spot[]>([])
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [near, wake] = useNear(sectionRef)
  const scene = PARTS_SCENES[vehicle][view]
  const part = scene.parts.find((item) => item.key === partKey) || null
  const kept = (key: string, type: DamageKind) => list.some((item) => item.id === markId(key, type))

  useEffect(() => {
    if (!near) return
    const timer = window.setTimeout(() => VIEWS.forEach((item) => { new Image().src = PARTS_SCENES[vehicle][item.id].image }), 600)
    return () => window.clearTimeout(timer)
  }, [near, vehicle])
  useEffect(() => onStudio((target) => {
    wake()
    if (target.view) setView(target.view as View)
    if (target.pick) setKind(target.pick as DamageKind)
    setPartKey(target.part || null)
  }), [wake])
  // Removing something in the list or the form takes the mark off the vehicle too.
  useEffect(() => {
    setSpots((current) => {
      const next = current.filter((spot) => list.some((item) => item.id === markId(spot.part, spot.kind)))
      return next.length === current.length ? current : next
    })
  }, [list])

  useEffect(() => {
    if (sharedVehicle && sharedVehicle !== vehicle) pickVehicle(sharedVehicle)
  }, [sharedVehicle, vehicle])
  useEffect(() => {
    if (!target) return
    if (target.view) setView(target.view as View)
    if (target.pick) setKind(target.pick as DamageKind)
    setPartKey(target.part || null)
  }, [target])

  if (!data) return null
  const kindInfo = (type: DamageKind) => data.kinds.find((item) => item.id === type)!

  const mark = (target: PartShape, type: DamageKind, at: [number, number]) => {
    const concern: Concern = { id: markId(target.key, type), area: target.label, label: kindInfo(type).label, option: kindInfo(type).option }
    if (sharedVehicle && !list.some(item => item.id === 'vehicle-kind')) onVehicleChange?.(sharedVehicle)
    concernsRequest.put(concern)
    setSpots((current) => [...current.filter((spot) => !(spot.part === target.key && spot.kind === type && spot.view === view)), { part: target.key, kind: type, view, x: at[0], y: at[1], seed: Math.round(at[0] * 3 + at[1] * 7) + 1 }])
  }
  const tap = (target: PartShape, at: [number, number]) => {
    setPartKey(target.key)
    mark(target, kind, at)
    settle(stageRef.current, still)
  }
  const toggle = (type: DamageKind) => {
    if (!part) return
    setKind(type)
    if (kept(part.key, type)) {
      concernsRequest.remove(markId(part.key, type))
      return
    }
    const near = spots.filter((spot) => spot.part === part.key && spot.view === view)
    const base = near[near.length - 1]
    mark(part, type, base ? [base.x + 26, base.y + 14] : part.center)
  }
  const pickVehicle = (next: PartsVehicle) => {
    setVehicle(next)
    setPartKey(null)
    // The marks were placed on the other body, so start from each panel's middle on the new one.
    setSpots((current) => current.flatMap((spot) => {
      const same = PARTS_SCENES[next][spot.view].parts.find((item) => item.key === spot.part)
      return same ? [{ ...spot, x: same.center[0], y: same.center[1] }] : []
    }))
  }

  return (
    <StudioSection
      id="damage-studio"
      copy={data}
      sectionRef={sectionRef}
      stage={(
        <StageFrame
          stageRef={stageRef}
          tabs={VIEWS}
          active={view}
          onTab={(id) => { setView(id as View); setPartKey(null); settle(stageRef.current, still) }}
          footer={(
            <div className="border-t border-white/10 bg-[var(--bg)] p-2.5">
              <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Kind of damage">
                {data.kinds.map((item) => (
                  <button key={item.id} type="button" data-kind={item.id} aria-pressed={kind === item.id} onClick={() => setKind(item.id)} className={`${radius} flex h-12 shrink-0 items-center gap-2 border pl-1.5 pr-3.5 text-[13px] font-bold transition ${kind === item.id ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.28)] text-white' : 'border-white/15 text-white/75 hover:border-white/40 hover:text-white'}`}>
                    <KindSwatch kind={item.id} />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        >
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(var(--brand-rgb),0.2),transparent_62%)]" />
          {near && (
            <motion.div key={`${vehicle}-${view}`} initial={still ? false : { opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }} className={`absolute inset-0 ${view === 'front' || view === 'rear' ? 'pb-3 pt-9 sm:pt-12' : 'px-1 pb-4 pt-12 sm:px-6'}`}>
              <DamageStage scene={scene} active={partKey} spots={spots.filter((spot) => spot.view === view)} hint={!spots.length} still={still} onTap={tap} />
            </motion.div>
          )}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
            <p className={`${heading} pt-2 text-xl text-white [text-shadow:0_1px_8px_#000] sm:text-3xl`} aria-live="polite">{part?.label || data.tapTitle}</p>
            <VehicleSwitch vehicle={vehicle} onPick={onVehicleChange || pickVehicle} />
          </div>
        </StageFrame>
      )}
      side={(
        <div data-detail className={`${radius} border border-white/10 bg-[var(--bg)] p-4 md:p-5`}>
          {part ? (
            <motion.div key={part.key} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
              <p className={`${heading} text-3xl text-white`}>{part.label}</p>
              <p className="mt-1 text-sm text-white/75">What happened here? Pick everything you see.</p>
              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {data.kinds.map((item) => {
                  const on = kept(part.key, item.id)
                  return (
                    <button key={item.id} type="button" data-symptom={item.id} aria-pressed={on} onClick={() => toggle(item.id)} className={`${radius} flex min-h-12 items-center gap-2.5 border px-3 py-2 text-left text-sm font-semibold leading-tight transition ${on ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.25)] text-white' : 'border-white/15 text-white/85 hover:border-white/40'}`}>
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${on ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/35'}`}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}</span>
                      {item.label}
                    </button>
                  )
                })}
              </div>
              <p className="mt-4 flex gap-2.5 border-t border-white/10 pt-3 text-sm leading-relaxed text-white/80"><Camera className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mark)]" /> {kindInfo(kind).tip}</p>
            </motion.div>
          ) : (
            <>
              <p className={`${heading} text-3xl text-white`}>{data.startTitle}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-white/75">{data.startText}</p>
            </>
          )}
        </div>
      )}
      canSend={() => concernsRequest.put({ id: 'vehicle-kind', area: sharedVehicle ? 'Vehicle type' : 'Vehicle', label: vehicle === 'truck' ? 'Pickup' : 'Car', option: '' })}
    />
  )
}

function KindSwatch({ kind }: { kind: DamageKind }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="-52 -36 104 72" className="h-8 w-11 shrink-0 rounded-sm bg-[#d9d4ca]" aria-hidden>
      <defs><DamageDefs id={id} /></defs>
      <DamageMark kind={kind} id={id} seed={11} />
    </svg>
  )
}

function DamageStage({ scene, active, spots, hint, still, onTap }: {
  scene: PartsScene
  active: string | null
  spots: Spot[]
  hint: boolean
  still: boolean
  onTap: (part: PartShape, at: [number, number]) => void
}) {
  const id = useId().replace(/:/g, '')
  const [width, height] = scene.size
  const hints = useMemo(() => scene.parts.filter((item) => /^(front-bumper|rear-bumper|fender|door-f|quarter|hood|tailgate|trunk)/.test(item.key)).slice(0, 5), [scene])
  const marked = new Set(spots.map((spot) => spot.part))

  return (
    <svg viewBox={scene.frame.join(' ')} className="block h-full w-full select-none overflow-visible" role="group" aria-label="Mark the damage">
      <defs>
        <DamageDefs id={id} />
        {scene.parts.map((item) => <clipPath key={item.key} id={`${id}-${item.key}`}><path d={item.d} /></clipPath>)}
        <filter id={`${id}-soft`} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="12" /></filter>
        <mask id={`${id}-mask`}><rect x="26" y="26" width={width - 52} height={height - 52} fill="#fff" filter={`url(#${id}-soft)`} /></mask>
      </defs>
      <g transform={scene.mirrored ? `translate(${width} 0) scale(-1 1)` : undefined}>
        <g mask={`url(#${id}-mask)`}><image href={scene.image} width={width} height={height} /></g>
        {spots.map((spot) => (
          <g key={`${spot.part}-${spot.kind}`} clipPath={`url(#${id}-${spot.part})`} className="pointer-events-none">
            <g transform={`translate(${spot.x} ${spot.y})`}>
              <motion.g initial={still ? false : { scale: 1.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 20 }}>
                <DamageMark kind={spot.kind} id={id} seed={spot.seed} />
              </motion.g>
            </g>
          </g>
        ))}
        {scene.parts.map((item) => {
          const place = (path: SVGGraphicsElement, clientX: number, clientY: number): [number, number] => {
            const matrix = path.getScreenCTM()
            if (!matrix) return item.center
            const at = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
            return [at.x, at.y]
          }
          return (
            <g key={item.key}>
              <path
                d={item.d}
                data-part={item.key}
                fill="var(--brand)"
                fillOpacity={0}
                stroke={active === item.key || marked.has(item.key) ? 'var(--mark)' : '#fff'}
                strokeWidth={active === item.key ? 3.2 : 2}
                strokeLinejoin="round"
                role="button"
                tabIndex={0}
                aria-label={item.label}
                aria-pressed={marked.has(item.key)}
                onClick={(event) => onTap(item, place(event.currentTarget, event.clientX, event.clientY))}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.preventDefault()
                  onTap(item, item.center)
                }}
                className={`cursor-crosshair outline-none transition-[stroke-opacity,fill-opacity] duration-150 [-webkit-tap-highlight-color:transparent] hover:[fill-opacity:0.14] focus-visible:[stroke-opacity:1] ${active === item.key ? '[stroke-opacity:1]' : marked.has(item.key) ? '[stroke-opacity:0.65]' : '[stroke-opacity:0] hover:[stroke-opacity:0.9]'}`}
              />
              {item.hit && <circle cx={item.center[0]} cy={item.center[1]} r={item.hit} fill="transparent" className="cursor-crosshair" onClick={() => onTap(item, item.center)} />}
            </g>
          )
        })}
        {hint && hints.map((item, index) => (
          <g key={item.key} className="pointer-events-none" transform={`translate(${item.center[0]} ${item.center[1]})`}>
            <circle r="9" fill="var(--brand)" stroke="#fff" strokeWidth="2.500" />
            <circle r="9" fill="none" stroke="var(--mark)" strokeWidth="3" className="motion-reduce:hidden">
              <animate attributeName="r" values="9;30" dur="1.800s" begin={`${index * 0.35}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.900;0" dur="1.800s" begin={`${index * 0.35}s`} repeatCount="indefinite" />
            </circle>
          </g>
        ))}
      </g>
    </svg>
  )
}
