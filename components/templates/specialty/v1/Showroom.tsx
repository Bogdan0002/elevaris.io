'use client'

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import type { AudioChoice, LightChoice, LookChoice } from '@/lib/previews/specialty/types'
import { useNear } from './studio'
import { radius } from './shared'

export type StanceMode = 'stock' | 'leveled' | 'lifted' | 'lowered'
export type WheelSize = 'stock' | 'plus' | 'oversized'

const art = (name: string) => `/machine-studio/${name}.webp`

/** Paint colors a visitor can try. They tint the real picture, so light and shadow stay. */
export const PAINTS: Array<{ id: string; label: string; color: string }> = [
  { id: 'white', label: 'White', color: '#ffffff' },
  { id: 'silver', label: 'Silver', color: '#a9afb6' },
  { id: 'black', label: 'Black', color: '#26282c' },
  { id: 'red', label: 'Red', color: '#c01f27' },
  { id: 'blue', label: 'Blue', color: '#2457a8' },
  { id: 'green', label: 'Green', color: '#2f5d43' },
  { id: 'tan', label: 'Tan', color: '#c2a57c' },
]

export function PaintSwatches({ value, onPick, className = '' }: { value: string; onPick: (id: string) => void; className?: string }) {
  return (
    <div className={`flex items-center gap-1 ${className}`} role="group" aria-label="Paint color">
      {PAINTS.map((item) => (
        <button key={item.id} type="button" data-paint={item.id} aria-label={item.label} aria-pressed={value === item.id} title={item.label} onClick={() => onPick(item.id)} className="flex h-10 w-8 shrink-0 items-center justify-center sm:w-9">
          <span className={`h-6 w-6 rounded-full border transition sm:h-7 sm:w-7 ${value === item.id ? 'border-white ring-2 ring-[var(--mark)] ring-offset-2 ring-offset-[#111]' : 'border-white/40 hover:border-white'}`} style={{ background: item.color }} />
        </button>
      ))}
    </div>
  )
}

/** Paints whatever the mask covers. Put it over the picture, inside an isolated box. */
export function PaintLayer({ mask, paint, mirrored }: { mask: string; paint: string; mirrored?: boolean }) {
  const color = PAINTS.find((item) => item.id === paint)?.color
  if (!color || paint === 'white') return null
  const style: CSSProperties = { maskImage: `url(${mask})`, WebkitMaskImage: `url(${mask})`, maskSize: '100% 100%', WebkitMaskSize: '100% 100%', transform: mirrored ? 'scaleX(-1)' : undefined }
  return <div data-paint-layer={paint} aria-hidden className="pointer-events-none absolute inset-0 [mix-blend-mode:multiply]" style={{ ...style, background: color }} />
}

/** Keeps a 16:9 picture at its natural shape and as large as the box allows, cropped to the part that matters. */
function useFit(frame: [number, number, number, number]) {
  const ref = useRef<HTMLDivElement>(null)
  const [style, setStyle] = useState<CSSProperties>({ opacity: 0 })
  const [x, y, w, h] = frame
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const measure = () => {
      const scale = Math.min(node.clientWidth / w, node.clientHeight / h)
      setStyle({ width: 1024 * scale, height: 576 * scale, left: node.clientWidth / 2 - (x + w / 2) * scale, top: node.clientHeight / 2 - (y + h / 2) * scale })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [x, y, w, h])
  return [ref, style] as const
}

export type ShowVehicle = 'truck' | 'car'
/** Picks the picture from the wording on the vehicle card. SUVs share the truck, which sits closer to their height. */
export const showVehicle = (label: string): ShowVehicle => (/truck|pickup|suv|crossover|jeep|4x4|van/i.test(label) ? 'truck' : 'car')

