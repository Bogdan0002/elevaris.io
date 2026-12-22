'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { AudioChoice, LightChoice, LookChoice } from '@/lib/previews/specialty/types'

const LOOK: Record<LookChoice, { drop: number; kit: boolean; aero: boolean; label: string }> = {
  stock: { drop: 0, kit: false, aero: false, label: 'Factory body' },
  kit: { drop: 8, kit: true, aero: false, label: 'Body kit' },
  aero: { drop: 12, kit: true, aero: true, label: 'Full aero package' },
}

const AUDIO: Record<AudioChoice, { bars: number; label: string }> = {
  stock: { bars: 0, label: 'Stock stereo' },
  speakers: { bars: 4, label: 'Speakers and subs' },
  system: { bars: 8, label: 'Full audio system' },
}

export function CustomizeDiagram({
  look,
  audio,
  lights,
  className = '',
}: {
  look: LookChoice
  audio: AudioChoice
  lights: LightChoice
  className?: string
}) {
  const reduce = useReducedMotion()
  const pose = LOOK[look]
  const sound = AUDIO[audio]
  const glow = lights === 'accent'
  const bars = Array.from({ length: sound.bars }, (_, index) => index)

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(var(--brand-rgb),0.24),transparent_58%)]" />
      <div className="pointer-events-none absolute inset-x-10 bottom-6 h-24 rounded-[100%] bg-black/55 blur-2xl" />
      <svg viewBox="0 0 980 420" className="relative h-full w-full" role="img" aria-label={`Vehicle preview: ${pose.label}, ${sound.label}${glow ? ', accent lighting' : ''}`}>
        <defs>
          <linearGradient id="custom-body" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#243044" />
            <stop offset="50%" stopColor="#121722" />
            <stop offset="100%" stopColor="#0a0d14" />
          </linearGradient>
          <linearGradient id="custom-glass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(34,240,255,0.45)" />
            <stop offset="100%" stopColor="rgba(20,40,70,0.35)" />
          </linearGradient>
          <linearGradient id="custom-kit" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3a4558" />
            <stop offset="100%" stopColor="#151a24" />
          </linearGradient>
          <filter id="custom-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <ellipse cx="490" cy="332" rx="340" ry="18" fill="rgba(0,0,0,0.45)" />

        <motion.g animate={{ y: pose.drop }} transition={{ type: 'spring', stiffness: 120, damping: 16 }}>
          {glow && (
            <g filter="url(#custom-glow)">
              <ellipse cx="490" cy="292" rx="300" ry="10" fill="rgba(34,240,255,0.35)" />
              <ellipse cx="188" cy="248" rx="46" ry="10" fill="rgba(255,61,138,0.55)" />
              <ellipse cx="792" cy="248" rx="46" ry="10" fill="rgba(255,61,138,0.55)" />
            </g>
          )}

          <path
            d="M168 250 C210 168 292 128 392 118 L612 114 C712 118 792 162 828 236 C838 256 820 274 792 276 L196 278 C172 276 156 264 168 250 Z"
            fill="url(#custom-body)"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="3"
          />
          <path d="M338 128 L470 86 H604 L690 128 Z" fill="url(#custom-glass)" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
          <path d="M478 90 V128 M604 118 L648 128" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />

          {pose.kit && (
            <g>
              <path d="M176 258 H268 L286 286 H168 Z" fill="url(#custom-kit)" stroke="rgba(34,240,255,0.45)" strokeWidth="2" />
              <path d="M712 256 H820 L836 286 H698 Z" fill="url(#custom-kit)" stroke="rgba(34,240,255,0.45)" strokeWidth="2" />
              <path d="M286 278 H698 L690 292 H294 Z" fill="#10151f" stroke="rgba(255,61,138,0.45)" strokeWidth="2" />
            </g>
          )}

          {pose.aero && (
            <g>
              <path d="M156 250 H214 L198 268 H148 Z" fill="#0f141d" stroke="rgba(34,240,255,0.7)" strokeWidth="2" />
              <path d="M742 118 H812 L798 136 H736 Z" fill="#10151f" stroke="rgba(255,61,138,0.7)" strokeWidth="2" />
              <path d="M760 136 V168 M804 136 V168" stroke="rgba(255,255,255,0.35)" strokeWidth="3" />
            </g>
          )}

          <g>
            <circle cx="286" cy="286" r="42" fill="#0b0d12" stroke="#8b95a3" strokeWidth="6" />
            <circle cx="286" cy="286" r="24" fill="#171c26" stroke="#e5e7eb" strokeWidth="2" />
            <circle cx="712" cy="286" r="42" fill="#0b0d12" stroke="#8b95a3" strokeWidth="6" />
            <circle cx="712" cy="286" r="24" fill="#171c26" stroke="#e5e7eb" strokeWidth="2" />
          </g>

          <rect x="196" y="232" width="42" height="12" rx="4" fill={glow ? '#22F0FF' : '#dbe4ee'} filter={glow ? 'url(#custom-glow)' : undefined} />
          <rect x="760" y="232" width="42" height="12" rx="4" fill={glow ? '#FF3D8A' : '#dbe4ee'} filter={glow ? 'url(#custom-glow)' : undefined} />
        </motion.g>

        {bars.length > 0 && (
          <g transform="translate(430 168)">
            {bars.map((index) => {
              const height = 18 + ((index * 7) % 28)
              return (
                <motion.rect
                  key={index}
                  x={index * 14}
                  width="8"
                  rx="3"
                  fill={index % 2 ? '#FF3D8A' : '#22F0FF'}
                  animate={reduce ? { height, y: 70 - height } : { height: [height * 0.45, height, height * 0.6], y: [70 - height * 0.45, 70 - height, 70 - height * 0.6] }}
                  transition={reduce ? { duration: 0 } : { duration: 0.7 + index * 0.05, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
                />
              )
            })}
          </g>
        )}
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-3 text-[10px] font-black uppercase tracking-[0.22em] text-white/55">
        <span>{pose.label}</span>
        <span className="text-white/25">·</span>
        <span>{sound.label}</span>
        {glow && (
          <>
            <span className="text-white/25">·</span>
            <span>Accent lighting</span>
          </>
        )}
      </div>
    </div>
  )
}
