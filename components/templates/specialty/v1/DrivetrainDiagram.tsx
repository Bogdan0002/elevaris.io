'use client'

import { motion } from 'framer-motion'
import type { DrivetrainPart } from '@/lib/previews/specialty/types'

// Top-down 4x4 pickup, front on the left. Each part is one tappable group.
const SHAPES: Record<DrivetrainPart, string[]> = {
  coupling: ['M215 106 L247 117 L247 163 L215 174 Z'],
  transmission: ['M247 117 L334 126 L334 154 L247 163 Z'],
  'transfer-case': ['M334 118 h36 a6 6 0 0 1 6 6 v44 a6 6 0 0 1 -6 6 h-36 Z'],
  driveshaft: ['M376 135 h70 a5 5 0 0 1 0 10 h-70 Z', 'M346 176 L312 192 L136 192 L116 160 L124 155 L141 184 L308 184 L342 168 Z'],
  differential: ['M100 122 a18 18 0 1 1 -0.1 0 Z', 'M470 117 a23 23 0 1 1 -0.1 0 Z'],
  axles: ['M96 60 h8 v62 h-8 Z', 'M96 158 h8 v62 h-8 Z', 'M466 60 h8 v57 h-8 Z', 'M466 163 h8 v57 h-8 Z'],
}

const WHEELS = [
  [70, 24],
  [70, 220],
  [440, 24],
  [440, 220],
]

export function DrivetrainDiagram({
  levels,
  focus,
  labels,
  onSelect,
  className = '',
}: {
  /** 0–1 per part; drives the highlight strength. */
  levels: Partial<Record<DrivetrainPart, number>>
  focus?: DrivetrainPart | null
  labels: Record<DrivetrainPart, string>
  onSelect: (part: DrivetrainPart) => void
  className?: string
}) {
  const active = Object.values(levels).some((level) => (level || 0) > 0)
  return (
    <svg viewBox="0 0 600 280" className={className} role="group" aria-label="Pickup drivetrain">
      <path d="M40 70 Q40 40 80 40 H540 Q570 40 570 70 V210 Q570 240 540 240 H80 Q40 240 40 210 Z" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
      <path d="M200 40 V240 M340 40 V240" stroke="rgba(255,255,255,0.05)" strokeWidth="2" strokeDasharray="4 6" />
      <rect x="60" y="78" width="500" height="6" rx="3" fill="rgba(255,255,255,0.05)" />
      <rect x="60" y="196" width="500" height="6" rx="3" fill="rgba(255,255,255,0.05)" />
      {WHEELS.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="60" height="36" rx="7" fill="#050608" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
      ))}
      <rect x="125" y="104" width="88" height="72" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
      <text x="169" y="144" textAnchor="middle" fontSize="11" fontWeight="700" letterSpacing="2" fill="rgba(255,255,255,0.35)">ENGINE</text>
      <text x="22" y="144" textAnchor="middle" fontSize="9" fontWeight="700" letterSpacing="2" fill="rgba(255,255,255,0.3)" transform="rotate(-90 22 140)">FRONT</text>

      {(Object.keys(SHAPES) as DrivetrainPart[]).map((part) => {
        const level = levels[part] || 0
        const isFocus = focus === part
        return (
          <g key={part} role="button" tabIndex={0} aria-label={labels[part]} onClick={() => onSelect(part)} onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && onSelect(part)} className="cursor-pointer outline-none">
            <title>{labels[part]}</title>
            {SHAPES[part].map((d) => (
              <path
                key={d}
                d={d}
                style={{
                  fill: level ? `rgba(var(--brand-rgb), ${0.25 + level * 0.65})` : 'rgba(255,255,255,0.1)',
                  stroke: isFocus ? '#fff' : level ? 'var(--brand)' : 'rgba(255,255,255,0.35)',
                  strokeWidth: isFocus ? 2.5 : 1.5,
                  transition: 'fill 300ms, stroke 300ms',
                }}
              />
            ))}
            {level === 1 &&
              SHAPES[part].map((d) => (
                <motion.path
                  key={`glow-${d}`}
                  d={d}
                  fill="none"
                  stroke="var(--brand)"
                  strokeWidth="6"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 0.7, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity }}
                  pointerEvents="none"
                />
              ))}
          </g>
        )
      })}

      {active && (
        <motion.path
          d="M213 140 H452 M340 172 L310 188 L138 188 L118 158"
          fill="none"
          stroke="rgba(255,255,255,0.7)"
          strokeWidth="2"
          strokeDasharray="3 12"
          strokeLinecap="round"
          animate={{ strokeDashoffset: [0, -30] }}
          transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
          pointerEvents="none"
        />
      )}
    </svg>
  )
}
