'use client'

import { useId } from 'react'
import type { TireSize, TireSizePart } from '@/lib/previews/specialty/tire-size'

const SPOKES = [0, 72, 144, 216, 288]

/** A tire seen side-on, with the size molded into the sidewall; each part of the size is tappable. */
export function TireSidewall({ size, active, onSelect, className = '' }: { size: TireSize; active: TireSizePart; onSelect: (part: TireSizePart) => void; className?: string }) {
  const id = useId().replace(/:/g, '')
  const parts: Array<{ part: TireSizePart; text: string; gap?: boolean }> = [
    ...(size.type ? [{ part: 'type' as const, text: size.type }] : []),
    { part: 'width', text: String(size.width) },
    { part: 'ratio', text: `/${size.ratio}` },
    { part: 'construction', text: size.construction },
    { part: 'rim', text: String(size.rim) },
    ...(size.load && size.speed
      ? [
          { part: 'load' as const, text: String(size.load), gap: true },
          { part: 'speed' as const, text: size.speed },
        ]
      : []),
  ]
  return (
    <svg viewBox="0 0 400 400" className={className} role="group" aria-label={`Tire size ${size.text}`}>
      <defs>
        <radialGradient id={`${id}-rubber`} cx="50%" cy="50%" r="50%">
          <stop offset="60%" stopColor="#1b1d22" />
          <stop offset="100%" stopColor="#08090b" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e5e7eb" />
          <stop offset="45%" stopColor="#6b7280" />
          <stop offset="100%" stopColor="#d1d5db" />
        </linearGradient>
        <path id={`${id}-arc`} d="M 62 210 A 138 138 0 0 1 338 210" />
      </defs>
      <circle cx="200" cy="200" r="192" fill={`url(#${id}-rubber)`} />
      <circle cx="200" cy="200" r="186" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" strokeDasharray="6 9" />
      <circle cx="200" cy="200" r="170" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1.5" />
      <circle cx="200" cy="200" r="108" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="1.5" />
      <circle cx="200" cy="200" r="102" fill={`url(#${id}-rim)`} />
      <circle cx="200" cy="200" r="92" fill="#0d0f13" />
      {SPOKES.map((angle) => (
        <path key={angle} d="M 194 118 L 206 118 L 212 178 L 188 178 Z" fill={`url(#${id}-rim)`} opacity="0.9" transform={`rotate(${angle} 200 200)`} />
      ))}
      <circle cx="200" cy="200" r="26" fill={`url(#${id}-rim)`} />
      <circle cx="200" cy="200" r="10" fill="#0d0f13" />
      <text fontSize="34" fontWeight="900" letterSpacing="1.5" style={{ fontFamily: 'inherit' }}>
        <textPath href={`#${id}-arc`} startOffset="50%" textAnchor="middle">
          {parts.map(({ part, text, gap }) => (
            <tspan
              key={part}
              dx={gap ? 14 : 0}
              onClick={() => onSelect(part)}
              className="cursor-pointer"
              style={{
                fill: part === active ? 'var(--brand)' : 'rgba(255,255,255,0.55)',
                stroke: part === active ? 'var(--brand)' : 'rgba(0,0,0,0.6)',
                strokeWidth: 0.6,
                transition: 'fill 200ms',
              }}
            >
              {text}
            </tspan>
          ))}
        </textPath>
      </text>
      <text x="200" y="322" textAnchor="middle" fontSize="11" fontWeight="700" letterSpacing="4" fill="rgba(255,255,255,0.22)">
        TUBELESS · RADIAL
      </text>
    </svg>
  )
}
