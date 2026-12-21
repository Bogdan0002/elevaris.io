'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { ExhaustPart } from '@/lib/previews/specialty/types'

const PARTS: Record<ExhaustPart, string[]> = {
  manifold: ['M176 176 C196 160 220 160 234 176 C220 190 196 190 176 176 Z'],
  pipe: ['M234 176 H318', 'M392 176 H468'],
  converter: ['M318 162 h42 a14 14 0 0 1 14 14 a14 14 0 0 1 -14 14 h-42 a14 14 0 0 1 -14 -14 a14 14 0 0 1 14 -14 Z'],
  muffler: ['M468 156 h86 a16 16 0 0 1 16 16 v8 a16 16 0 0 1 -16 16 h-86 a16 16 0 0 1 -16 -16 v-8 a16 16 0 0 1 16 -16 Z'],
  hanger: ['M430 160 v-20 h14', 'M530 156 v-18 h14'],
  tip: ['M570 168 h34 a7 7 0 0 1 0 14 h-34 a7 7 0 0 1 0 -14 Z'],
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

  return (
    <svg viewBox="0 0 700 290" className={className} role="group" aria-label="Pickup exhaust system">
      <defs>
        <linearGradient id="ex-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7b8492" />
          <stop offset="1" stopColor="#2e353f" />
        </linearGradient>
        <linearGradient id="ex-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4ebf2" />
          <stop offset="0.5" stopColor="#9aa3af" />
          <stop offset="1" stopColor="#555e6a" />
        </linearGradient>
      </defs>

      <path d="M86 132 H168 L206 78 H318 L352 112 H628 Q656 112 656 138 V164 H86 Z" fill="url(#ex-body)" stroke="rgba(255,255,255,0.3)" />
      <path d="M214 86 H300 V112 H190 Z" fill="rgba(8,12,18,0.5)" />
      <path d="M314 86 H346 L372 112 H314 Z" fill="rgba(8,12,18,0.5)" />
      <path d="M368 118 H620 V150 H368 Z" fill="rgba(8,12,18,0.22)" />
      <rect x="96" y="140" width="48" height="18" rx="3" fill="#171c22" />
      <circle cx="188" cy="196" r="30" fill="#10141a" stroke="rgba(255,255,255,0.4)" strokeWidth="7" />
      <circle cx="188" cy="196" r="11" fill="#4a5360" />
      <circle cx="612" cy="196" r="30" fill="#10141a" stroke="rgba(255,255,255,0.4)" strokeWidth="7" />
      <circle cx="612" cy="196" r="11" fill="#4a5360" />

      {(Object.keys(PARTS) as ExhaustPart[]).map((part) => {
        const level = levels[part] || 0
        const isFocus = focus === part
        const stroke = isFocus ? '#fff' : level ? 'var(--brand)' : 'rgba(226,232,240,0.75)'
        const fill = level ? `rgba(var(--brand-rgb), ${0.4 + level * 0.45})` : 'url(#ex-steel)'
        const line = part === 'pipe' || part === 'hanger'
        return (
          <g key={part} role="button" tabIndex={0} aria-label={labels[part]} onClick={() => onSelect(part)} onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && onSelect(part)} className="cursor-pointer outline-none">
            <title>{labels[part]}</title>
            {PARTS[part].map((d) => (
              <path key={d} d={d} fill={line ? 'none' : fill} stroke={stroke} strokeWidth={line ? 8 : isFocus ? 2.4 : 1.5} strokeLinecap="round" style={{ transition: 'fill 300ms, stroke 300ms' }} />
            ))}
            {level === 1 &&
              PARTS[part].map((d) => (
                <motion.path key={`glow-${d}`} d={d} fill="none" stroke="var(--brand)" strokeWidth="10" initial={{ opacity: 0 }} animate={reduce ? { opacity: 0.3 } : { opacity: [0, 0.7, 0] }} transition={{ duration: 1.6, repeat: Infinity }} pointerEvents="none" />
              ))}
          </g>
        )
      })}

      {!reduce && (
        <motion.path
          d="M176 176 H604"
          fill="none"
          stroke={running ? 'rgba(255,186,96,0.95)' : 'rgba(255,255,255,0.5)'}
          strokeWidth="3"
          strokeDasharray="2 16"
          strokeLinecap="round"
          animate={{ strokeDashoffset: [0, -36] }}
          transition={{ duration: running ? 0.7 : 1.6, repeat: Infinity, ease: 'linear' }}
          pointerEvents="none"
        />
      )}
      {running && !reduce && (
        <motion.ellipse cx="618" cy="175" rx="14" ry="7" fill="rgba(255,255,255,0.3)" style={{ transformOrigin: '618px 175px' }} animate={{ opacity: [0.12, 0.5, 0.12], scale: [0.7, 1.3, 0.7] }} transition={{ duration: 1.4, repeat: Infinity }} pointerEvents="none" />
      )}
    </svg>
  )
}
