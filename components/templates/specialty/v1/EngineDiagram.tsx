'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { EngineSystem } from '@/lib/previews/specialty/types'

// Side view of an inline diesel: radiator and fan on the left, exhaust on the right.
const SHAPES: Record<EngineSystem, string[]> = {
  air: [
    'M392 14 h96 a8 8 0 0 1 8 8 v26 a8 8 0 0 1 -8 8 h-96 a8 8 0 0 1 -8 -8 v-26 a8 8 0 0 1 8 -8 Z',
    'M400 72 a24 24 0 1 1 -0.1 0 Z',
    'M358 84 h42 v10 h-42 Z',
  ],
  fuel: ['M176 68 h214 a5 5 0 0 1 0 10 h-214 a5 5 0 0 1 0 -10 Z', 'M198 78 h7 v26 h-7 Z', 'M248 78 h7 v26 h-7 Z', 'M298 78 h7 v26 h-7 Z', 'M348 78 h7 v26 h-7 Z'],
  cooling: ['M18 62 h78 v168 h-78 Z', 'M96 108 h42 v12 h-42 Z', 'M96 176 h42 v12 h-42 Z'],
  starting: ['M368 196 h54 a8 8 0 0 1 8 8 v32 a8 8 0 0 1 -8 8 h-54 a8 8 0 0 1 -8 -8 v-32 a8 8 0 0 1 8 -8 Z'],
  lubrication: ['M168 248 h236 a12 12 0 0 1 12 12 v22 a12 12 0 0 1 -12 12 h-236 a12 12 0 0 1 -12 -12 v-22 a12 12 0 0 1 12 -12 Z', 'M146 188 h26 v36 h-26 Z'],
  exhaust: ['M430 108 h36 v16 h-36 Z', 'M466 86 h86 a10 10 0 0 1 10 10 v42 a10 10 0 0 1 -10 10 h-86 a10 10 0 0 1 -10 -10 v-42 a10 10 0 0 1 10 -10 Z', 'M562 104 h54 v12 h-54 Z'],
}

const CYLINDERS = [188, 238, 288, 338]

export function EngineDiagram({
  levels,
  focus,
  labels,
  onSelect,
  className = '',
}: {
  levels: Partial<Record<EngineSystem, number>>
  focus?: EngineSystem | null
  labels: Record<EngineSystem, string>
  onSelect: (system: EngineSystem) => void
  className?: string
}) {
  const reduce = useReducedMotion()
  const running = Object.values(levels).some((level) => (level || 0) > 0)

  return (
    <svg viewBox="0 0 640 310" className={className} role="group" aria-label="Diesel engine systems">
      <path d="M96 114 H138 M96 182 H138" stroke="rgba(255,255,255,0.18)" strokeWidth="8" strokeLinecap="round" />
      <rect x="138" y="104" width="292" height="142" rx="6" fill="rgba(255,255,255,0.045)" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
      <rect x="146" y="112" width="276" height="16" rx="2" fill="rgba(255,255,255,0.08)" />
      {CYLINDERS.map((x, index) => (
        <g key={x}>
          <rect x={x} y="136" width="34" height="96" rx="3" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" />
          <line x1={x + 17} y1="152" x2={x + 17} y2="214" stroke="rgba(255,255,255,0.28)" strokeWidth="3" />
          <motion.rect
            x={x + 5}
            width="24"
            height="18"
            rx="2"
            fill="rgba(var(--brand-rgb),0.9)"
            initial={{ y: 148 }}
            animate={reduce ? { y: 158 } : { y: [146, 196, 146] }}
            transition={{ duration: running ? 0.65 : 1.5, repeat: Infinity, ease: 'easeInOut', delay: index * 0.14 }}
          />
        </g>
      ))}
      <motion.g
        style={{ transformOrigin: '57px 146px' }}
        animate={reduce ? undefined : { rotate: 360 }}
        transition={{ duration: running ? 1.2 : 3.6, repeat: Infinity, ease: 'linear' }}
      >
        <circle cx="57" cy="146" r="28" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" />
        {[0, 60, 120].map((angle) => (
          <path key={angle} d="M57 122 v48" stroke="rgba(255,255,255,0.55)" strokeWidth="3" transform={`rotate(${angle} 57 146)`} />
        ))}
        <circle cx="57" cy="146" r="6" fill="rgba(var(--brand-rgb),0.9)" />
      </motion.g>
      <text x="57" y="86" textAnchor="middle" fontSize="9" fontWeight="700" letterSpacing="1.5" fill="rgba(255,255,255,0.4)">FAN</text>
      <text x="284" y="124" textAnchor="middle" fontSize="10" fontWeight="700" letterSpacing="2" fill="rgba(255,255,255,0.35)">DIESEL</text>

      {(Object.keys(SHAPES) as EngineSystem[]).map((system) => {
        const level = levels[system] || 0
        const isFocus = focus === system
        return (
          <g key={system} role="button" tabIndex={0} aria-label={labels[system]} onClick={() => onSelect(system)} onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && onSelect(system)} className="cursor-pointer outline-none">
            <title>{labels[system]}</title>
            {SHAPES[system].map((d) => (
              <path
                key={d}
                d={d}
                style={{
                  fill: level ? `rgba(var(--brand-rgb), ${0.28 + level * 0.55})` : 'rgba(255,255,255,0.1)',
                  stroke: isFocus ? '#fff' : level ? 'var(--brand)' : 'rgba(255,255,255,0.38)',
                  strokeWidth: isFocus ? 2.5 : 1.5,
                  transition: 'fill 300ms, stroke 300ms',
                }}
              />
            ))}
            {system === 'air' && <text x="400" y="75" textAnchor="middle" fontSize="8" fontWeight="700" fill="rgba(255,255,255,0.8)" pointerEvents="none">TURBO</text>}
            {level === 1 &&
              SHAPES[system].map((d) => (
                <motion.path
                  key={`glow-${d}`}
                  d={d}
                  fill="none"
                  stroke="var(--brand)"
                  strokeWidth="6"
                  initial={{ opacity: 0 }}
                  animate={reduce ? { opacity: 0.35 } : { opacity: [0, 0.7, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity }}
                  pointerEvents="none"
                />
              ))}
          </g>
        )
      })}

      {running && !reduce && (
        <motion.path
          d="M96 114 H138 M96 182 H138 M358 89 H400 M430 116 H466"
          fill="none"
          stroke="rgba(255,255,255,0.7)"
          strokeWidth="2"
          strokeDasharray="3 10"
          strokeLinecap="round"
          animate={{ strokeDashoffset: [0, -26] }}
          transition={{ duration: 0.65, repeat: Infinity, ease: 'linear' }}
          pointerEvents="none"
        />
      )}
    </svg>
  )
}
