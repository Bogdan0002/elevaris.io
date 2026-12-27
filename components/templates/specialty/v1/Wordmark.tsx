'use client'

import type { WordmarkSpec } from '@/lib/previews/specialty/types'
import { Icon, metal, radius, useSpecialty } from './shared'

const SHAPES: Record<WordmarkSpec['shape'], string> = {
  shield: 'M32 3L58 12V31C58 46 47 56 32 61C17 56 6 46 6 31V12Z',
  hex: 'M32 2L58 17V47L32 62L6 47V17Z',
  circle: 'M32 3A29 29 0 1 1 31.990 3Z',
  plate: 'M8 8H56L62 14V50L56 56H8L2 50V14Z',
}

/** Built-in logo for shops without one online: an emblem plus the name, in the shop's own colors. */
/** `wrap` shows a long name on two lines where the column is narrow, instead of cutting it. */
export function Wordmark({ spec, large = false, wrap = false }: { spec: WordmarkSpec; large?: boolean; wrap?: boolean }) {
  const { profile } = useSpecialty()
  const slant = spec.slant ? 'italic' : ''
  const long = spec.top.length > 11
  return (
    <span className="flex min-w-0 items-center gap-2.5" data-wordmark>
      <span className={`relative flex shrink-0 items-center justify-center ${large ? 'h-16 w-16' : 'h-11 w-11 sm:h-12 sm:w-12 md:h-14 md:w-14'}`}>
        <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full" aria-hidden>
          <path d={SHAPES[spec.shape]} fill="var(--brand)" />
          <path d={SHAPES[spec.shape]} fill="none" stroke="var(--on-brand)" strokeOpacity="0.55" strokeWidth="2" transform="translate(32 32) scale(0.86) translate(-32 -32)" />
        </svg>
        {spec.icon
          ? <span className="relative text-[var(--on-brand)]"><Icon name={spec.icon} className={large ? 'h-8 w-8' : 'h-5 w-5 md:h-7 md:w-7'} strokeWidth={2.4} /></span>
          : <span className={`${profile.theme.heading} ${slant} relative leading-none text-[var(--on-brand)] ${profile.theme.light && spec.letters.length > 2 ? (large ? 'text-xl' : 'text-sm md:text-base') : large ? 'text-3xl' : 'text-xl md:text-2xl'}`}>{spec.letters}</span>}
      </span>
      <span className="min-w-0">
        <span className={`${profile.theme.heading} ${slant} ${metal} block ${wrap ? '' : 'truncate'} leading-[1.02] ${large ? 'text-4xl' : long ? 'text-[1.2rem] sm:text-2xl md:text-[1.9rem]' : 'text-2xl sm:text-3xl md:text-[2.3rem]'}`}>{spec.top}</span>
        {spec.bottom && (
          <span className={`flex items-center gap-1.5 font-bold uppercase leading-none text-[var(--accent)] ${large ? 'mt-1 text-[11px] tracking-[0.28em]' : 'mt-0.5 text-[8px] tracking-[0.2em] sm:text-[9px] md:text-[11px] md:tracking-[0.26em]'}`}>
            <span className={`${radius} h-[2px] w-3 shrink-0 bg-[var(--mark)] md:w-4`} />
            <span className="truncate">{spec.bottom}</span>
            <span className={`${radius} h-[2px] w-3 shrink-0 bg-[var(--mark)] md:w-4`} />
          </span>
        )}
      </span>
    </span>
  )
}
