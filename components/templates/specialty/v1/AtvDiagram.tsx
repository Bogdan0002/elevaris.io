'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { AtvSystem } from '@/lib/previews/specialty/types'

type Paint = { fill: string; stroke: string; width: number }

function paint(level: number, focus: boolean, idle = 'rgba(255,255,255,0.05)'): Paint {
  return {
    fill: level ? `rgba(var(--brand-rgb), ${0.28 + level * 0.42})` : idle,
    stroke: focus ? '#fff' : level ? 'var(--brand)' : 'rgba(255,255,255,0.34)',
    width: focus ? 2.4 : 1.5,
  }
}

export function AtvDiagram({
  levels,
  focus,
  machine,
  labels,
  onSelect,
  className = '',
}: {
  levels: Partial<Record<AtvSystem, number>>
  focus?: AtvSystem | null
  machine: string
  labels: Record<AtvSystem, string>
  onSelect: (system: AtvSystem) => void
  className?: string
}) {
  const reduce = useReducedMotion()
  const tone = (system: AtvSystem, idle?: string) => paint(levels[system] || 0, focus === system, idle)
  const pulse = (system: AtvSystem) =>
    (levels[system] || 0) > 0 ? (
      <motion.circle
        r="7"
        fill="var(--brand)"
        initial={{ opacity: 0.2 }}
        animate={reduce ? { opacity: 0.55 } : { opacity: [0.2, 0.9, 0.2] }}
        transition={{ duration: 1.6, repeat: Infinity }}
      />
    ) : null
  const group = (system: AtvSystem, children: React.ReactNode) => (
    <g
      role="button"
      tabIndex={0}
      aria-label={labels[system]}
      onClick={() => onSelect(system)}
      onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && onSelect(system)}
      className="cursor-pointer outline-none"
    >
      <title>{labels[system]}</title>
      {children}
    </g>
  )

  const engine = tone('engine')
  const electrical = tone('electrical')
  const drivetrain = tone('drivetrain')
  const suspension = tone('suspension')
  const wheels = tone('wheels', 'rgba(255,255,255,0.08)')
  const utv = /utv|side/i.test(machine)

  return (
    <svg viewBox="0 0 760 320" role="img" aria-label={`${machine} system diagram`} className={className}>
      <defs>
        <linearGradient id="atv-ground" x1="0" x2="1">
          <stop offset="0" stopColor="#1a140e" />
          <stop offset="1" stopColor="#241910" />
        </linearGradient>
      </defs>
      <rect x="0" y="262" width="760" height="58" fill="url(#atv-ground)" />
      <path d="M0 262 H760" stroke="rgba(196,120,70,0.35)" strokeWidth="2" />

      {group(
        'suspension',
        <>
          <path d="M176 206 L214 162 M540 206 L498 168" fill="none" stroke={suspension.stroke} strokeWidth={suspension.width + 3} />
          <rect x="202" y="148" width="16" height="48" rx="6" fill={suspension.fill} stroke={suspension.stroke} strokeWidth={suspension.width} />
          <rect x="490" y="154" width="16" height="44" rx="6" fill={suspension.fill} stroke={suspension.stroke} strokeWidth={suspension.width} />
        </>,
      )}

      {group(
        'wheels',
        <>
          <circle cx="168" cy="236" r="46" fill={wheels.fill} stroke={wheels.stroke} strokeWidth={wheels.width} />
          <circle cx="168" cy="236" r="16" fill="#120e0a" stroke={wheels.stroke} />
          <circle cx="548" cy="236" r="50" fill={wheels.fill} stroke={wheels.stroke} strokeWidth={wheels.width} />
          <circle cx="548" cy="236" r="18" fill="#120e0a" stroke={wheels.stroke} />
        </>,
      )}

      {group(
        'drivetrain',
        <>
          <path d="M214 228 H500" stroke={drivetrain.stroke} strokeWidth={drivetrain.width + 4} />
          <circle cx="300" cy="228" r="16" fill={drivetrain.fill} stroke={drivetrain.stroke} strokeWidth={drivetrain.width} />
          <circle cx="430" cy="228" r="16" fill={drivetrain.fill} stroke={drivetrain.stroke} strokeWidth={drivetrain.width} />
        </>,
      )}

      {group(
        'engine',
        <>
          <rect x="304" y="154" width="138" height="64" rx="10" fill={engine.fill} stroke={engine.stroke} strokeWidth={engine.width} />
          <rect x="320" y="168" width="28" height="20" rx="3" fill="rgba(0,0,0,0.28)" stroke={engine.stroke} />
          <rect x="356" y="168" width="28" height="20" rx="3" fill="rgba(0,0,0,0.28)" stroke={engine.stroke} />
          <rect x="392" y="168" width="28" height="20" rx="3" fill="rgba(0,0,0,0.28)" stroke={engine.stroke} />
          <path d="M332 128 V154 M398 122 V154" stroke={engine.stroke} strokeWidth="4" />
        </>,
      )}

      {group(
        'electrical',
        utv ? (
          <>
            <path d="M214 92 H486 L512 168 H198 Z" fill="none" stroke={electrical.stroke} strokeWidth={electrical.width + 1} />
            <path d="M214 128 H330 L348 176 H204 Z" fill={electrical.fill} stroke={electrical.stroke} strokeWidth={electrical.width} />
            <rect x="230" y="140" width="78" height="24" rx="4" fill="rgba(8,8,8,0.45)" stroke={electrical.stroke} />
            <circle cx="248" cy="176" r="5" fill={electrical.stroke} />
            <circle cx="272" cy="176" r="5" fill={electrical.stroke} />
            <path d="M348 150 H470 V176 H348 Z" fill={electrical.fill} stroke={electrical.stroke} strokeWidth={electrical.width} />
          </>
        ) : (
          <>
            <path d="M232 118 H292" stroke={electrical.stroke} strokeWidth="6" strokeLinecap="round" />
            <path d="M248 118 V146" stroke={electrical.stroke} strokeWidth="5" />
            <path d="M214 146 H318 L334 188 H200 Z" fill={electrical.fill} stroke={electrical.stroke} strokeWidth={electrical.width} />
            <rect x="228" y="156" width="64" height="20" rx="4" fill="rgba(8,8,8,0.45)" stroke={electrical.stroke} />
            <circle cx="244" cy="186" r="5" fill={electrical.stroke} />
            <circle cx="268" cy="186" r="5" fill={electrical.stroke} />
            <path d="M334 168 H470 L492 204 H318 Z" fill={electrical.fill} stroke={electrical.stroke} strokeWidth={electrical.width} />
          </>
        ),
      )}

      <path
        d={utv ? 'M198 176 H530 L552 214 H186 Z' : 'M200 188 H500 L522 214 H186 Z'}
        fill="none"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="2"
      />
      <text x="620" y="48" fill="rgba(255,255,255,0.55)" fontSize="13" fontWeight="700">
        {utv ? 'UTV' : 'ATV'}
      </text>

      <g transform="translate(372 186)">{pulse('engine')}</g>
      <g transform="translate(248 162)">{pulse('electrical')}</g>
      <g transform="translate(360 228)">{pulse('drivetrain')}</g>
      <g transform="translate(210 164)">{pulse('suspension')}</g>
      <g transform="translate(548 236)">{pulse('wheels')}</g>
    </svg>
  )
}
