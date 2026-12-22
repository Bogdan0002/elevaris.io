'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { FieldSystem } from '@/lib/previews/specialty/types'

type Paint = { fill: string; stroke: string; width: number }

function paint(level: number, focus: boolean, idle: string): Paint {
  return {
    fill: level ? `rgba(var(--brand-rgb), ${0.28 + level * 0.42})` : idle,
    stroke: focus ? '#fff' : level ? 'var(--brand)' : 'rgba(255,255,255,0.38)',
    width: focus ? 2.4 : 1.5,
  }
}

export function FieldDiagram({
  levels,
  focus,
  machine,
  onSelect,
  className = '',
}: {
  levels: Partial<Record<FieldSystem, number>>
  focus?: FieldSystem | null
  machine: string
  onSelect: (system: FieldSystem) => void
  className?: string
}) {
  const reduce = useReducedMotion()
  const tone = (system: FieldSystem, idle = 'rgba(255,255,255,0.06)') => paint(levels[system] || 0, focus === system, idle)
  const pulse = (system: FieldSystem) =>
    (levels[system] || 0) > 0 ? (
      <motion.circle
        r="7"
        fill="var(--brand)"
        initial={{ opacity: 0.2 }}
        animate={reduce ? { opacity: 0.55 } : { opacity: [0.2, 0.9, 0.2] }}
        transition={{ duration: 1.6, repeat: Infinity }}
      />
    ) : null

  const engine = tone('engine')
  const hydraulics = tone('hydraulics')
  const drivetrain = tone('drivetrain')
  const electrical = tone('electrical')
  const implementsTone = tone('implements')
  const heavy = /heavy/i.test(machine)
  const implement = /implement/i.test(machine)
  const combine = /combine/i.test(machine)

  return (
    <svg viewBox="0 0 760 320" role="img" aria-label={`${machine} field check diagram`} className={className}>
      <defs>
        <linearGradient id="field-ground" x1="0" x2="1">
          <stop offset="0" stopColor="#1a2116" />
          <stop offset="1" stopColor="#2a2418" />
        </linearGradient>
      </defs>
      <rect x="0" y="248" width="760" height="72" fill="url(#field-ground)" />
      <path d="M0 248 H760" stroke="rgba(196,164,106,0.35)" strokeWidth="2" />

      <g onClick={() => onSelect('implements')} className="cursor-pointer">
        <path
          d={combine ? 'M78 176 H210 L198 236 H92 Z' : implement ? 'M54 188 H188 L176 238 H66 Z' : 'M96 196 H206 L196 236 H108 Z'}
          fill={implementsTone.fill}
          stroke={implementsTone.stroke}
          strokeWidth={implementsTone.width}
        />
        <path d="M118 236 V252 M150 236 V252 M182 236 V250" stroke={implementsTone.stroke} strokeWidth="3" />
        <text x="128" y="168" fill="rgba(255,255,255,0.55)" fontSize="12" fontWeight="700">
          {combine ? 'HEADER' : 'IMPLEMENT'}
        </text>
      </g>

      <g onClick={() => onSelect('hydraulics')} className="cursor-pointer">
        <path d="M214 168 C250 150, 286 150, 318 172" fill="none" stroke={hydraulics.stroke} strokeWidth={hydraulics.width + 2} />
        <rect x="246" y="142" width="54" height="16" rx="4" fill={hydraulics.fill} stroke={hydraulics.stroke} strokeWidth={hydraulics.width} />
        <circle cx="252" cy="150" r="5" fill={hydraulics.stroke} />
      </g>

      <g onClick={() => onSelect('engine')} className="cursor-pointer">
        <rect x="300" y="118" width="150" height="78" rx="8" fill={engine.fill} stroke={engine.stroke} strokeWidth={engine.width} />
        <rect x="318" y="132" width="28" height="22" rx="3" fill="rgba(0,0,0,0.25)" stroke={engine.stroke} />
        <rect x="356" y="132" width="28" height="22" rx="3" fill="rgba(0,0,0,0.25)" stroke={engine.stroke} />
        <rect x="394" y="132" width="28" height="22" rx="3" fill="rgba(0,0,0,0.25)" stroke={engine.stroke} />
        <path d="M332 96 V118 M400 88 V118" stroke={engine.stroke} strokeWidth="4" />
        <text x="348" y="180" fill="rgba(255,255,255,0.7)" fontSize="12" fontWeight="700">
          DIESEL
        </text>
      </g>

      <g onClick={() => onSelect('electrical')} className="cursor-pointer">
        <rect x="468" y="108" width="118" height="92" rx="10" fill={electrical.fill} stroke={electrical.stroke} strokeWidth={electrical.width} />
        <rect x="486" y="122" width="82" height="42" rx="4" fill="rgba(8,12,8,0.45)" stroke={electrical.stroke} />
        <circle cx="500" cy="180" r="6" fill={electrical.stroke} />
        <circle cx="524" cy="180" r="6" fill={electrical.stroke} />
        <text x="492" y="100" fill="rgba(255,255,255,0.55)" fontSize="12" fontWeight="700">
          CAB
        </text>
      </g>

      <g onClick={() => onSelect('drivetrain')} className="cursor-pointer">
        <path d="M330 196 H560" stroke={drivetrain.stroke} strokeWidth={drivetrain.width + 3} />
        <circle cx="338" cy="236" r={heavy ? 42 : 34} fill={drivetrain.fill} stroke={drivetrain.stroke} strokeWidth={drivetrain.width} />
        <circle cx="338" cy="236" r="12" fill="#0e120e" stroke={drivetrain.stroke} />
        <circle cx="548" cy="228" r={heavy ? 52 : 46} fill={drivetrain.fill} stroke={drivetrain.stroke} strokeWidth={drivetrain.width} />
        <circle cx="548" cy="228" r="16" fill="#0e120e" stroke={drivetrain.stroke} />
        <path d="M548 182 V200" stroke={drivetrain.stroke} strokeWidth="3" />
      </g>

      <g transform="translate(372 150)">{pulse('engine')}</g>
      <g transform="translate(274 150)">{pulse('hydraulics')}</g>
      <g transform="translate(548 228)">{pulse('drivetrain')}</g>
      <g transform="translate(526 142)">{pulse('electrical')}</g>
      <g transform="translate(148 206)">{pulse('implements')}</g>
    </svg>
  )
}
