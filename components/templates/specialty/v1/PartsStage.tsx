'use client'

import { useId, useMemo } from 'react'
import type { PartShape, PartsScene } from '@/lib/previews/specialty/parts-map'
import { useLocale } from './locale'

const EASE = 'transform 520ms cubic-bezier(.2,.9,.25,1.12), opacity 320ms ease'

/** The vehicle. Every part is a cut-out of the same render, so it can lift off, light up and fly apart. */
export function VehicleStage({ scene, active, picked, apart, showHints = false, onTap }: {
  scene: PartsScene
  active: PartShape | null
  picked: string[]
  apart: boolean
  showHints?: boolean
  onTap?: (part: PartShape) => void
}) {
  const id = useId().replace(/:/g, '')
  const { tx } = useLocale()
  const [width, height] = scene.size
  // The lifted part is drawn last so it sits on top of its neighbours.
  const ordered = useMemo(() => (active ? [...scene.parts.filter((item) => item !== active), active] : scene.parts), [scene, active])
  const hints = useMemo(() => scene.parts.filter((item) => /^(mirror|headlight|taillight|door-f|tailgate|alternator|battery|trunk)/.test(item.key)), [scene])

  return (
    <svg viewBox={scene.frame.join(' ')} className="block h-full max-h-full w-full select-none overflow-visible" role="group" aria-label={tx('Vehicle parts')}>
      <defs>
        {scene.parts.map((item) => <clipPath key={item.key} id={`${id}-${item.key}`}><path d={item.d} /></clipPath>)}
        <filter id={`${id}-soft`} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="9" /></filter>
        <mask id={`${id}-mask`}><rect x="18" y="18" width={width - 36} height={height - 36} fill="#fff" filter={`url(#${id}-soft)`} /></mask>
      </defs>
      {/* Step back a little when apart, so the outer parts stay in the picture. */}
      <g style={{ transform: `scale(${apart ? 0.86 : 1})`, transformOrigin: `${scene.frame[0] + scene.frame[2] / 2}px ${scene.frame[1] + scene.frame[3] / 2}px`, transition: EASE }}>
      <g transform={scene.mirrored ? `translate(${width} 0) scale(-1 1)` : undefined}>
        <g mask={`url(#${id}-mask)`}>
          <image href={scene.image} width={width} height={height} style={{ opacity: apart ? 0.3 : 1, transition: 'opacity 400ms ease' }} />
        </g>
        {ordered.map((item) => (
          <path
            key={item.key}
            d={item.d}
            fill="#0b0b0a"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth={1.2}
            strokeDasharray="5 5"
            className="pointer-events-none"
            style={{ opacity: apart ? 0.55 : active === item ? 0.92 : 0, transition: 'opacity 260ms ease' }}
          />
        ))}
        {ordered.map((item) => {
          const isActive = active === item
          const isPicked = picked.includes(item.key)
          const reach = apart ? (isActive ? 1.15 : 1) : isActive ? 0.42 : 0
          const [dx, dy] = [item.explode[0] * reach, item.explode[1] * reach]
          return (
            <g key={item.key} className="group motion-reduce:!transition-none" style={{ transform: `translate(${dx}px, ${dy}px)`, transition: EASE }}>
              <path d={item.d} fill="#000" className="pointer-events-none" style={{ transform: 'translate(5px, 10px)', opacity: isActive ? 0.55 : apart ? 0.3 : 0, transition: 'opacity 260ms ease' }} />
              <g clipPath={`url(#${id}-${item.key})`} className="pointer-events-none">
                <image href={scene.image} width={width} height={height} />
                <image href={scene.lit} width={width} height={height} style={{ opacity: isActive || isPicked ? 1 : 0, transition: 'opacity 260ms ease' }} />
              </g>
              <path
                d={item.d}
                data-part={item.key}
                fill="transparent"
                stroke={isActive ? '#FFD9C2' : isPicked ? 'var(--brand, #E65A19)' : '#fff'}
                strokeWidth={isActive ? 2.4 : 1.6}
                strokeLinejoin="round"
                role={onTap ? 'button' : undefined}
                tabIndex={onTap ? 0 : undefined}
                aria-label={tx(item.label)}
                aria-pressed={isActive}
                onClick={() => onTap?.(item)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.preventDefault()
                  onTap?.(item)
                }}
                className={`cursor-pointer outline-none transition-[stroke-opacity,fill] duration-150 [-webkit-tap-highlight-color:transparent] hover:fill-[rgba(255,115,51,0.16)] focus-visible:[stroke-opacity:1] ${isActive || isPicked ? '[stroke-opacity:1]' : apart ? '[stroke-opacity:0.3] hover:[stroke-opacity:1]' : '[stroke-opacity:0] hover:[stroke-opacity:0.9]'}`}
              />
              {item.hit && onTap && <circle cx={item.center[0]} cy={item.center[1]} r={item.hit} data-tap={item.key} fill="transparent" className="cursor-pointer" onClick={() => onTap(item)} />}
              {isPicked && (
                <g transform={`translate(${item.center[0]} ${item.center[1]}) scale(${scene.mirrored ? -1 : 1} 1)`} className="pointer-events-none">
                  <circle r="14" fill="#171816" stroke="#fff" strokeWidth="2" />
                  <path d="M-6 0.500 L-1.800 4.800 L6.500 -4.500" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </g>
              )}
            </g>
          )
        })}
        {showHints && hints.map((item, index) => (
          <g key={item.key} className="pointer-events-none" transform={`translate(${item.center[0]} ${item.center[1]})`}>
            <circle r="9" fill="var(--brand, #E65A19)" stroke="#fff" strokeWidth="2.500" />
            <circle r="9" fill="none" stroke="var(--brand, #E65A19)" strokeWidth="3" className="motion-reduce:hidden">
              <animate attributeName="r" values="9;28" dur="1.800s" begin={`${index * 0.35}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.900;0" dur="1.800s" begin={`${index * 0.35}s`} repeatCount="indefinite" />
            </circle>
          </g>
        ))}
      </g>
      </g>
    </svg>
  )
}
