'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { BodyZone } from '@/lib/previews/specialty/types'

type Paint = { fill: string; stroke: string; width: number }

function paint(level: number, focus: boolean): Paint {
  return {
    fill: level ? `rgba(var(--brand-rgb), ${0.28 + level * 0.42})` : 'rgba(255,255,255,0.05)',
    stroke: focus ? '#fff' : level ? 'var(--brand)' : 'rgba(255,255,255,0.32)',
    width: focus ? 2.4 : 1.5,
  }
}

export function BodyMapDiagram({
  levels,
  focus,
  labels,
  onSelect,
  className = '',
}: {
  levels: Partial<Record<BodyZone, number>>
  focus?: BodyZone | null
  labels: Record<BodyZone, string>
  onSelect: (zone: BodyZone) => void
  className?: string
}) {
  const reduce = useReducedMotion()
  const tone = (zone: BodyZone) => paint(levels[zone] || 0, focus === zone)
  const pulse = (zone: BodyZone) =>
    (levels[zone] || 0) > 0 ? (
      <motion.circle
        r="7"
        fill="var(--brand)"
        initial={{ opacity: 0.2 }}
        animate={reduce ? { opacity: 0.55 } : { opacity: [0.2, 0.9, 0.2] }}
        transition={{ duration: 1.6, repeat: Infinity }}
      />
    ) : null
  const group = (zone: BodyZone, children: React.ReactNode) => (
    <g
      role="button"
      tabIndex={0}
      aria-label={labels[zone]}
      onClick={() => onSelect(zone)}
      onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && onSelect(zone)}
      className="cursor-pointer outline-none"
    >
      <title>{labels[zone]}</title>
      {children}
    </g>
  )

  const front = tone('front')
  const side = tone('side')
  const rear = tone('rear')
  const finish = tone('finish')

  return (
    <svg viewBox="0 0 760 320" role="img" aria-label="Vehicle damage map" className={className}>
      <defs>
        <linearGradient id="body-floor" x1="0" x2="1">
          <stop offset="0" stopColor="#14181c" />
          <stop offset="1" stopColor="#1c2228" />
        </linearGradient>
      </defs>
      <rect x="0" y="258" width="760" height="62" fill="url(#body-floor)" />
      <path d="M0 258 H760" stroke="rgba(200,208,216,0.28)" strokeWidth="2" />

      {group(
        'front',
        <>
          <path d="M78 188 C92 168, 128 150, 176 146 L246 146 L258 188 V222 H72 C64 214, 66 198, 78 188 Z" fill={front.fill} stroke={front.stroke} strokeWidth={front.width} />
          <path d="M96 176 H246" stroke={front.stroke} strokeWidth="2" />
          <rect x="70" y="200" width="28" height="16" rx="4" fill={front.fill} stroke={front.stroke} />
        </>,
      )}

      {group(
        'finish',
        <>
          <path d="M258 146 L318 96 H468 L528 146 Z" fill={finish.fill} stroke={finish.stroke} strokeWidth={finish.width} />
          <path d="M292 140 L334 108 H456 L492 140 Z" fill="rgba(8,10,12,0.4)" stroke={finish.stroke} />
        </>,
      )}

      {group(
        'side',
        <>
          <path d="M258 146 H528 V222 H246 Z" fill={side.fill} stroke={side.stroke} strokeWidth={side.width} />
          <path d="M338 146 V222 M430 146 V222" stroke={side.stroke} strokeWidth="2" />
          <circle cx="368" cy="184" r="4" fill={side.stroke} />
          <circle cx="460" cy="184" r="4" fill={side.stroke} />
        </>,
      )}

      {group(
        'rear',
        <>
          <path d="M528 146 L590 154 C628 160, 664 176, 684 194 V222 H528 Z" fill={rear.fill} stroke={rear.stroke} strokeWidth={rear.width} />
          <rect x="654" y="200" width="28" height="16" rx="4" fill={rear.fill} stroke={rear.stroke} />
        </>,
      )}

      <circle cx="176" cy="238" r="34" fill="#101418" stroke="rgba(255,255,255,0.35)" strokeWidth="3" />
      <circle cx="176" cy="238" r="12" fill="#1b2128" stroke="rgba(255,255,255,0.35)" />
      <circle cx="548" cy="238" r="34" fill="#101418" stroke="rgba(255,255,255,0.35)" strokeWidth="3" />
      <circle cx="548" cy="238" r="12" fill="#1b2128" stroke="rgba(255,255,255,0.35)" />

      <g transform="translate(150 184)">{pulse('front')}</g>
      <g transform="translate(384 186)">{pulse('side')}</g>
      <g transform="translate(610 184)">{pulse('rear')}</g>
      <g transform="translate(392 122)">{pulse('finish')}</g>
    </svg>
  )
}
