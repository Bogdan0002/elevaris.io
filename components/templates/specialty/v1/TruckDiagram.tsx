'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { TruckSystem } from '@/lib/previews/specialty/types'

type Paint = { fill: string; stroke: string; width: number }

function paint(level: number, focus: boolean, idle = 'rgba(255,255,255,0.05)'): Paint {
  return {
    fill: level ? `rgba(var(--brand-rgb), ${0.28 + level * 0.42})` : idle,
    stroke: focus ? '#fff' : level ? 'var(--brand)' : 'rgba(255,255,255,0.34)',
    width: focus ? 2.4 : 1.5,
  }
}

function kindOf(vehicle: string): 'semi' | 'trailer' | 'box' | 'rv' {
  if (/^trailer$/i.test(vehicle)) return 'trailer'
  if (/rv|motorhome/i.test(vehicle)) return 'rv'
  if (/box|straight/i.test(vehicle)) return 'box'
  return 'semi'
}

export function TruckDiagram({
  levels,
  focus,
  vehicle,
  labels,
  onSelect,
  className = '',
}: {
  levels: Partial<Record<TruckSystem, number>>
  focus?: TruckSystem | null
  vehicle: string
  labels: Record<TruckSystem, string>
  onSelect: (system: TruckSystem) => void
  className?: string
}) {
  const reduce = useReducedMotion()
  const tone = (system: TruckSystem, idle?: string) => paint(levels[system] || 0, focus === system, idle)
  const pulse = (system: TruckSystem) =>
    (levels[system] || 0) > 0 ? (
      <motion.circle
        r="7"
        fill="var(--brand)"
        initial={{ opacity: 0.2 }}
        animate={reduce ? { opacity: 0.55 } : { opacity: [0.2, 0.9, 0.2] }}
        transition={{ duration: 1.6, repeat: Infinity }}
      />
    ) : null
  const group = (system: TruckSystem, children: React.ReactNode) => (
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

  const kind = kindOf(vehicle)
  const tires = tone('tires', 'rgba(255,255,255,0.08)')
  const brakes = tone('brakes')
  const diesel = tone('diesel')
  const battery = tone('battery')
  const trailer = tone('trailer')
  const wheels =
    kind === 'trailer'
      ? [168, 248, 520, 600]
      : kind === 'semi'
        ? [92, 292, 368, 548, 628]
        : [128, 548]

  return (
    <svg viewBox="0 0 760 300" role="img" aria-label={`${vehicle} system diagram`} className={className}>
      <rect x="0" y="248" width="760" height="52" fill="#121418" />
      <path d="M0 248 H760" stroke="rgba(226,59,47,0.35)" strokeWidth="2" />

      {kind === 'trailer' ? (
        group(
          'trailer',
          <>
            <rect x="86" y="92" width="588" height="112" rx="8" fill={trailer.fill} stroke={trailer.stroke} strokeWidth={trailer.width} />
            <path d="M118 118 H642 M118 146 H642 M118 174 H642" stroke={trailer.stroke} strokeWidth="2" opacity="0.55" />
            <rect x="86" y="188" width="36" height="28" rx="3" fill="rgba(0,0,0,0.28)" stroke={trailer.stroke} />
          </>,
        )
      ) : kind === 'semi' ? (
        <>
          {group(
            'trailer',
            <>
              <rect x="248" y="78" width="430" height="122" rx="8" fill={trailer.fill} stroke={trailer.stroke} strokeWidth={trailer.width} />
              <path d="M276 108 H648 M276 136 H648 M276 164 H648" stroke={trailer.stroke} strokeWidth="2" opacity="0.55" />
            </>,
          )}
          <path d="M78 128 H168 L214 198 H62 Z" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
          <rect x="188" y="148" width="62" height="52" rx="6" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
        </>
      ) : (
        <>
          <path
            d={kind === 'rv' ? 'M86 118 H248 L292 198 H70 Z' : 'M92 132 H214 L248 198 H74 Z'}
            fill="rgba(255,255,255,0.04)"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="2"
          />
          {group(
            'trailer',
            <>
              <rect x="248" y={kind === 'rv' ? 96 : 108} width="430" height={kind === 'rv' ? 104 : 92} rx="8" fill={trailer.fill} stroke={trailer.stroke} strokeWidth={trailer.width} />
              {kind === 'rv' ? (
                <>
                  <rect x="286" y="118" width="52" height="28" rx="3" fill="rgba(8,8,8,0.45)" stroke={trailer.stroke} />
                  <rect x="356" y="118" width="52" height="28" rx="3" fill="rgba(8,8,8,0.45)" stroke={trailer.stroke} />
                  <rect x="426" y="118" width="52" height="28" rx="3" fill="rgba(8,8,8,0.45)" stroke={trailer.stroke} />
                </>
              ) : (
                <path d="M276 138 H648 M276 164 H648" stroke={trailer.stroke} strokeWidth="2" opacity="0.55" />
              )}
            </>,
          )}
        </>
      )}

      {kind !== 'trailer' &&
        group(
          'diesel',
          <>
            <rect x={kind === 'semi' ? 196 : 118} y="156" width="48" height="34" rx="5" fill={diesel.fill} stroke={diesel.stroke} strokeWidth={diesel.width} />
            <rect x={kind === 'semi' ? 204 : 126} y="164" width="12" height="10" rx="2" fill="rgba(0,0,0,0.28)" stroke={diesel.stroke} />
            <rect x={kind === 'semi' ? 220 : 142} y="164" width="12" height="10" rx="2" fill="rgba(0,0,0,0.28)" stroke={diesel.stroke} />
          </>,
        )}

      {kind !== 'trailer' &&
        group(
          'battery',
          <>
            <rect x={kind === 'semi' ? 96 : 86} y="168" width="34" height="24" rx="4" fill={battery.fill} stroke={battery.stroke} strokeWidth={battery.width} />
            <path d={`M${kind === 'semi' ? 104 : 94} 168 V160 M${kind === 'semi' ? 122 : 112} 168 V160`} stroke={battery.stroke} strokeWidth="3" />
          </>,
        )}

      {group(
        'brakes',
        <>
          <rect x={kind === 'trailer' ? 300 : 360} y="188" width="78" height="18" rx="9" fill={brakes.fill} stroke={brakes.stroke} strokeWidth={brakes.width} />
          <rect x={kind === 'trailer' ? 392 : 452} y="188" width="78" height="18" rx="9" fill={brakes.fill} stroke={brakes.stroke} strokeWidth={brakes.width} />
        </>,
      )}

      {group(
        'tires',
        <>
          {wheels.map((x) => (
            <g key={x}>
              <circle cx={x} cy="228" r="28" fill={tires.fill} stroke={tires.stroke} strokeWidth={tires.width} />
              <circle cx={x} cy="228" r="11" fill="#10120e" stroke={tires.stroke} />
            </g>
          ))}
        </>,
      )}

      <text x="620" y="42" fill="rgba(255,255,255,0.55)" fontSize="13" fontWeight="700">
        {kind === 'trailer' ? 'TRAILER' : kind === 'rv' ? 'RV' : kind === 'box' ? 'BOX TRUCK' : 'SEMI'}
      </text>

      {wheels.slice(0, 2).map((x) => (
        <g key={`pulse-${x}`} transform={`translate(${x} 228)`}>
          {pulse('tires')}
        </g>
      ))}
      <g transform={`translate(${kind === 'trailer' ? 378 : 438} 197)`}>{pulse('brakes')}</g>
      {kind !== 'trailer' && <g transform={`translate(${kind === 'semi' ? 220 : 142} 172)`}>{pulse('diesel')}</g>}
      {kind !== 'trailer' && <g transform={`translate(${kind === 'semi' ? 113 : 103} 180)`}>{pulse('battery')}</g>}
      <g transform={`translate(${kind === 'trailer' ? 380 : 462} 138)`}>{pulse('trailer')}</g>
    </svg>
  )
}
