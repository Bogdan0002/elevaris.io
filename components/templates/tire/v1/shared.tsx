'use client'

import { createContext, useContext } from 'react'
import { motion } from 'framer-motion'
import {
  Activity,
  BadgeCheck,
  BadgeDollarSign,
  Circle,
  CircleDot,
  Clock,
  Crosshair,
  Disc,
  Gauge,
  Handshake,
  LifeBuoy,
  MessageSquare,
  Package,
  Recycle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Timer,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { QuoteOptionKey } from '@/lib/previews/tire-presentation'

const ICONS: Record<string, LucideIcon> = {
  Activity,
  BadgeCheck,
  BadgeDollarSign,
  Circle,
  CircleDot,
  Clock,
  Crosshair,
  Disc,
  Gauge,
  Handshake,
  LifeBuoy,
  MessageSquare,
  Package,
  Recycle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Timer,
  Wrench,
}

export function TireIcon({ name, className, strokeWidth }: { name: string; className?: string; strokeWidth?: number }) {
  const Icon = ICONS[name] || Wrench
  return <Icon className={className} strokeWidth={strokeWidth} />
}

export function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function Kicker({ children, center = false }: { children: React.ReactNode; center?: boolean }) {
  return (
    <p className={`mb-4 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.3em] text-[var(--brand)] ${center ? 'justify-center' : ''}`}>
      <span className="h-px w-8 bg-gradient-to-r from-transparent to-[var(--brand)]" />
      {children}
      {center && <span className="h-px w-8 bg-gradient-to-l from-transparent to-[var(--brand)]" />}
    </p>
  )
}

export const heading = 'font-black uppercase italic leading-[0.92] tracking-tight'
// Italic glyphs overhang their box; the padding keeps bg-clip-text from cutting off the last letter.
export const chrome = 'bg-gradient-to-b from-white via-zinc-200 to-zinc-500 bg-clip-text pr-[0.12em] text-transparent [box-decoration-break:clone]'
export const tread = 'bg-[repeating-linear-gradient(115deg,#1c1c20_0_10px,#0b0b0d_10px_20px)]'
export const brandButton =
  'inline-flex items-center justify-center gap-2 bg-[var(--brand)] font-black uppercase tracking-wider text-white shadow-[0_18px_40px_-14px_rgba(var(--brand-rgb),0.8)] transition hover:brightness-110 active:scale-[0.98]'
export const ghostButton =
  'inline-flex items-center justify-center gap-2 border border-white/25 bg-white/[0.03] font-black uppercase tracking-wider text-white backdrop-blur transition hover:border-white/60'

export interface QuoteValues {
  size?: string
  count?: string
}

export interface QuoteRequest {
  option?: QuoteOptionKey
  note?: string
  values?: QuoteValues
  nonce: number
}

export const QuoteContext = createContext<{ request: QuoteRequest; requestQuote: (option?: QuoteOptionKey, note?: string, values?: QuoteValues) => void }>({
  request: { nonce: 0 },
  requestQuote: () => {},
})

export const useQuote = () => useContext(QuoteContext)

export function scrollToQuote() {
  document.getElementById('quote')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
