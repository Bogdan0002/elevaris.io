'use client'

import { useId, useState } from 'react'
import { motion } from 'framer-motion'
import { CAR_REGION_SPOTS, CAR_SCENE } from '@/lib/previews/specialty/shop-regions'
import { HOOD_SCENE, TRUCK_SCENE, regionsIn, type RegionId, type SymptomRegion } from '@/lib/previews/specialty/symptom-map'
import { useLocale } from './locale'

const CAMERA = 'transform 850ms cubic-bezier(.3,.85,.25,1)'
const BLUE = '#4396FF'

/** CSS camera move: puts a point of the picture in the middle of the frame. */
function camera(frame: readonly [number, number, number, number], focus?: readonly [number, number, number]) {
  if (!focus) return 'translate(0px, 0px) scale(1)'
  const [x, y, zoom] = focus
  return `translate(${Math.round(frame[0] + frame[2] / 2 - x * zoom)}px, ${Math.round(frame[1] + frame[3] / 2 - y * zoom)}px) scale(${zoom})`
}

function Badge({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} className="pointer-events-none">
      <circle r="17" fill="#1769E0" stroke="#fff" strokeWidth="2.500" />
      <path d="M-7 0.500-2 5.500 8-5.500" fill="none" stroke="#fff" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  )
}

function Pulse({ x, y, delay }: { x: number; y: number; delay: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="pointer-events-none">
      <circle r="12" fill="none" stroke={BLUE} strokeWidth="2.500" className="animate-ping [transform-box:fill-box] [transform-origin:center] motion-reduce:animate-none" style={{ animationDuration: '2.4s', animationDelay: `${delay}ms` }} />
      <circle r="7" fill="#fff" />
      <circle r="4" fill="#1769E0" />
    </g>
  )
}

interface RegionShapesProps {
  regions: SymptomRegion[]
  path: (region: SymptomRegion) => string
  center: (region: SymptomRegion) => readonly [number, number, number]
  active: RegionId | null
  picked: RegionId[]
  enabled: boolean
  zoomed: number
  onTap?: (id: RegionId) => void
}

/** Tap areas drawn on the picture's own shapes. */
function RegionShapes({ regions, path, center, active, picked, enabled, zoomed, onTap }: RegionShapesProps) {
  const { tx } = useLocale()
  const [over, setOver] = useState<RegionId | null>(null)
  const named = regions.find((item) => item.id === over && item.id !== active)
  return (
    <>
      {regions.map((item) => {
        const on = active === item.id
        const [cx, cy] = center(item)
        return (
          <g key={item.id}>
            {on && <path d={path(item)} fill="none" stroke={BLUE} strokeOpacity=".32" strokeWidth={9 / zoomed + 3} strokeLinejoin="round" className="pointer-events-none" />}
            <path
              d={path(item)}
              data-region={item.id}
              fill="transparent"
              stroke={on ? '#CFE4FF' : BLUE}
              strokeWidth={on ? 2.6 / zoomed + 0.6 : 2.2}
              strokeLinejoin="round"
              role={onTap ? 'button' : undefined}
              tabIndex={onTap && enabled ? 0 : undefined}
              aria-label={tx(item.label)}
              aria-pressed={on}
              onClick={() => onTap?.(item.id)}
              onPointerEnter={(event) => event.pointerType === 'mouse' && setOver(item.id)}
              onPointerLeave={() => setOver(null)}
              onFocus={(event) => event.currentTarget.matches(':focus-visible') && setOver(item.id)}
              onBlur={() => setOver(null)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                onTap?.(item.id)
              }}
              className={`cursor-pointer outline-none transition-[stroke-opacity,fill] duration-200 [-webkit-tap-highlight-color:transparent] ${on ? '[stroke-opacity:1]' : over === item.id ? 'fill-[rgba(67,150,255,0.24)] [stroke-opacity:1]' : picked.includes(item.id) ? 'fill-[rgba(67,150,255,0.14)] [stroke-opacity:0.8]' : '[stroke-opacity:0]'}`}
            />
            {item.hit && !on && onTap && <circle cx={cx} cy={cy} r={item.hit} fill="transparent" className="cursor-pointer" onClick={() => onTap(item.id)} onPointerEnter={(event) => event.pointerType === 'mouse' && setOver(item.id)} onPointerLeave={() => setOver(null)} />}
          </g>
        )
      })}
      {named && (
        <g transform={`translate(${center(named)[0]} ${center(named)[1]}) scale(${1 / zoomed})`} className="pointer-events-none">
          <rect x={-named.label.length * 5.6 - 14} y="-20" width={named.label.length * 11.2 + 28} height="40" rx="5" fill="#0B1424" stroke={BLUE} strokeWidth="1.500" />
          <text y="7" textAnchor="middle" fontSize="20" fontWeight="700" fill="#fff">{tx(named.label)}</text>
        </g>
      )}
    </>
  )
}

