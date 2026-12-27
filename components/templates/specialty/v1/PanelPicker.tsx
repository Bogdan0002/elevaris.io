'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { PARTS_SCENES, type PartsVehicle } from '@/lib/previews/specialty/parts-map'
import { PANEL_VIEWS, panelShapes, viewForPanel, type PanelMode, type PanelShape, type PanelView } from '@/lib/previews/specialty/panel-map'
import { StageFrame, VehicleSwitch, useNear } from './studio'
import { radius } from './shared'

interface PanelPickerProps {
  mode: PanelMode
  /** Ids that can be tapped, with their names. */
  labels: Record<string, string>
  /** 0 to 1 per id: how strongly it is painted. */
  levels: Record<string, number>
  onTap: (id: string) => void
  /** Turns the vehicle so this one can be seen, for picks made in a list next to it. */
  show?: string | null
  hint: string
  /** Smaller version for inside the request form. */
  compact?: boolean
  start?: PanelView
}

/** A photoreal car or pickup whose panels or glass take on the shop's color when they are tapped. */
export function PanelPicker({ mode, labels, levels, onTap, show, hint, compact, start = 'driver' }: PanelPickerProps) {
  const still = Boolean(useReducedMotion())
  const stageRef = useRef<HTMLDivElement>(null)
  const [near] = useNear(stageRef)
  const [vehicle, setVehicle] = useState<PartsVehicle>('car')
  const [view, setView] = useState<PanelView>(start)
  const ids = useMemo(() => Object.keys(labels), [labels])
  const shapes = useMemo(() => panelShapes(mode, vehicle, view, ids), [mode, vehicle, view, ids])

  const latest = useRef({ vehicle, view })
  latest.current = { vehicle, view }
  useEffect(() => {
    if (show) setView(viewForPanel(mode, latest.current.vehicle, show, latest.current.view))
  }, [show, mode])
  useEffect(() => {
    if (!near) return
    const timer = window.setTimeout(() => PANEL_VIEWS.forEach((item) => { new Image().src = PARTS_SCENES[vehicle][item.id].image }), 600)
    return () => window.clearTimeout(timer)
  }, [near, vehicle])

  const stage = near && (
    <motion.div key={`${vehicle}-${view}`} initial={still ? false : { opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }} className={`absolute inset-0 ${compact ? 'p-1' : view === 'front' || view === 'rear' ? 'pb-3 pt-10 sm:pt-12' : 'px-1 pb-4 pt-12 sm:px-5'}`}>
      <PanelScene mode={mode} vehicle={vehicle} view={view} shapes={shapes} labels={labels} levels={levels} still={still} onTap={onTap} />
    </motion.div>
  )

  if (compact) {
    return (
      <div ref={stageRef} className={`${radius} overflow-hidden border border-white/10 bg-[#161618]`}>
        <div className="grid grid-cols-4 border-b border-white/10 bg-black/30" role="group" aria-label="View">
          {PANEL_VIEWS.map((item) => (
            <button key={item.id} type="button" data-view={item.id} aria-pressed={view === item.id} onClick={() => setView(item.id)} className={`h-10 px-1 text-xs font-bold transition ${view === item.id ? 'bg-white/10 text-white shadow-[inset_0_-2px_0_var(--brand)]' : 'text-white/65 hover:text-white'}`}>{item.short}</button>
          ))}
        </div>
        <div className="relative h-40">{stage}</div>
      </div>
    )
  }

  return (
    <StageFrame stageRef={stageRef} tabs={PANEL_VIEWS} active={view} onTab={(id) => setView(id as PanelView)}>
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(var(--brand-rgb),0.2),transparent_62%)]" />
      {stage}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
        <p className="pt-2 text-[13px] font-semibold text-white/85 [text-shadow:0_1px_8px_#000]">{hint}</p>
        <VehicleSwitch vehicle={vehicle} onPick={setVehicle} />
      </div>
    </StageFrame>
  )
}