type Spot = [number, number, number]
const RIDES: Record<ShowVehicle, {
  name: string; body: string; fenders: string; mask: string
  axles: [number, number]; ground: number; size: Record<WheelSize, number>
  /** Ride height in picture units, and how far the nose dips. */
  ride: Record<StanceMode, { y: number; tilt: number }>
  sill: [number, number, number]; lamp: [number, number]; tail: [number, number]
  speakers: { front: Spot; rear: Spot; sub: Spot }
}> = {
  truck: {
    name: 'Pickup', body: art('truck-body'), fenders: art('truck-fenders'), mask: art('truck-side-paint'),
    axles: [191, 791.5], ground: 440, size: { stock: 65, plus: 67, oversized: 77 },
    // Trucks leave the factory with the nose a little low.
    ride: { stock: { y: 0, tilt: -0.75 }, leveled: { y: -3, tilt: 0 }, lifted: { y: -31, tilt: 0 }, lowered: { y: 17, tilt: 0 } },
    sill: [282, 700, 396], lamp: [84, 272], tail: [946, 268],
    speakers: { front: [372, 338, 0.9], rear: [545, 334, 0.75], sub: [672, 318, 1.35] },
  },
  car: {
    name: 'Car', body: art('car-body'), fenders: art('car-fenders'), mask: art('car-side-paint'),
    axles: [214.8, 785.2], ground: 436, size: { stock: 63, plus: 64, oversized: 70 },
    ride: { stock: { y: 0, tilt: 0 }, leveled: { y: -4, tilt: -0.35 }, lifted: { y: -20, tilt: 0 }, lowered: { y: 14, tilt: 0 } },
    sill: [300, 706, 401], lamp: [102, 295], tail: [930, 262],
    speakers: { front: [352, 338, 0.9], rear: [652, 326, 0.75], sub: [872, 268, 1.35] },
  },
}
const WHEELS: Record<WheelSize, string> = { stock: art('wheel-stock'), plus: art('wheel-plus'), oversized: art('wheel-offroad') }

