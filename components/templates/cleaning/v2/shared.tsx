'use client'

import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import {
  AppWindow,
  Armchair,
  Brush,
  Building2,
  CalendarCheck,
  Camera,
  Car,
  CarFront,
  ClipboardCheck,
  Clock,
  CloudRain,
  Database,
  Droplet,
  Droplets,
  Eraser,
  Fan,
  Flame,
  FlameKindling,
  Grid3x3,
  HardHat,
  Home,
  KeyRound,
  Landmark,
  Layers,
  ListChecks,
  MapPin,
  Recycle,
  Sailboat,
  ShieldCheck,
  Shirt,
  Sofa,
  Sparkles,
  Truck,
  WashingMachine,
  Waves,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  AppWindow,
  Armchair,
  Brush,
  Building2,
  CalendarCheck,
  Camera,
  Car,
  CarFront,
  ClipboardCheck,
  Clock,
  CloudRain,
  Database,
  Droplet,
  Droplets,
  Eraser,
  Fan,
  Flame,
  FlameKindling,
  Grid3x3,
  HardHat,
  Home,
  KeyRound,
  Landmark,
  Layers,
  ListChecks,
  MapPin,
  Recycle,
  Sailboat,
  ShieldCheck,
  Shirt,
  Sofa,
  Sparkles,
  Truck,
  WashingMachine,
  Waves,
  Wind,
  Zap,
}

export function CleanIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] || Sparkles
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
    <p
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] ${
        dark ? 'bg-white/10 text-white/80' : 'bg-[rgba(var(--brand-rgb),0.08)] text-[var(--brand)]'
      }`}
    >
      <Sparkles className="h-3.5 w-3.5" />
      {children}
    </p>
  )
}

export function scrollToQuote() {
  document.getElementById('quote')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