function PanelScene({ mode, vehicle, view, shapes, labels, levels, still, onTap }: {
  mode: PanelMode
  vehicle: PartsVehicle
  view: PanelView
  shapes: PanelShape[]
  labels: Record<string, string>
  levels: Record<string, number>
  still: boolean
  onTap: (id: string) => void
}) {
  const id = useId().replace(/:/g, '')
  const [over, setOver] = useState<string | null>(null)
  const scene = PARTS_SCENES[vehicle][view]
  const [width, height] = scene.size
  const place = (x: number) => (scene.mirrored ? width - x : x)
  const named = shapes.find((item) => item.id === over)
  const quiet = !Object.values(levels).some(Boolean)
  const nameWidth = named ? labels[named.id].length * 10.5 + 30 : 0
  const enter = (panel: string) => (event: React.PointerEvent) => event.pointerType === 'mouse' && setOver(panel)

  return (
    <svg viewBox={scene.frame.join(' ')} className="block h-full w-full select-none overflow-visible [font-family:var(--font-industrial-body),sans-serif]" role="group" aria-label={mode === 'glass' ? 'Vehicle glass' : 'Vehicle body panels'}>
      <defs>
        <filter id={`${id}-soft`} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="12" /></filter>
        <mask id={`${id}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}><rect x="26" y="26" width={width - 52} height={height - 52} fill="#fff" filter={`url(#${id}-soft)`} /></mask>
      </defs>
      <g transform={scene.mirrored ? `translate(${width} 0) scale(-1 1)` : undefined}>
        <g mask={`url(#${id}-mask)`} style={{ isolation: 'isolate' }}>
          <image href={scene.image} width={width} height={height} />
          {/* Multiplied over the paint, so the panel keeps its light and shadow. Glass is dark, so its color is added instead. */}
          {shapes.map((item, index) => (
            <path key={`${item.id}-${index}`} d={item.d} fill={mode === 'glass' ? 'var(--mark)' : 'var(--brand)'} className="pointer-events-none" style={{ mixBlendMode: mode === 'glass' ? 'screen' : 'multiply', opacity: (levels[item.id] || 0) * (mode === 'glass' ? 0.72 : 1), transition: still ? undefined : 'opacity 280ms ease' }} />
          ))}
        </g>
        {shapes.map((item, index) => {
          const level = levels[item.id] || 0
          return (
            <g key={`${item.id}-${index}`}>
              <path
                d={item.d}
                data-panel={item.id}
                fill="#fff"
                fillOpacity={over === item.id && !level ? 0.22 : 0}
                stroke={level ? 'var(--mark)' : '#fff'}
                strokeOpacity={level >= 1 || over === item.id ? 1 : level ? 0.7 : mode === 'glass' ? 0.35 : 0}
                strokeWidth={level >= 1 ? 3 : 2}
                strokeLinejoin="round"
                role="button"
                tabIndex={0}
                aria-label={labels[item.id]}
                aria-pressed={level > 0}
                onClick={() => onTap(item.id)}
                onPointerEnter={enter(item.id)}
                onPointerLeave={() => setOver(null)}
                onFocus={(event) => event.currentTarget.matches(':focus-visible') && setOver(item.id)}
                onBlur={() => setOver(null)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.preventDefault()
                  onTap(item.id)
                }}
                className="cursor-pointer outline-none transition-[stroke-opacity,fill-opacity] duration-150 [-webkit-tap-highlight-color:transparent]"
              />
              {item.hit && <circle cx={item.center[0]} cy={item.center[1]} r={item.hit} fill="transparent" className="cursor-pointer" onClick={() => onTap(item.id)} onPointerEnter={enter(item.id)} onPointerLeave={() => setOver(null)} />}
            </g>
          )
        })}
      </g>
      {quiet && shapes.map((item, index) => (
        <g key={`${item.id}-${index}`} className="pointer-events-none" transform={`translate(${place(item.center[0])} ${item.center[1]})`}>
          <circle r="9" fill="#fff" stroke="var(--brand)" strokeWidth="4" />
          {!still && index < 6 && <circle r="9" fill="none" stroke="var(--mark)" strokeWidth="3" className="animate-ping [animation-duration:2.4s] [transform-box:fill-box] [transform-origin:center] motion-reduce:hidden" style={{ animationDelay: `${index * 220}ms` }} />}
        </g>
      ))}
      {named && (
        <g className="pointer-events-none" transform={`translate(${Math.min(width - nameWidth / 2 - 30, Math.max(nameWidth / 2 + 30, place(named.center[0])))} ${named.center[1]})`}>
          <rect x={-nameWidth / 2} y="-19" width={nameWidth} height="38" rx="5" fill="#0b0d12" stroke="var(--mark)" strokeWidth="1.500" />
          <text y="7" textAnchor="middle" fontSize="19" fontWeight="700" fill="#fff">{labels[named.id]}</text>
        </g>
      )}
    </svg>
  )
}
