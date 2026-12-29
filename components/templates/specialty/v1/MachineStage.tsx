'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { MACHINE_SIZE, type Camera, type MachineScene } from '@/lib/previews/specialty/machines'
import { radius } from './shared'

const [WIDTH, HEIGHT] = MACHINE_SIZE
const EASE = 'cubic-bezier(.3,.85,.25,1)'

export interface MachineStageProps {
  scene: MachineScene
  /** Systems to show, in order. Ones the picture does not have are skipped. */
  systems: Array<{ id: string; label: string }>
  /** 0 to 1 per system: how strongly it lights up. */
  levels: Record<string, number>
  /** The system that is named and gets the strongest light. */
  main: string | null
  /** Moves the camera in on the main system. */
  zoomed: boolean
  /** Body see-through or not. */
  open: boolean
  still: boolean
  onSelect: (id: string) => void
}

/**
 * A photoreal machine that turns see-through and lights up its systems in the shop's own color.
 * Fill a positioned box with it. Everything it knows about a machine comes from lib/previews/specialty/machines.ts.
 */
export function MachineStage({ scene, systems, levels, main, zoomed, open, still, onSelect }: MachineStageProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<[number, number]>([0, 0])
  const [over, setOver] = useState<string | null>(null)

  useEffect(() => {
    const node = boxRef.current
    if (!node) return
    const measure = () => setBox([node.clientWidth, node.clientHeight])
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const shown = systems.filter((item) => scene.parts[item.id])
  const mainPart = main ? scene.parts[main] : undefined
  const [fx, fy, fw, fh] = scene.frame
  const fit = Math.min(box[0] / fw, box[1] / fh) || 0
  const target: Camera = zoomed && mainPart ? mainPart.focus : [fx + fw / 2, fy + fh / 2, 1]
  const scale = fit * target[2]
  const world: CSSProperties = {
    width: WIDTH, height: HEIGHT, transformOrigin: '0 0',
    transform: `translate(${(box[0] / 2 - target[0] * scale).toFixed(1)}px, ${(box[1] / 2 - target[1] * scale).toFixed(1)}px) scale(${scale.toFixed(4)})`,
    transition: still || !fit ? undefined : `transform 900ms ${EASE}`,
  }
  // Dots and names keep their size on screen while the picture zooms.
  const px = scale ? 1 / scale : 1
  const picture = open && scene.xray ? scene.xray : scene.image
  const fade = scene.from ? `linear-gradient(90deg, transparent ${scene.from - 34}px, #000 ${scene.from + 26}px)` : undefined
  const name = shown.find((item) => item.id === (over || main))
  const namePart = name && scene.parts[name.id]
  const nameWidth = name ? name.label.length * 7.7 + 26 : 0

  return (
    <div ref={boxRef} data-machine={scene.id} className="absolute inset-0 select-none overflow-hidden">
      {fit > 0 && (
        <>
          <div aria-hidden className={`absolute left-0 top-0 ${scene.photo ? '' : '[mix-blend-mode:screen]'}`} style={{ ...world, maskImage: fade, WebkitMaskImage: fade }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={scene.image} alt="" draggable={false} width={WIDTH} height={HEIGHT} className="absolute inset-0 max-w-none" />
            {scene.xray && (
              <div className="absolute inset-0" style={{ clipPath: `inset(0 ${open ? 0 : 100}% 0 0)`, transition: still ? undefined : 'clip-path 1150ms cubic-bezier(.55,.1,.3,1)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={scene.xray} alt="" draggable={false} width={WIDTH} height={HEIGHT} className="absolute inset-0 max-w-none" />
              </div>
            )}
            <div className="absolute inset-0 bg-black" style={{ opacity: mainPart ? 0.38 : 0, transition: 'opacity 500ms ease' }} />
            {shown.map((item) => {
              const level = item.id === main ? 1 : levels[item.id] ? 0.3 + levels[item.id] * 0.45 : 0
              return (
                <div key={item.id} className="absolute inset-0" style={{ opacity: level, visibility: level ? 'visible' : 'hidden', transition: still ? undefined : 'opacity 450ms ease, visibility 450ms', filter: item.id === main ? `drop-shadow(0 0 ${Math.round(9 * px)}px var(--mark))` : undefined }}>
                  <div className={`absolute inset-0 [isolation:isolate] ${item.id === main && !still ? 'animate-[machine-glow_2.4s_ease-in-out_infinite]' : ''}`} style={{ clipPath: `path(evenodd, '${scene.parts[item.id].d}')` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={picture} alt="" draggable={false} width={WIDTH} height={HEIGHT} className="absolute inset-0 max-w-none [filter:grayscale(1)_brightness(2.1)_contrast(0.92)]" />
                    <div className="absolute inset-0 bg-[var(--mark)] [mix-blend-mode:multiply]" />
                    <div className="absolute inset-0 bg-[var(--mark)] opacity-[0.22] [mix-blend-mode:screen]" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={picture} alt="" draggable={false} width={WIDTH} height={HEIGHT} className="absolute inset-0 max-w-none opacity-60 [mix-blend-mode:screen]" />
                  </div>
                </div>
              )
            })}
          </div>
          {scene.xray && !still && (
            <div aria-hidden className="pointer-events-none absolute inset-y-0 w-28 bg-gradient-to-r from-transparent via-[rgba(var(--brand-rgb),0.25)] to-white/70" style={{ left: open ? '100%' : '-7rem', opacity: open ? 0 : 1, transition: 'left 1150ms cubic-bezier(.55,.1,.3,1), opacity 250ms ease 950ms' }} />
          )}
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="absolute left-0 top-0 overflow-visible [font-family:var(--font-industrial-body),sans-serif]" style={world} role="group" aria-label={`${scene.name}. Tap a system.`}>
            {shown.map((item) => {
              const on = item.id === main
              const active = on || over === item.id
              const part = scene.parts[item.id]
              const pick = () => onSelect(item.id)
              const enter = (event: React.PointerEvent) => event.pointerType === 'mouse' && setOver(item.id)
              return (
                <g key={item.id}>
                  <path
                    d={part.d}
                    data-system={item.id}
                    fillRule="evenodd"
                    fill="var(--mark)"
                    fillOpacity={over === item.id && !on ? 0.2 : 0}
                    stroke="var(--mark)"
                    strokeOpacity={active ? 1 : levels[item.id] ? 0.45 : 0}
                    strokeWidth={(on ? 2 : 1.6) * px}
                    strokeLinejoin="round"
                    role="button"
                    tabIndex={0}
                    aria-label={item.label}
                    aria-pressed={on}
                    pointerEvents="all"
                    onClick={pick}
                    onPointerEnter={enter}
                    onPointerLeave={() => setOver(null)}
                    onFocus={(event) => event.currentTarget.matches(':focus-visible') && setOver(item.id)}
                    onBlur={() => setOver(null)}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter' && event.key !== ' ') return
                      event.preventDefault()
                      pick()
                    }}
                    className="cursor-pointer outline-none transition-[stroke-opacity,fill-opacity] duration-200 [-webkit-tap-highlight-color:transparent]"
                  />
                </g>
              )
            })}
            {shown.map((item) => {
              const { spot } = scene.parts[item.id]
              const on = item.id === main
              return (
                <g key={item.id} style={{ transform: `translate(${spot[0]}px, ${spot[1]}px) scale(${px})`, transition: still ? undefined : `transform 900ms ${EASE}` }} className="cursor-pointer" onClick={() => onSelect(item.id)} onPointerEnter={(event) => event.pointerType === 'mouse' && setOver(item.id)} onPointerLeave={() => setOver(null)}>
                  <circle r="20" fill="transparent" />
                  {!on && !still && <circle r="7" fill="none" stroke="#fff" strokeWidth="1.500" className="animate-ping [animation-duration:2.6s] [transform-box:fill-box] [transform-origin:center] motion-reduce:hidden" />}
                  <circle r={on ? 5.5 : 6.5} fill="#fff" />
                  <circle r={on ? 3.2 : 3.8} fill="var(--mark)" />
                </g>
              )
            })}
            {name && namePart && (
              <g className="pointer-events-none" style={{ transform: `translate(${namePart.spot[0]}px, ${namePart.spot[1]}px) scale(${px})`, transition: still ? undefined : `transform 900ms ${EASE}` }}>
                <line y1="-7" y2="-30" stroke="#fff" strokeWidth="1.500" />
                <rect x={-nameWidth / 2} y="-60" width={nameWidth} height="30" rx="4" fill="#0b0d12" stroke="var(--mark)" strokeWidth="1.500" />
                <text y="-40" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff">{name.label}</text>
              </g>
            )}
          </svg>
        </>
      )}
    </div>
  )
}

/** Small two-way switch between the body and what is under it. */
export function BodySwitch({ open, onChange }: { open: boolean; onChange: (open: boolean) => void }) {
  return (
    <div className={`${radius} pointer-events-auto flex shrink-0 overflow-hidden border border-white/20 bg-black/60`} role="group" aria-label="View">
      {[false, true].map((value) => (
        <button key={String(value)} type="button" data-body={value ? 'inside' : 'outside'} aria-pressed={open === value} onClick={() => onChange(value)} className={`h-10 px-3.5 text-xs font-bold transition ${open === value ? 'bg-[var(--accent)] text-[var(--bg)]' : 'text-white/80 hover:text-white'}`}>
          {value ? 'X-ray' : 'Body'}
        </button>
      ))}
    </div>
  )
}
