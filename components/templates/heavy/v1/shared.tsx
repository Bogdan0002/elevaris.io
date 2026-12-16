'use client'

import { motion } from 'framer-motion'
import {
  Car,
  Cog,
  Construction,
  Disc,
  Droplets,
  Forklift,
  Fuel,
  Gauge,
  HardHat,
  ShieldCheck,
  Shovel,
  Thermometer,
  Tractor,
  Truck,
  Wheat,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  Car,
  Cog,
  Construction,
  Disc,
  Droplets,
  Forklift,
  Fuel,
  Gauge,
  HardHat,
  ShieldCheck,
  Shovel,
  Thermometer,
  Tractor,
  Truck,
  Wheat,
  Wrench,
  Zap,
}

export function HeavyIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] || Wrench
  return <Icon className={className} />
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
    <p className={`mb-4 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.25em] text-[var(--brand)] ${center ? 'justify-center' : ''}`}>
      <span className="h-[3px] w-8 bg-[var(--brand)]" />
      {children}
      {center && <span className="h-[3px] w-8 bg-[var(--brand)]" />}
    </p>
  )
}

export const hazardStripe = 'bg-[repeating-linear-gradient(-45deg,var(--brand)_0_14px,#0a0a0a_14px_28px)]'

export function scrollToRequest() {
  document.getElementById('request')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
