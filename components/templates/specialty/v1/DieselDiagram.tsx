'use client'

import type { DieselSystem } from '@/lib/previews/specialty/types'

type Paint = { fill: string; stroke: string; width: number }

function paint(level: number, focus: boolean): Paint {
  return {
    fill: level ? `rgba(var(--brand-rgb), ${0.28 + level * 0.42})` : 'rgba(255,255,255,0.04)',
    stroke: focus ? '#fff' : level ? 'var(--brand)' : 'rgba(255,255,255,0.28)',
    width: focus ? 2.4 : 1.3,
  }
}

export function DieselDiagram({
  levels,
  focus,
  labels,
  onSelect,
  className = '',
}: {
  levels: Partial<Record<DieselSystem, number>>
  focus?: DieselSystem | null
  labels: Record<DieselSystem, string>
  onSelect: (system: DieselSystem) => void
  className?: string
}) {
  const tone = (system: DieselSystem) => paint(levels[system] || 0, focus === system)
  const group = (system: DieselSystem, children: React.ReactNode) => (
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
  const turbo = tone('turbo')
  const fuel = tone('fuel')
  const cooling = tone('cooling')
  const transmission = tone('transmission')
  const drivetrain = tone('drivetrain')
  const electrical = tone('electrical')

  return (
    <svg viewBox="0 0 760 360" className={className} role="group" aria-label="Diesel truck systems">
      <ellipse cx="390" cy="318" rx="280" ry="14" fill="rgba(0,0,0,0.35)" />

      <path d="M86 214 H214 L248 128 H430 L468 168 H612 L648 214 H690 V268 H86 Z" fill="#1a1d22" stroke="rgba(255,255,255,0.18)" />
      <path d="M248 128 H430 L448 168 H268 Z" fill="#12151a" stroke="rgba(255,255,255,0.16)" />
      <path d="M468 176 H604 L628 214 H468 Z" fill="#15181d" stroke="rgba(255,255,255,0.12)" />
      <rect x="92" y="222" width="86" height="18" rx="3" fill="#0e1115" />
      <circle cx="176" cy="274" r="34" fill="#0c0e12" stroke="#8d939a" strokeWidth="6" />
      <circle cx="176" cy="274" r="14" fill="#2a2e34" />
      <circle cx="612" cy="274" r="34" fill="#0c0e12" stroke="#8d939a" strokeWidth="6" />
      <circle cx="612" cy="274" r="14" fill="#2a2e34" />

      {group(
        'cooling',
        <>
          <rect x="108" y="168" width="78" height="52" rx="4" fill={cooling.fill} stroke={cooling.stroke} strokeWidth={cooling.width} />
          <path d="M120 180 H174 M120 192 H174 M120 204 H174" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
        </>,
      )}
      {group(
        'engine',
        <>
          <rect x="214" y="176" width="168" height="78" rx="6" fill={engine.fill} stroke={engine.stroke} strokeWidth={engine.width} />
          <rect x="236" y="192" width="36" height="28" rx="3" fill="#101318" stroke="rgba(255,255,255,0.2)" />
          <rect x="286" y="192" width="36" height="28" rx="3" fill="#101318" stroke="rgba(255,255,255,0.2)" />
          <rect x="336" y="192" width="28" height="28" rx="3" fill="#101318" stroke="rgba(255,255,255,0.2)" />
        </>,
      )}
      {group(
        'turbo',
        <>
          <circle cx="404" cy="168" r="28" fill={turbo.fill} stroke={turbo.stroke} strokeWidth={turbo.width} />
          <circle cx="404" cy="168" r="12" fill="#101318" stroke={turbo.stroke} />
          <path d="M432 168 H456" stroke={turbo.stroke} strokeWidth="6" strokeLinecap="round" />
        </>,
      )}
      {group(
        'fuel',
        <>
          <rect x="248" y="150" width="118" height="18" rx="4" fill={fuel.fill} stroke={fuel.stroke} strokeWidth={fuel.width} />
          {[262, 290, 318, 346].map((x) => (
            <rect key={x} x={x} y="166" width="10" height="16" rx="2" fill={fuel.fill} stroke={fuel.stroke} />
          ))}
        </>,
      )}
      {group(
        'electrical',
        <>
          <rect x="456" y="188" width="52" height="34" rx="4" fill={electrical.fill} stroke={electrical.stroke} strokeWidth={electrical.width} />
          <path d="M470 198 L484 198 L476 210 L490 210" fill="none" stroke={electrical.stroke} strokeWidth="2" />
        </>,
      )}
      {group(
        'transmission',
        <>
          <rect x="392" y="228" width="92" height="42" rx="6" fill={transmission.fill} stroke={transmission.stroke} strokeWidth={transmission.width} />
          <path d="M408 240 H468 M408 256 H468" stroke="rgba(255,255,255,0.25)" strokeWidth="2" />
        </>,
      )}
      {group(
        'drivetrain',
        <>
          <path d="M484 248 H590" stroke={drivetrain.stroke} strokeWidth="10" strokeLinecap="round" />
          <path d="M484 248 H590" stroke={drivetrain.fill} strokeWidth="4" strokeLinecap="round" />
          <circle cx="536" cy="248" r="10" fill={drivetrain.fill} stroke={drivetrain.stroke} strokeWidth={drivetrain.width} />
        </>,
      )}
    </svg>
  )
}
