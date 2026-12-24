'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { MobileSystem } from '@/lib/previews/specialty/types'

type Paint = { fill: string; stroke: string; width: number }

function paint(level: number, focus: boolean, idle = 'rgba(255,255,255,0.05)'): Paint {
  return {
    fill: level ? `rgba(var(--brand-rgb), ${0.28 + level * 0.42})` : idle,
    stroke: focus ? '#fff' : level ? 'var(--brand)' : 'rgba(255,255,255,0.34)',
    width: focus ? 2.4 : 1.5,
  }
}

export function MobileDiagram({
  levels,
  focus,
  vehicle,
  labels,
  onSelect,
  className = '',
}: {
  levels: Partial<Record<MobileSystem, number>>
  focus?: MobileSystem | null
  vehicle: string
  labels: Record<MobileSystem, string>
  onSelect: (system: MobileSystem) => void
  className?: string
}) {
  const reduce = useReducedMotion()
  const tone = (system: MobileSystem, idle?: string) => paint(levels[system] || 0, focus === system, idle)
  const pulse = (system: MobileSystem) =>
    (levels[system] || 0) > 0 ? (
      <motion.circle
        r="7"
        fill="var(--brand)"
        initial={{ opacity: 0.2 }}
        animate={reduce ? { opacity: 0.55 } : { opacity: [0.2, 0.9, 0.2] }}
        transition={{ duration: 1.6, repeat: Infinity }}
      />
    ) : null
  const group = (system: MobileSystem, children: React.ReactNode) => (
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

  const starting = tone('starting')
  const engine = tone('engine')
  const cooling = tone('cooling')
  const brakes = tone('brakes', 'rgba(255,255,255,0.08)')
  const electrical = tone('electrical')
  const pickup = /pickup|truck/i.test(vehicle)

  return (
    <svg viewBox="0 0 760 300" role="img" aria-label={`${vehicle} system diagram`} className={className}>
      <rect x="0" y="248" width="760" height="52" fill="#12140f" />
      <path d="M0 248 H760" stroke="rgba(198,161,91,0.35)" strokeWidth="2" />

      <path
        d={pickup ? 'M92 196 H668 L692 228 H78 Z' : 'M108 196 H640 L662 228 H92 Z'}
        fill="none"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="2"
      />

      {group(
        'cooling',
        <>
          <rect x={pickup ? 628 : 600} y="148" width="28" height="48" rx="4" fill={cooling.fill} stroke={cooling.stroke} strokeWidth={cooling.width} />
          <path d={`M${pickup ? 634 : 606} 156 H${pickup ? 650 : 622} M${pickup ? 634 : 606} 168 H${pickup ? 650 : 622} M${pickup ? 634 : 606} 180 H${pickup ? 650 : 622}`} stroke={cooling.stroke} strokeWidth="2" />
        </>,
      )}

      {group(
        'engine',
        <>
          <rect x={pickup ? 500 : 478} y="132" width="112" height="58" rx="8" fill={engine.fill} stroke={engine.stroke} strokeWidth={engine.width} />
          <rect x={pickup ? 516 : 494} y="146" width="24" height="16" rx="2" fill="rgba(0,0,0,0.28)" stroke={engine.stroke} />
          <rect x={pickup ? 548 : 526} y="146" width="24" height="16" rx="2" fill="rgba(0,0,0,0.28)" stroke={engine.stroke} />
          <rect x={pickup ? 580 : 558} y="146" width="24" height="16" rx="2" fill="rgba(0,0,0,0.28)" stroke={engine.stroke} />
        </>,
      )}

      {group(
        'starting',
        <>
          <rect x={pickup ? 456 : 434} y="150" width="36" height="28" rx="4" fill={starting.fill} stroke={starting.stroke} strokeWidth={starting.width} />
          <path d={`M${pickup ? 464 : 442} 150 V142 M${pickup ? 484 : 462} 150 V142`} stroke={starting.stroke} strokeWidth="3" />
        </>,
      )}

      {group(
        'electrical',
        <>
          <path
            d={pickup ? 'M248 118 H448 L470 188 H228 Z' : 'M250 112 H430 L456 188 H228 Z'}
            fill={electrical.fill}
            stroke={electrical.stroke}
            strokeWidth={electrical.width}
          />
          <rect x="278" y="132" width="72" height="22" rx="3" fill="rgba(8,8,8,0.45)" stroke={electrical.stroke} />
          <circle cx="292" cy="168" r="4" fill={electrical.stroke} />
          <circle cx="312" cy="168" r="4" fill={electrical.stroke} />
        </>,
      )}

      {pickup ? (
        <path d="M92 168 H236 V196 H92 Z" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
      ) : (
        <path d="M118 150 H228 L246 196 H108 Z" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
      )}

      {group(
        'brakes',
        <>
          <circle cx={pickup ? 168 : 176} cy="228" r="38" fill={brakes.fill} stroke={brakes.stroke} strokeWidth={brakes.width} />
          <circle cx={pickup ? 168 : 176} cy="228" r="14" fill="#10120e" stroke={brakes.stroke} />
          <circle cx={pickup ? 548 : 520} cy="228" r="38" fill={brakes.fill} stroke={brakes.stroke} strokeWidth={brakes.width} />
          <circle cx={pickup ? 548 : 520} cy="228" r="14" fill="#10120e" stroke={brakes.stroke} />
        </>,
      )}

      <text x="620" y="42" fill="rgba(255,255,255,0.55)" fontSize="13" fontWeight="700">
        {pickup ? 'PICKUP' : 'CAR'}
      </text>

      <g transform={`translate(${pickup ? 474 : 452} 164)`}>{pulse('starting')}</g>
      <g transform={`translate(${pickup ? 556 : 534} 160)`}>{pulse('engine')}</g>
      <g transform={`translate(${pickup ? 642 : 614} 172)`}>{pulse('cooling')}</g>
      <g transform={`translate(${pickup ? 168 : 176} 228)`}>{pulse('brakes')}</g>
      <g transform="translate(314 148)">{pulse('electrical')}</g>
    </svg>
  )
}
