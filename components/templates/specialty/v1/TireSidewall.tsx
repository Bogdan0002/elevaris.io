'use client'

import { useId } from 'react'
import type { TireSize, TireSizePart } from '@/lib/previews/specialty/tire-size'

/** A real tire seen side-on, with the size molded into the sidewall; each part of the size is tappable. */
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
        <path id={`${id}-arc`} d="M 62 210 A 138 138 0 0 1 338 210" />
      </defs>
      <circle cx="200" cy="200" r="190" fill="#0b0c0e" />
      <image href="/machine-studio/wheel-stock.webp" x="4" y="4" width="392" height="392" />
      <text fontSize="34" fontWeight="900" letterSpacing="1.5" style={{ fontFamily: 'inherit' }}>
        <textPath href={`#${id}-arc`} startOffset="50%" textAnchor="middle">
          {parts.map(({ part, text, gap }) => (
            <tspan
              key={part}
              dx={gap ? 14 : 0}
              onClick={() => onSelect(part)}
              className="cursor-pointer"
              style={{
                fill: part === active ? 'var(--mark)' : 'rgba(255,255,255,0.82)',
                filter: part === active ? 'drop-shadow(0 0 7px var(--mark))' : 'drop-shadow(0 1.5px 1px #000)',
                transition: 'fill 200ms',
              }}
            >
              {text}
            </tspan>
          ))}
        </textPath>
      </text>
    </svg>
  )
}
