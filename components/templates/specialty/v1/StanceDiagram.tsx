'use client'

import { motion, useReducedMotion } from 'framer-motion'

export type StanceMode = 'stock' | 'leveled' | 'lifted' | 'lowered'
export type WheelSize = 'stock' | 'plus' | 'oversized'

const STANCE: Record<StanceMode, { bodyY: number; wheelY: number; tireScale: number; label: string }> = {
  stock: { bodyY: 0, wheelY: 0, tireScale: 1, label: 'Factory height' },
  leveled: { bodyY: -10, wheelY: -6, tireScale: 1.04, label: 'Level stance' },
  lifted: { bodyY: -28, wheelY: -14, tireScale: 1.18, label: 'Lifted ride height' },
  lowered: { bodyY: 14, wheelY: 8, tireScale: 0.96, label: 'Lowered stance' },
}

const WHEEL: Record<WheelSize, { rim: number; tire: number; spokes: number; label: string }> = {
  stock: { rim: 22, tire: 36, spokes: 5, label: 'Stock diameter' },
  plus: { rim: 28, tire: 40, spokes: 6, label: 'Plus-size wheels' },
  oversized: { rim: 34, tire: 48, spokes: 8, label: 'Oversized package' },
}

function AlloyWheel({
  cx,
  cy,
  rim,
  tire,
  spokes,
  running,
  reduce,
}: {
  cx: number
  cy: number
  rim: number
  tire: number
  spokes: number
  running: boolean
  reduce: boolean | null
}) {
  const angles = Array.from({ length: spokes }, (_, index) => (360 / spokes) * index)
  return (
    <g>
      <ellipse cx={cx} cy={cy + tire * 0.72} rx={tire * 0.78} ry={tire * 0.14} fill="rgba(61,240,255,0.18)" />
      <circle cx={cx} cy={cy} r={tire} fill="#0b0d10" stroke="#3DF0FF" strokeWidth="5" />
      <circle cx={cx} cy={cy} r={tire - 5} fill="#12161c" stroke="#8B7CFF" strokeWidth="2" />
      <g>
        {!reduce && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from={`0 ${cx} ${cy}`}
            to={`360 ${cx} ${cy}`}
            dur={running ? '3.2s' : '8s'}
            repeatCount="indefinite"
          />
        )}
        {angles.map((angle) => (
          <path
            key={angle}
            d={`M${cx} ${cy - rim * 0.15} L${cx} ${cy - rim + 4}`}
            stroke="url(#stance-chrome)"
            strokeWidth="4"
            strokeLinecap="round"
            transform={`rotate(${angle} ${cx} ${cy})`}
          />
        ))}
        <circle cx={cx} cy={cy} r={rim * 0.42} fill="#1a1f27" stroke="#e5e7eb" strokeWidth="2.5" />
        <circle cx={cx} cy={cy} r={rim * 0.16} fill="#0a0c10" stroke="#f8fafc" strokeWidth="2" />
      </g>
      <circle cx={cx} cy={cy} r={rim} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
    </g>
  )
}

