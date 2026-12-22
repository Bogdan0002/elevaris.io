'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { EngineSystem } from '@/lib/previews/specialty/types'

type Paint = { fill: string; stroke: string; width: number }

function paint(level: number, focus: boolean, idle: string): Paint {
  return {
    fill: level ? `rgba(var(--brand-rgb), ${0.42 + level * 0.42})` : idle,
    stroke: focus ? '#fff' : level ? 'var(--brand)' : 'rgba(255,255,255,0.42)',
    width: focus ? 2.4 : 1.4,
  }
}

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
  const tone = (system: EngineSystem, idle = 'url(#eng-metal)') => paint(levels[system] || 0, focus === system, idle)
  const glow = (system: EngineSystem, d: string) =>
    (levels[system] || 0) === 1 ? (
      <motion.path
        d={d}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="7"
        initial={{ opacity: 0 }}
        animate={reduce ? { opacity: 0.35 } : { opacity: [0, 0.65, 0] }}
        transition={{ duration: 1.6, repeat: Infinity }}
        pointerEvents="none"
      />
    ) : null

  const group = (system: EngineSystem, children: React.ReactNode) => (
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

  const cooling = tone('cooling', 'url(#eng-radiator)')
  const air = tone('air', 'url(#eng-alloy)')
  const fuel = tone('fuel')
  const starting = tone('starting', 'url(#eng-dark)')
  const oil = tone('lubrication', 'url(#eng-pan)')
  const exhaust = tone('exhaust', 'url(#eng-hot)')

  return (
    <svg viewBox="0 0 760 400" className={className} role="group" aria-label="Engine systems">
      <defs>
        <linearGradient id="eng-metal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8d97a6" />
          <stop offset="0.45" stopColor="#4d5664" />
          <stop offset="1" stopColor="#2a313c" />
        </linearGradient>
        <linearGradient id="eng-alloy" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c5ced8" />
          <stop offset="0.5" stopColor="#7d8794" />
          <stop offset="1" stopColor="#3e4652" />
        </linearGradient>
        <linearGradient id="eng-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5c6572" />
          <stop offset="1" stopColor="#1c222b" />
        </linearGradient>
        <linearGradient id="eng-pan" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a414c" />
          <stop offset="1" stopColor="#14181e" />
        </linearGradient>
        <linearGradient id="eng-hot" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6a5648" />
          <stop offset="1" stopColor="#3a2e28" />
        </linearGradient>
        <linearGradient id="eng-radiator" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2c333d" />
          <stop offset="0.5" stopColor="#596272" />
          <stop offset="1" stopColor="#2a313b" />
        </linearGradient>
        <linearGradient id="eng-hose" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a424c" />
          <stop offset="1" stopColor="#171b21" />
        </linearGradient>
        <filter id="eng-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#000" floodOpacity="0.45" />
        </filter>
      </defs>

      <ellipse cx="390" cy="368" rx="250" ry="12" fill="rgba(0,0,0,0.35)" />

      {/* Block, head and bell housing stay fixed so the systems read as parts bolted onto a real engine. */}
      <g filter="url(#eng-shadow)" pointerEvents="none">
        <path d="M214 132 L548 132 L574 112 L240 112 Z" fill="#6d7786" stroke="rgba(255,255,255,0.25)" />
        <path d="M214 132 H548 V168 H214 Z" fill="url(#eng-metal)" stroke="rgba(255,255,255,0.28)" />
        <path d="M548 132 L574 112 V148 L548 168 Z" fill="#3a424e" />
        <rect x="206" y="168" width="352" height="118" rx="4" fill="url(#eng-metal)" stroke="rgba(255,255,255,0.22)" />
        {[228, 292, 356, 420, 484].map((x) => (
          <path key={x} d={`M${x} 176 V276`} stroke="rgba(0,0,0,0.28)" strokeWidth="3" />
        ))}
        <rect x="248" y="196" width="86" height="52" rx="3" fill="#2a313b" stroke="rgba(255,255,255,0.16)" />
        <rect x="360" y="196" width="86" height="52" rx="3" fill="#2a313b" stroke="rgba(255,255,255,0.16)" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <circle key={i} cx={236 + i * 40} cy="142" r="3.2" fill="#1a1f26" stroke="rgba(255,255,255,0.35)" />
        ))}
        <path d="M548 150 C590 150 612 176 612 214 C612 252 590 278 548 278 Z" fill="url(#eng-dark)" stroke="rgba(255,255,255,0.28)" />
        <circle cx="548" cy="214" r="18" fill="#1a1f26" stroke="rgba(255,255,255,0.25)" />
        <rect x="214" y="286" width="28" height="16" rx="2" fill="#2a313b" />
        <rect x="500" y="286" width="28" height="16" rx="2" fill="#2a313b" />
        <circle cx="206" cy="214" r="28" fill="url(#eng-dark)" stroke="rgba(255,255,255,0.35)" strokeWidth="3" />
        <circle cx="206" cy="214" r="8" fill="#11151a" />
        <motion.g
          style={{ transformOrigin: '206px 214px' }}
          animate={reduce ? undefined : { rotate: 360 }}
          transition={{ duration: running ? 0.8 : 2.4, repeat: Infinity, ease: 'linear' }}
        >
          <path d="M206 190 V238 M182 214 H230" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
        </motion.g>
      </g>

      {group(
        'cooling',
        <>
          <rect x="28" y="78" width="118" height="214" rx="6" fill={cooling.fill} stroke={cooling.stroke} strokeWidth={cooling.width} />
          <rect x="28" y="78" width="118" height="26" rx="6" fill="rgba(0,0,0,0.28)" />
          <rect x="28" y="266" width="118" height="26" rx="6" fill="rgba(0,0,0,0.28)" />
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d={`M${42 + i * 7} 110 V260`} stroke="rgba(255,255,255,0.16)" strokeWidth="2" />
          ))}
          <rect x="74" y="68" width="22" height="12" rx="3" fill="#1a1f26" stroke={cooling.stroke} />
          <path d="M146 118 C178 118 178 148 206 152" fill="none" stroke="#5c6774" strokeWidth="13" strokeLinecap="round" />
          <path d="M146 248 C178 248 182 236 206 232" fill="none" stroke="#5c6774" strokeWidth="13" strokeLinecap="round" />
          <path d="M146 118 C178 118 178 148 206 152" fill="none" stroke={cooling.stroke} strokeWidth="2" />
          <path d="M146 248 C178 248 182 236 206 232" fill="none" stroke={cooling.stroke} strokeWidth="2" />
          <circle cx="87" cy="186" r="48" fill="#12171e" stroke={cooling.stroke} strokeWidth={cooling.width} />
          <motion.g
            style={{ transformOrigin: '87px 186px' }}
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: running ? 0.7 : 2.2, repeat: Infinity, ease: 'linear' }}
          >
            {[0, 51, 102, 153, 204, 255, 306].map((angle) => (
              <path key={angle} d="M80 176 L72 146 Q87 138 102 146 L94 176 Z" fill="#d5dde6" transform={`rotate(${angle} 87 186)`} />
            ))}
            <circle cx="87" cy="186" r="11" fill="#2a313b" stroke="#d5dde6" strokeWidth="2" />
            <circle cx="87" cy="186" r="4" fill="#11151a" />
          </motion.g>
          {glow('cooling', 'M28 78 h118 v214 h-118 Z')}
        </>,
      )}

      {group(
        'air',
        <>
          <rect x="430" y="28" width="118" height="46" rx="16" fill={air.fill} stroke={air.stroke} strokeWidth={air.width} />
          <path d="M448 40 V62 M470 38 V64 M492 38 V64 M514 40 V62" stroke="rgba(0,0,0,0.28)" strokeWidth="2" />
          <path d="M548 52 H568 C586 52 586 78 586 96" fill="none" stroke="#5c6774" strokeWidth="12" strokeLinecap="round" />
          <path d="M560 96 C560 78 586 70 604 82 C624 96 620 126 600 138 C580 150 548 140 548 116 C548 104 552 98 560 96 Z" fill={air.fill} stroke={air.stroke} strokeWidth={air.width} />
          <circle cx="586" cy="112" r="11" fill="#151a20" stroke={air.stroke} />
          <rect x="604" y="100" width="22" height="28" rx="4" fill={air.fill} stroke={air.stroke} strokeWidth={air.width} />
          <path d="M626 104 C648 96 662 112 656 132 C650 150 628 154 626 136 Z" fill={air.fill} stroke={air.stroke} strokeWidth={air.width} />
          <circle cx="640" cy="124" r="8" fill="#151a20" stroke={air.stroke} />
          <path d="M560 128 C530 136 500 150 468 156" fill="none" stroke="#5c6774" strokeWidth="10" strokeLinecap="round" />
          {glow('air', 'M560 96 C560 78 586 70 604 82 C624 96 620 126 600 138 C580 150 548 140 548 116 Z')}
        </>,
      )}

      {group(
        'fuel',
        <>
          <rect x="232" y="96" width="292" height="12" rx="6" fill={fuel.fill} stroke={fuel.stroke} strokeWidth={fuel.width} />
          {[258, 322, 386, 450].map((x) => (
            <g key={x}>
              <rect x={x} y="106" width="10" height="28" rx="2" fill={fuel.fill} stroke={fuel.stroke} strokeWidth="1.2" />
              <rect x={x - 3} y="128" width="16" height="8" rx="1" fill="#1a1f26" />
            </g>
          ))}
          <rect x="196" y="188" width="28" height="62" rx="8" fill={fuel.fill} stroke={fuel.stroke} strokeWidth={fuel.width} />
          <rect x="200" y="180" width="20" height="12" rx="2" fill="#1a1f26" />
          <path d="M224 206 H248" stroke={fuel.stroke} strokeWidth="3" />
          {glow('fuel', 'M232 96 h292 v12 h-292 Z')}
        </>,
      )}

      {group(
        'starting',
        <>
          <rect x="214" y="228" width="46" height="40" rx="8" fill={starting.fill} stroke={starting.stroke} strokeWidth={starting.width} />
          <circle cx="226" cy="248" r="12" fill="#1a1f26" stroke="rgba(255,255,255,0.35)" />
          <path d="M226 214 C206 200 206 176 206 176" fill="none" stroke="#1a1f26" strokeWidth="7" />
          <path d="M226 214 C206 200 206 186 206 176" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
          <rect x="566" y="236" width="70" height="32" rx="16" fill={starting.fill} stroke={starting.stroke} strokeWidth={starting.width} />
          <rect x="584" y="222" width="30" height="18" rx="5" fill={starting.fill} stroke={starting.stroke} strokeWidth="1.2" />
          <circle cx="628" cy="252" r="7" fill="#151a20" stroke="rgba(255,255,255,0.35)" />
          <path d="M566 252 H548" stroke={starting.stroke} strokeWidth="6" strokeLinecap="round" />
          {glow('starting', 'M566 236 h70 v32 h-70 Z')}
        </>,
      )}

      {group(
        'lubrication',
        <>
          <path d="M230 286 H530 L512 338 H250 Z" fill={oil.fill} stroke={oil.stroke} strokeWidth={oil.width} />
          <path d="M262 338 H500" stroke="rgba(255,255,255,0.18)" strokeWidth="3" />
          <circle cx="486" cy="322" r="4" fill="#0d1014" stroke="rgba(255,255,255,0.3)" />
          <rect x="300" y="236" width="26" height="50" rx="8" fill={oil.fill} stroke={oil.stroke} strokeWidth={oil.width} />
          <rect x="304" y="228" width="18" height="12" rx="2" fill="#1a1f26" />
          {glow('lubrication', 'M230 286 H530 L512 338 H250 Z')}
        </>,
      )}

      {group(
        'exhaust',
        <>
          {[312, 364, 416, 468].map((x) => (
            <path key={x} d={`M${x} 156 V182`} stroke="#8a6a52" strokeWidth="7" strokeLinecap="round" />
          ))}
          <path d="M304 182 H516" stroke="#8a6a52" strokeWidth="12" strokeLinecap="round" />
          <path d="M516 182 C536 182 542 156 556 140" fill="none" stroke="#8a6a52" strokeWidth="11" strokeLinecap="round" />
          {(levels.exhaust || 0) > 0 && (
            <path d="M304 182 H516" stroke="var(--brand)" strokeWidth="12" strokeLinecap="round" opacity={0.55 + (levels.exhaust || 0) * 0.35} />
          )}
          <path d="M656 132 C676 132 676 156 668 168" fill="none" stroke={exhaust.fill} strokeWidth="11" strokeLinecap="round" />
          <rect x="648" y="164" width="78" height="46" rx="14" fill={exhaust.fill} stroke={exhaust.stroke} strokeWidth={exhaust.width} />
          <path d="M726 187 H746" stroke={exhaust.fill} strokeWidth="10" strokeLinecap="round" />
          <path d="M662 176 H712" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
          {glow('exhaust', 'M648 164 h78 v46 h-78 Z')}
        </>,
      )}

      {running && (
        <motion.path
          d="M146 124 C178 124 180 150 202 154 M568 60 V96 M700 187 H740"
          fill="none"
          stroke="rgba(255,255,255,0.7)"
          strokeWidth="2"
          strokeDasharray="3 10"
          strokeLinecap="round"
          animate={reduce ? undefined : { strokeDashoffset: [0, -26] }}
          transition={{ duration: 0.6, repeat: Infinity, ease: 'linear' }}
          pointerEvents="none"
        />
      )}
    </svg>
  )
}
