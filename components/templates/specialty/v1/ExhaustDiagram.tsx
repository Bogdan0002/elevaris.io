'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { ExhaustPart } from '@/lib/previews/specialty/types'

const FLOW = 'M188 154 C188 190 206 214 238 226 H316 H408 H500 H640 H756 C780 226 796 226 824 226'

const PARTS: Record<ExhaustPart, string[]> = {
  manifold: [
    'M124 132 C124 152 138 166 156 172',
    'M142 126 C142 150 150 166 164 174',
    'M160 126 C160 150 166 166 176 176',
    'M178 132 C178 152 182 166 190 178',
    'M152 174 H206',
    'M188 154 C188 184 198 208 226 226',
  ],
  pipe: ['M226 226 H304', 'M424 226 H492'],
  converter: ['M304 208 h102 a18 18 0 0 1 18 18 a18 18 0 0 1 -18 18 h-102 a18 18 0 0 1 -18 -18 a18 18 0 0 1 18 -18 Z'],
  muffler: ['M492 202 h78 a22 22 0 0 1 22 22 a22 22 0 0 1 -22 22 h-78 a22 22 0 0 1 -22 -22 a22 22 0 0 1 22 -22 Z'],
  hanger: ['M444 208 v-22 h16', 'M530 204 v-22 h16'],
  tip: ['M756 214 h50 a12 12 0 0 1 0 24 h-50 a12 12 0 0 1 0 -24 Z'],
}

function Wheel({ cx, cy, running, reduce }: { cx: number; cy: number; running: boolean; reduce: boolean | null }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r="40" fill="#101318" stroke="#a8b2be" strokeWidth="7.5" />
      <circle cx={cx} cy={cy} r="25" fill="#1b212a" stroke="#d5dde6" strokeWidth="2" />
      <g>
        {!reduce && (
          <animateTransform attributeName="transform" type="rotate" from={`0 ${cx} ${cy}`} to={`360 ${cx} ${cy}`} dur={running ? '2.6s' : '6.5s'} repeatCount="indefinite" />
        )}
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <path key={angle} d={`M${cx} ${cy - 16} v10`} stroke="#c5ced8" strokeWidth="3" strokeLinecap="round" transform={`rotate(${angle} ${cx} ${cy})`} />
        ))}
        <circle cx={cx} cy={cy} r="7" fill="#0c0e12" stroke="#e7edf3" strokeWidth="2" />
      </g>
    </g>
  )
}

function Part({
  part,
  level,
  focus,
  label,
  reduce,
  onSelect,
}: {
  part: ExhaustPart
  level: number
  focus: boolean
  label: string
  reduce: boolean | null
  onSelect: (part: ExhaustPart) => void
}) {
  const stroke = focus ? '#fff' : level ? 'var(--brand)' : 'rgba(226,232,240,0.72)'
  const fill = level ? `rgba(var(--brand-rgb), ${0.48 + level * 0.4})` : 'url(#ex-steel)'
  const line = part === 'pipe' || part === 'hanger' || part === 'manifold'
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={() => onSelect(part)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(part)
        }
      }}
      className="cursor-pointer outline-none"
    >
      <title>{label}</title>
      {PARTS[part].map((d) => (
        <path key={`hit-${d}`} d={d} fill="none" stroke="transparent" strokeWidth="22" strokeLinecap="round" />
      ))}
      {PARTS[part].map((d) => (
        <path
          key={d}
          d={d}
          fill={line && !d.includes('Z') ? 'none' : fill}
          stroke={stroke}
          strokeWidth={part === 'hanger' ? 4.5 : line ? 7 : focus ? 2.6 : 1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transition: 'fill 280ms, stroke 280ms' }}
        />
      ))}
      {part === 'converter' && (
        <>
          <path d="M322 218 H388 M322 234 H388" stroke="rgba(0,0,0,0.28)" strokeWidth="2" pointerEvents="none" />
          <path d="M314 226 H396" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" pointerEvents="none" />
        </>
      )}
      {part === 'muffler' && (
        <>
          <ellipse cx="531" cy="224" rx="26" ry="12" fill="none" stroke="rgba(255,255,255,0.32)" pointerEvents="none" />
          <path d="M508 212 H556 M508 236 H556" stroke="rgba(255,255,255,0.22)" strokeWidth="2" pointerEvents="none" />
        </>
      )}
      {part === 'tip' && <ellipse cx="800" cy="226" rx="5" ry="8" fill="#151a21" stroke="rgba(255,255,255,0.5)" pointerEvents="none" />}
      {part === 'hanger' && (
        <>
          <circle cx="452" cy="194" r="5.5" fill="#3d342c" stroke="#d2c2aa" pointerEvents="none" />
          <circle cx="538" cy="190" r="5.5" fill="#3d342c" stroke="#d2c2aa" pointerEvents="none" />
        </>
      )}
      {level === 1 &&
        PARTS[part].map((d) => (
          <motion.path
            key={`glow-${d}`}
            d={d}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="13"
            strokeLinecap="round"
            initial={{ opacity: 0 }}
            animate={reduce ? { opacity: 0.28 } : { opacity: [0.06, 0.78, 0.06] }}
            transition={{ duration: 1.4, repeat: Infinity }}
            pointerEvents="none"
          />
        ))}
    </g>
  )
}