export function StanceDiagram({
  stance,
  wheel,
  className = '',
}: {
  stance: StanceMode
  wheel: WheelSize
  className?: string
}) {
  const reduce = useReducedMotion()
  const pose = STANCE[stance]
  const size = WHEEL[wheel]
  const front = { x: 268, y: 248 }
  const rear = { x: 712, y: 248 }
  const tire = size.tire * pose.tireScale
  const rim = size.rim * pose.tireScale

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(var(--brand-rgb),0.22),transparent_58%)]" />
      <div className="pointer-events-none absolute inset-x-8 bottom-8 h-24 rounded-[100%] bg-black/50 blur-2xl" />
      <svg viewBox="0 0 980 420" className="relative h-full w-full" role="img" aria-label={`Pickup truck preview: ${pose.label}, ${size.label}`}>
        <defs>
          <linearGradient id="stance-body" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2a3038" />
            <stop offset="45%" stopColor="#151920" />
            <stop offset="100%" stopColor="#0c0f14" />
          </linearGradient>
          <linearGradient id="stance-chrome" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e8fdff" />
            <stop offset="50%" stopColor="#3DF0FF" />
            <stop offset="100%" stopColor="#8B7CFF" />
          </linearGradient>
          <linearGradient id="stance-glass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(61,240,255,0.5)" />
            <stop offset="100%" stopColor="rgba(40,24,90,0.4)" />
          </linearGradient>
          <filter id="stance-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <motion.g
          animate={{ y: pose.bodyY }}
          transition={{ type: 'spring', stiffness: 120, damping: 16 }}
        >
          {/* bed */}
          <path
            d="M430 168 H780 C812 168 830 184 834 208 V248 H430 Z"
            fill="url(#stance-body)"
            stroke="#9aa3ad"
            strokeWidth="2.5"
          />
          <path d="M448 182 H762 V214 H448 Z" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" />
          {/* cab */}
          <path
            d="M214 208 C214 176 236 148 278 140 H430 V248 H214 Z"
            fill="url(#stance-body)"
            stroke="#9aa3ad"
            strokeWidth="2.5"
          />
          <path d="M286 148 H416 L424 208 H278 Z" fill="url(#stance-glass)" stroke="rgba(226,232,240,0.35)" />
          <path d="M236 188 H268 V228 H236 Z" fill="url(#stance-glass)" stroke="rgba(226,232,240,0.25)" />
          {/* bumper / grille */}
          <path d="M168 214 H214 V248 H176 C168 248 164 240 164 232 V222 C164 216 168 214 176 214 Z" fill="#10141a" stroke="#c5ced8" strokeWidth="2" />
          <path d="M182 222 H206 M182 230 H206 M182 238 H206" stroke="#d1d5db" strokeWidth="2" strokeLinecap="round" />
          {/* headlights */}
          <motion.ellipse
            cx="196"
            cy="208"
            rx="10"
            ry="7"
            fill="var(--brand)"
            filter={reduce ? undefined : 'url(#stance-glow)'}
            animate={reduce ? undefined : { opacity: [0.55, 1, 0.55] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* side steps */}
          <rect x="280" y="248" width="460" height="8" rx="3" fill="#0a0c10" stroke="#6b7280" strokeWidth="1.5" />
          {/* roof light bar hint */}
          <rect x="310" y="132" width="90" height="8" rx="3" fill="#11151b" stroke="rgba(var(--brand-rgb),0.85)" strokeWidth="1.5" />
          {/* brand accent stripe */}
          <path d="M278 228 H780" stroke="rgba(var(--brand-rgb),0.55)" strokeWidth="3" strokeLinecap="round" />
        </motion.g>

        <motion.g animate={{ y: pose.wheelY }} transition={{ type: 'spring', stiffness: 140, damping: 18 }}>
          <AlloyWheel cx={front.x} cy={front.y} rim={rim} tire={tire} spokes={size.spokes} running={!reduce} reduce={reduce} />
          <AlloyWheel cx={rear.x} cy={rear.y} rim={rim} tire={tire} spokes={size.spokes} running={!reduce} reduce={reduce} />
        </motion.g>

        {/* ground line reacts slightly with stance */}
        <motion.line
          x1="120"
          x2="860"
          y1="318"
          y2="318"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="2"
          strokeDasharray="8 10"
          animate={{ y: pose.wheelY * 0.35 }}
          transition={{ type: 'spring', stiffness: 140, damping: 18 }}
        />
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-3 px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">
        <span className="rounded-full border border-white/10 bg-black/40 px-3 py-1 backdrop-blur">{pose.label}</span>
        <span className="rounded-full border border-white/10 bg-black/40 px-3 py-1 backdrop-blur">{size.label}</span>
      </div>
    </div>
  )
}