/** Speakers that pulse, and light under and in front of the car. */
function Extras({ vehicle, audio, lit, still }: { vehicle: ShowVehicle; audio: AudioChoice; lit: boolean; still: boolean }) {
  const id = useId().replace(/:/g, '')
  const { sill: [x0, x1, sy], lamp: [lx, ly], tail: [tx, ty], speakers, ground } = RIDES[vehicle]
  const spots = audio === 'stock' ? [] : audio === 'speakers' ? [speakers.front, speakers.rear] : [speakers.front, speakers.rear, speakers.sub]
  return (
    <svg viewBox="0 0 1024 576" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
      <defs>
        <filter id={`${id}-near`} x="-60%" y="-900%" width="220%" height="1900%"><feGaussianBlur stdDeviation="7" /></filter>
        <filter id={`${id}-lamp`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" /></filter>
        <radialGradient id={`${id}-pool`}><stop offset="0" stopColor="var(--mark)" stopOpacity=".85" /><stop offset=".5" stopColor="var(--mark)" stopOpacity=".38" /><stop offset="1" stopColor="var(--mark)" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}-beam`} x1="1" x2="0"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <g data-lit={lit} style={{ opacity: lit ? 1 : 0, transition: 'opacity 600ms ease', mixBlendMode: 'screen' }}>
        <ellipse cx="502" cy={ground + 4} rx="520" ry="46" fill={`url(#${id}-pool)`} />
        <path d={`M${x0} ${sy + 12}H${x1}`} stroke="var(--mark)" strokeWidth="16" strokeOpacity=".8" strokeLinecap="round" filter={`url(#${id}-near)`} />
        <path d={`M${x0 + 6} ${sy + 3}H${x1 - 6}`} stroke="var(--mark)" strokeWidth="3" strokeLinecap="round" />
        <path d={`M${lx - 6} ${ly - 8}L${lx - 190} ${ly + 22}V${ly + 150}L${lx - 12} ${ly + 12}Z`} fill={`url(#${id}-beam)`} filter={`url(#${id}-lamp)`} />
        <ellipse cx={lx} cy={ly} rx="24" ry="8" fill="#fff" filter={`url(#${id}-lamp)`} />
        <ellipse cx={tx} cy={ty} rx="26" ry="12" fill="#ff2b2b" filter={`url(#${id}-lamp)`} />
      </g>
      {spots.map(([x, y, size], index) => (
        <g key={`${x}-${size}`} transform={`translate(${x} ${y}) scale(${size})`}>
          <circle r="19" fill="#0b0d12" stroke="var(--mark)" strokeWidth="3" />
          <circle r="8" fill="var(--mark)">
            {!still && <animate attributeName="r" values="8;11;8" dur="0.5s" repeatCount="indefinite" />}
          </circle>
          {!still && [0, 0.6, 1.2].map((delay) => (
            <circle key={delay} r="20" fill="none" stroke="var(--mark)" strokeWidth="3">
              <animate attributeName="r" values="20;66" dur="1.8s" begin={`${delay + index * 0.15}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.9;0" dur="1.8s" begin={`${delay + index * 0.15}s`} repeatCount="indefinite" />
            </circle>
          ))}
        </g>
      ))}
    </svg>
  )
}

/** A real vehicle that rises, drops and rolls onto different wheels. */
function Ride({ vehicle, stance, wheel, paint, still, dark = 0, children }: { vehicle: ShowVehicle; stance: StanceMode; wheel: WheelSize; paint: string; still: boolean; dark?: number; children?: ReactNode }) {
  const own = RIDES[vehicle]
  const ride = own.ride[stance]
  const r = own.size[wheel]
  const spring = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 90, damping: 11, mass: 1.1 }
  const body = { y: `${((ride.y - (r - own.size.stock) * 0.6) / 576) * 100}%`, rotate: ride.tilt }
  const layer = 'pointer-events-none absolute inset-0 h-full w-full'
  const night: CSSProperties = { filter: `brightness(${1 - dark})`, transition: 'filter 500ms ease' }
  return (
    <>
      <div aria-hidden className="absolute rounded-[50%] bg-black/80 blur-lg" style={{ left: '8%', width: '84%', top: `${((own.ground - 9) / 576) * 100}%`, height: '4.5%' }} />
      <div className="absolute inset-0" style={night}>
        <motion.div className="absolute inset-0 [transform-origin:77%_65%]" initial={false} animate={body} transition={spring}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={own.body} alt="" draggable={false} className={layer} />
        </motion.div>
        {own.axles.map((x) => (
          <motion.div
            key={`${x}-${wheel}`}
            className="absolute"
            style={{ width: `${(r * 2 / 1024) * 100}%`, height: `${(r * 2 / 576) * 100}%`, left: `${((x - r) / 1024) * 100}%`, top: `${((own.ground - r * 2) / 576) * 100}%` }}
            initial={still ? false : { x: 420, rotate: 380, opacity: 0 }}
            animate={{ x: 0, rotate: 0, opacity: 1 }}
            transition={{ duration: still ? 0 : 0.75, delay: x > 500 ? 0.05 : 0, ease: [0.2, 0.9, 0.3, 1] }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={WHEELS[wheel]} alt="" draggable={false} className="h-full w-full" />
          </motion.div>
        ))}
        {/* The painted panels again, in front of the tires. */}
        <motion.div className="absolute inset-0 [isolation:isolate] [transform-origin:77%_65%]" initial={false} animate={body} transition={spring}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={own.fenders} alt="" draggable={false} className={layer} />
          <PaintLayer mask={own.mask} paint={paint} />
        </motion.div>
      </div>
      {children}
    </>
  )
}

export function StanceStage({ stance, wheel, vehicle = 'truck', className = '' }: { stance: StanceMode; wheel: WheelSize; vehicle?: ShowVehicle; className?: string }) {
  const still = Boolean(useReducedMotion())
  const [ref, fit] = useFit([24, 96, 976, 372])
  const [near] = useNear(ref)
  const [paint, setPaint] = useState('white')
  return (
    <div className={`relative overflow-hidden bg-[#161618] ${className}`} data-stance={stance} data-wheel={wheel} data-vehicle={vehicle}>
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgba(var(--brand-rgb),0.3),transparent_64%)]" />
      <div ref={ref} className="absolute inset-x-2 bottom-3 top-11">
        {near && (
          <div className="absolute" style={fit} role="img" aria-label={`${RIDES[vehicle].name}, ${stance} ride height`}>
            <Ride key={vehicle} vehicle={vehicle} stance={stance} wheel={wheel} paint={paint} still={still} />
          </div>
        )}
      </div>
      <PaintSwatches value={paint} onPick={setPaint} className="absolute left-2 top-1.5" />
    </div>
  )
}

const LOOKS: Record<LookChoice, { image: string; mask: string }> = {
  stock: { image: '/parts-explorer/car-side.webp', mask: art('car-side-paint') },
  kit: { image: art('car-kit'), mask: art('car-kit-paint') },
  aero: { image: art('car-aero'), mask: art('car-aero-paint') },
}
const ORDER: LookChoice[] = ['stock', 'kit', 'aero']
/** What the same three looks mean on a truck. */
const TRUCK_LOOKS: Record<LookChoice, { stance: StanceMode; wheel: WheelSize }> = {
  stock: { stance: 'stock', wheel: 'stock' },
  kit: { stance: 'leveled', wheel: 'plus' },
  aero: { stance: 'lowered', wheel: 'plus' },
}

/** A real car or truck that changes its look, paint, sound and lights. */
export function CustomizeStage({ look, audio, lights, vehicle = 'car', className = '' }: { look: LookChoice; audio: AudioChoice; lights: LightChoice; vehicle?: ShowVehicle; className?: string }) {
  const still = Boolean(useReducedMotion())
  const [ref, fit] = useFit([24, 116, 980, 366])
  const [near] = useNear(ref)
  const [paint, setPaint] = useState('white')
  const lit = lights === 'accent'
  const extras = <Extras vehicle={vehicle} audio={audio} lit={lit} still={still} />

  return (
    <div className={`relative overflow-hidden bg-[#161618] ${className}`} data-look={look} data-audio={audio} data-lights={lights} data-vehicle={vehicle}>
      <div aria-hidden className="absolute inset-0 transition-opacity duration-500" style={{ background: 'radial-gradient(ellipse at 50% 38%, rgba(var(--brand-rgb),0.26), transparent 64%)', opacity: lit ? 0.6 : 1 }} />
      <div ref={ref} className="absolute inset-x-2 bottom-3 top-11">
        {near && (
          <div className="absolute" style={fit} role="img" aria-label={`${RIDES[vehicle].name}, ${look} look`}>
            {vehicle === 'truck' ? (
              <Ride vehicle="truck" {...TRUCK_LOOKS[look]} paint={paint} still={still} dark={lit ? 0.14 : 0}>{extras}</Ride>
            ) : (
              <>
                {/* Lighten drops the dark studio around the car, so only the car is left on the stage. */}
                <div className="absolute inset-0 [mix-blend-mode:lighten]" style={{ filter: `brightness(${lit ? 0.86 : 1})`, transition: 'filter 500ms ease' }}>
                  {ORDER.map((item) => (
                    // Each look wipes in from the nose; the earlier ones stay underneath.
                    <div key={item} className="absolute inset-0 [isolation:isolate]" style={{ clipPath: `inset(0 ${ORDER.indexOf(item) <= ORDER.indexOf(look) ? 0 : 100}% 0 0)`, transition: still ? undefined : 'clip-path 800ms cubic-bezier(.5,.1,.3,1)' }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={LOOKS[item].image} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
                      <PaintLayer mask={LOOKS[item].mask} paint={paint} />
                    </div>
                  ))}
                </div>
                {extras}
              </>
            )}
          </div>
        )}
      </div>
      <PaintSwatches value={paint} onPick={setPaint} className="absolute left-2 top-1.5" />
    </div>
  )
}

/**
 * Holds a picture in view while the options under it are being picked. The site hides sideways overflow on every
 * wrapper, which stops anything inside from sticking, so the wrappers around this one clip instead.
 */
export function HoldStage({ children }: { children: ReactNode }) {
  return (
    <div data-hold className={`${radius} sticky top-[calc(var(--preview-bar,0px)+4.25rem)] z-20 mb-8 overflow-hidden border border-white/10 shadow-2xl shadow-black/60 md:top-[calc(var(--preview-bar,0px)+5rem)]`}>
      <style>{'body:has([data-hold]),main:has([data-hold]),section:has([data-hold]),div:has([data-hold]){overflow-x:clip!important;overflow-y:visible!important}'}</style>
      {children}
    </div>
  )
}