export function ExhaustDiagram({
  levels,
  focus,
  labels,
  onSelect,
  className = '',
}: {
  levels: Partial<Record<ExhaustPart, number>>
  focus?: ExhaustPart | null
  labels: Record<ExhaustPart, string>
  onSelect: (part: ExhaustPart) => void
  className?: string
}) {
  const reduce = useReducedMotion()
  const running = Object.values(levels).some((level) => (level || 0) > 0)
  const pace = running ? '1.5s' : '2.8s'
  const heat = running ? '#ff8a4a' : '#f0c27a'
  const partProps = (part: ExhaustPart) => ({
    part,
    level: levels[part] || 0,
    focus: focus === part,
    label: labels[part],
    reduce,
    onSelect,
  })

  return (
    <svg viewBox="0 0 920 310" className={className} role="group" aria-label="Pickup exhaust system">
      <defs>
        <linearGradient id="ex-paint" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#526070" />
          <stop offset="0.38" stopColor="#2c3541" />
          <stop offset="1" stopColor="#161b22" />
        </linearGradient>
        <linearGradient id="ex-bed" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#262e38" />
          <stop offset="1" stopColor="#12161c" />
        </linearGradient>
        <linearGradient id="ex-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7f9fb" />
          <stop offset="0.42" stopColor="#c5ced8" />
          <stop offset="1" stopColor="#7a8490" />
        </linearGradient>
        <linearGradient id="ex-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e4eef7" stopOpacity="0.78" />
          <stop offset="0.42" stopColor="#8aa0b4" stopOpacity="0.5" />
          <stop offset="1" stopColor="#1a2734" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id="ex-bay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a212b" />
          <stop offset="1" stopColor="#0c1015" />
        </linearGradient>
        <filter id="ex-glow" x="-40%" y="-80%" width="180%" height="260%">
          <feGaussianBlur stdDeviation="3.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <ellipse cx="460" cy="286" rx="370" ry="11" fill="rgba(0,0,0,0.42)" />

      <path
        d="M40 160 H74 V136 L104 104 H262 L306 50 H470 L512 100 H828 Q854 100 854 124 V178 Q854 196 838 196 H748 A48 48 0 0 0 652 196 H210 A48 48 0 0 0 114 196 H54 Q40 196 40 180 Z"
        fill="url(#ex-paint)"
        stroke="rgba(255,255,255,0.34)"
        strokeWidth="1.6"
      />
      <path d="M112 112 H208 V164 H102 Z" fill="url(#ex-bay)" stroke="rgba(255,255,255,0.16)" />
      <path d="M316 60 H462 L496 100 H294 Z" fill="url(#ex-glass)" />
      <path d="M328 66 H380 L362 96 H312 Z" fill="rgba(255,255,255,0.18)" />
      <path d="M384 60 V100" stroke="rgba(255,255,255,0.2)" />
      <path d="M520 110 H816 V178 H520 Z" fill="url(#ex-bed)" />
      <path d="M520 110 V178 M816 110 V178 M520 142 H816" stroke="rgba(255,255,255,0.12)" />
      <path d="M272 104 V196 M496 104 V196" stroke="rgba(255,255,255,0.14)" />
      <rect x="232" y="120" width="22" height="7" rx="2" fill="#d5dde6" />
      <path d="M262 96 h16 v10 h-16 Z" fill="#c5ced8" />
      <path d="M82 144 h30 v16 h-30 Z" fill="#0e1217" stroke="rgba(255,255,255,0.22)" />
      <path d="M46 156 H84" stroke="#e7edf3" strokeWidth="5" strokeLinecap="round" />
      <circle cx="66" cy="132" r="6" fill="#f0c36a" />
      <circle cx="66" cy="132" r="12" fill="#f0c36a" opacity="0.16" />
      <path d="M40 186 H104" stroke="rgba(255,255,255,0.2)" strokeWidth="6" strokeLinecap="round" />
      <path d="M828 170 H854" stroke="#c5ced8" strokeWidth="5" strokeLinecap="round" />

      <Wheel cx={162} cy={204} running={running} reduce={reduce} />

      <path d={FLOW} fill="none" stroke="#090b0e" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M600 226 H756" fill="none" stroke="#8d97a3" strokeWidth="7" strokeLinecap="round" />

      {(Object.keys(PARTS) as ExhaustPart[]).filter((part) => part !== 'tip').map((part) => (
        <Part key={part} {...partProps(part)} />
      ))}

      {!reduce && (
        <g filter="url(#ex-glow)" pointerEvents="none">
          <path d={FLOW} fill="none" stroke={heat} strokeWidth="3.5" strokeLinecap="round" strokeDasharray="22 74" opacity={running ? 0.95 : 0.5}>
            <animate attributeName="stroke-dashoffset" from="96" to="0" dur={pace} repeatCount="indefinite" />
          </path>
          {[0, 0.38, 0.76, 1.14].map((delay) => (
            <circle key={delay} r={running ? 4.2 : 3} fill={heat}>
              <animateMotion dur={pace} begin={`${delay}s`} repeatCount="indefinite" path={FLOW} />
            </circle>
          ))}
        </g>
      )}

      <Wheel cx={700} cy={204} running={running} reduce={reduce} />
      <Part {...partProps('tip')} />

      {!reduce && (
        <g pointerEvents="none">
          {[0, 0.4, 0.82, 1.22].map((delay) => (
            <motion.ellipse
              key={delay}
              cx="818"
              cy="224"
              rx="8"
              ry="5.5"
              fill="rgba(226,232,240,0.45)"
              initial={{ opacity: 0, scale: 0.35 }}
              animate={{ opacity: [0, running ? 0.62 : 0.3, 0], x: [0, 18, 42], y: [0, -8, -18], scale: [0.35, 1.1, 1.6] }}
              transition={{ duration: running ? 1.55 : 2.4, repeat: Infinity, delay, ease: 'easeOut' }}
            />
          ))}
        </g>
      )}
    </svg>
  )
}
