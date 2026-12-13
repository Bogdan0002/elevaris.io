'use client'

import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import {
  BatteryCharging,
  Car,
  CircleDot,
  ClipboardCheck,
  Cog,
  Crosshair,
  Disc,
  Droplets,
  Gauge,
  Snowflake,
  Thermometer,
  Truck,
  Wind,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  BatteryCharging,
  Car,
  CircleDot,
  ClipboardCheck,
  Cog,
  Crosshair,
  Disc,
  Droplets,
  Gauge,
  Snowflake,
  Thermometer,
  Truck,
  Wind,
  Wrench,
}

export function ServiceIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] || Wrench
  return <Icon className={className} />
}

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function Eyebrow({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <p className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] ${dark ? 'text-white/70' : 'text-zinc-500'}`}>
      <span className="h-[2px] w-6 rounded-full bg-[var(--brand)]" />
      {children}
    </p>
  )
}

export function scrollToBooking() {
  document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