/** Dots and tap areas that sit on the part itself, not on the camera target. */
const SPOTS: Partial<Record<RegionId, [number, number]>> = {
  engine: [452, 312], cooling: [298, 398], suspension: [551, 358], electrical: [622, 346], transmission: [722, 434], exhaust: [882, 450],
  cabin: [866, 212], dashboard: [590, 180], 'front-brakes': [617, 498], 'rear-brakes': [1080, 414],
}
const OUTSIDE_SPOTS: Partial<Record<RegionId, [number, number]>> = {
  engine: [370, 256], cooling: [300, 350], suspension: [640, 300], electrical: [492, 338], transmission: [790, 400], exhaust: [934, 376],
}

export function TruckScene({ xray, active, picked, hints, enabled, still, onTap, regions = regionsIn('xray') }: {
  regions?: SymptomRegion[]
  xray: boolean
  active: RegionId | null
  picked: RegionId[]
  /** Regions that pulse to show where to tap. */
  hints: RegionId[]
  enabled: boolean
  still: boolean
  onTap?: (id: RegionId) => void
}) {
  const id = useId().replace(/:/g, '')
  const { tx } = useLocale()
  const { size: [width, height], frame, image, lit, xray: ghost, xrayLit } = TRUCK_SCENE
  const region = regions.find((item) => item.id === active)
  // Keep the last window in place while it fades out.
  const [last, setLast] = useState<SymptomRegion | undefined>(region)
  if (region && region !== last) setLast(region)
  const shown = region || last
  const zoom = region?.focus[2] || 1
  const wheel = shown && /brakes/.test(shown.id)
  const spot = (item: SymptomRegion): readonly [number, number, number] => {
    const [x, y] = (!xray && OUTSIDE_SPOTS[item.id]) || SPOTS[item.id] || item.focus
    return [x, y, 1]
  }
  const duration = still ? 0 : 1.15

  return (
    <svg viewBox={frame.join(' ')} className="block h-full w-full select-none overflow-visible [font-family:var(--font-industrial-body),sans-serif]" role="group" aria-label={tx('Pickup. Tap where the problem is.')}>
      <defs>
        <filter id={`${id}-soft`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="22" /></filter>
        <mask id={`${id}-edge`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}><rect x="44" y="40" width={width - 88} height={height - 80} fill="#fff" filter={`url(#${id}-soft)`} /></mask>
        <clipPath id={`${id}-wipe`}><motion.rect x="0" y="0" height={height} initial={false} animate={{ width: xray ? width : 0 }} transition={{ duration, ease: [0.55, 0.1, 0.3, 1] }} /></clipPath>
        {shown && (
          <>
            <radialGradient id={`${id}-hole`}><stop offset=".5" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
            <mask id={`${id}-window`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}><ellipse cx={shown.focus[0]} cy={shown.focus[1]} rx={shown.window[0]} ry={shown.window[1]} fill={`url(#${id}-hole)`} /></mask>
            <clipPath id={`${id}-part`}><path d={shown.xray} /></clipPath>
          </>
        )}
        <linearGradient id={`${id}-beam`}><stop offset="0" stopColor={BLUE} stopOpacity="0" /><stop offset=".86" stopColor={BLUE} stopOpacity=".34" /><stop offset="1" stopColor="#E3F0FF" stopOpacity=".95" /></linearGradient>
      </defs>

      <g className="motion-reduce:!transition-none" style={{ transform: camera(frame, region?.focus), transition: CAMERA }}>
        <g mask={`url(#${id}-edge)`}>
          <image href={image} width={width} height={height} />
          <g clipPath={`url(#${id}-wipe)`}><image href={ghost} width={width} height={height} /></g>
          {/* The body opens up around the chosen area on the outside view. */}
          {shown && !wheel && (
            <g mask={`url(#${id}-window)`} style={{ opacity: region && !xray ? 1 : 0, transition: 'opacity 600ms ease 160ms' }}>
              <image href={ghost} width={width} height={height} />
            </g>
          )}
          {region && <rect width={width} height={height} fill="#060B15" opacity=".34" className="pointer-events-none" />}
          {shown && (
            <g clipPath={`url(#${id}-part)`} style={{ opacity: region ? 1 : 0, transition: 'opacity 480ms ease 120ms' }}>
              <image href={wheel && !xray ? lit : xrayLit} width={width} height={height} />
            </g>
          )}
        </g>
        {/* Scan line that turns the body see-through. */}
        <motion.g initial={false} animate={{ x: xray ? width : 0, opacity: [null, 1, 1, 0] }} transition={{ duration, ease: [0.55, 0.1, 0.3, 1], opacity: { duration, times: [0, 0.08, 0.85, 1] } }} className="pointer-events-none">
          <rect x="-150" y="70" width="150" height="560" fill={`url(#${id}-beam)`} />
        </motion.g>

        <RegionShapes
          regions={regions}
          path={(item) => (xray || item.id === active ? item.xray : item.outside)}
          center={spot}
          active={active}
          picked={picked}
          enabled={enabled}
          zoomed={zoom}
          onTap={onTap}
        />
        {regions.filter((item) => picked.includes(item.id) && item.id !== active).map((item) => <Badge key={item.id} x={spot(item)[0]} y={spot(item)[1]} scale={1.15 / zoom} />)}
        {!region && regions.filter((item) => hints.includes(item.id) && !picked.includes(item.id)).map((item, index) => <Pulse key={item.id} x={spot(item)[0]} y={spot(item)[1]} delay={index * 170} />)}
      </g>
    </svg>
  )
}

/** Passenger car used by shops that also sell parts. Same tap-a-region pattern as the truck. */
export function CarScene({ active, picked, hints, enabled, onTap, regions }: {
  regions: SymptomRegion[]
  active: RegionId | null
  picked: RegionId[]
  hints: RegionId[]
  enabled: boolean
  onTap?: (id: RegionId) => void
}) {
  const id = useId().replace(/:/g, '')
  const { tx } = useLocale()
  const { size: [width, height], frame, image, lit } = CAR_SCENE
  const region = regions.find((item) => item.id === active)
  const zoom = (region && CAR_REGION_SPOTS[region.id]?.focus[2]) || 1
  const spot = (item: SymptomRegion): readonly [number, number, number] => {
    const found = CAR_REGION_SPOTS[item.id]
    return found ? [found.x, found.y, 1] : [item.focus[0], item.focus[1], 1]
  }
  const path = (item: SymptomRegion) => CAR_REGION_SPOTS[item.id]?.d || item.outside

  return (
    <svg viewBox={frame.join(' ')} className="block h-full w-full select-none overflow-visible [font-family:var(--font-industrial-body),sans-serif]" role="group" aria-label={tx('Car. Tap where the problem is.')}>
      <defs>
        <filter id={`${id}-soft`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="16" /></filter>
        <mask id={`${id}-edge`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}><rect x="34" y="34" width={width - 68} height={height - 68} fill="#fff" filter={`url(#${id}-soft)`} /></mask>
      </defs>
      <g className="motion-reduce:!transition-none" style={{ transform: camera(frame, region ? CAR_REGION_SPOTS[region.id]?.focus : undefined), transition: CAMERA }}>
        <g mask={`url(#${id}-edge)`}>
          <image href={image} width={width} height={height} />
          {region && <rect width={width} height={height} fill="#060B15" opacity=".28" className="pointer-events-none" />}
          {region && <image href={lit} width={width} height={height} opacity=".55" className="pointer-events-none" />}
        </g>
        <RegionShapes regions={regions} path={path} center={spot} active={active} picked={picked} enabled={enabled} zoomed={zoom} onTap={onTap} />
        {regions.filter((item) => picked.includes(item.id) && item.id !== active).map((item) => <Badge key={item.id} x={spot(item)[0]} y={spot(item)[1]} scale={1.15 / zoom} />)}
        {!region && regions.filter((item) => hints.includes(item.id) && !picked.includes(item.id)).map((item, index) => <Pulse key={item.id} x={spot(item)[0]} y={spot(item)[1]} delay={index * 170} />)}
      </g>
    </svg>
  )
}

const HOOD_SPOTS: Partial<Record<RegionId, [number, number, number]>> = { engine: [500, 200, 1], cooling: [514, 605, 1], electrical: [880, 300, 1] }

export function HoodScene({ active, picked, hints, enabled, onTap, regions = regionsIn('hood') }: {
  regions?: SymptomRegion[]
  active: RegionId | null
  picked: RegionId[]
  hints: boolean
  enabled: boolean
  onTap?: (id: RegionId) => void
}) {
  const id = useId().replace(/:/g, '')
  const { tx } = useLocale()
  const { size: [width, height], frame, image, lit } = HOOD_SCENE
  const region = regions.find((item) => item.id === active)
  const zoom = region?.hood?.focus[2] || 1
  const spot = (item: SymptomRegion) => HOOD_SPOTS[item.id] || item.hood!.focus

  return (
    <svg viewBox={frame.join(' ')} className="block h-full w-full select-none overflow-visible [font-family:var(--font-industrial-body),sans-serif]" role="group" aria-label={tx('Under the hood. Tap where the problem is.')}>
      <defs>
        <filter id={`${id}-soft`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="16" /></filter>
        <mask id={`${id}-edge`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}><rect x="34" y="34" width={width - 68} height={height - 68} fill="#fff" filter={`url(#${id}-soft)`} /></mask>
        {regions.map((item) => <clipPath key={item.id} id={`${id}-${item.id}`}><path d={item.hood!.d} /></clipPath>)}
      </defs>
      <g className="motion-reduce:!transition-none" style={{ transform: camera(frame, region?.hood?.focus), transition: CAMERA }}>
        <g mask={`url(#${id}-edge)`}>
          <image href={image} width={width} height={height} />
          <rect width={width} height={height} fill="#0B1424" opacity={region ? 0.5 : 0.14} style={{ transition: 'opacity 400ms ease' }} />
          {regions.map((item) => (
            <g key={item.id} clipPath={`url(#${id}-${item.id})`} className="pointer-events-none" style={{ opacity: item.id === active ? 1 : 0, transition: 'opacity 420ms ease' }}>
              <image href={lit} width={width} height={height} />
            </g>
          ))}
        </g>
        <RegionShapes regions={regions} path={(item) => item.hood!.d} center={spot} active={active} picked={picked} enabled={enabled} zoomed={zoom} onTap={onTap} />
        {regions.filter((item) => picked.includes(item.id) && item.id !== active).map((item) => <Badge key={item.id} x={spot(item)[0]} y={spot(item)[1]} scale={1.2 / zoom} />)}
        {hints && !region && regions.filter((item) => !picked.includes(item.id)).map((item, index) => <Pulse key={item.id} x={spot(item)[0]} y={spot(item)[1]} delay={index * 200} />)}
      </g>
    </svg>
  )
}
