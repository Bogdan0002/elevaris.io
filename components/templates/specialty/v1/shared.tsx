'use client'

import { createContext, useContext } from 'react'
import { motion } from 'framer-motion'
import {
  Activity,
  AlertOctagon,
  AppWindow,
  Bath,
  BedDouble,
  Boxes,
  CalendarDays,
  CookingPot,
  Home,
  KeyRound,
  PawPrint,
  Refrigerator,
  Repeat,
  Shirt,
  Sofa,
  BadgeCheck,
  BadgeDollarSign,
  BatteryWarning,
  Brush,
  Bus,
  Building2,
  CalendarCheck,
  Car,
  Caravan,
  Circle,
  CircleDot,
  ClipboardList,
  ClipboardCheck,
  Crosshair,
  Cog,
  Construction,
  Container,
  Disc,
  Droplet,
  Droplets,
  Factory,
  FileText,
  Fuel,
  Hammer,
  Handshake,
  Gauge,
  Headphones,
  HardHat,
  HelpCircle,
  Key,
  LifeBuoy,
  Lightbulb,
  MapPin,
  MapPinned,
  MoveVertical,
  Package,
  PaintBucket,
  PanelsTopLeft,
  PhoneCall,
  Recycle,
  Radio,
  RectangleHorizontal,
  RefreshCw,
  Route,
  Ruler,
  ScanLine,
  Search,
  Settings,
  ShoppingCart,
  ShieldCheck,
  Siren,
  Speaker,
  Snowflake,
  Sparkle,
  Sparkles,
  Sun,
  Tag,
  Thermometer,
  ThumbsUp,
  Timer,
  Tractor,
  Triangle,
  Truck,
  Users,
  Volume2,
  Wind,
  Wrench,
  Zap,
  Fan,
  Flame,
  Footprints,
  Leaf,
  CloudRain,
  Layers,
  SprayCan,
  Store,
  Fence,
  TreePine,
  Waves,
  type LucideIcon,
} from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import type { SpecialtyPresentation } from '@/lib/previews/specialty/presentation'
import type { SpecialtyProfile } from '@/lib/previews/specialty/types'

const ICONS: Record<string, LucideIcon> = {
  Activity,
  AlertOctagon,
  AppWindow,
  Bath,
  BedDouble,
  Boxes,
  CalendarDays,
  CookingPot,
  Home,
  KeyRound,
  PawPrint,
  Refrigerator,
  Repeat,
  Shirt,
  Sofa,
  BadgeCheck,
  BadgeDollarSign,
  BatteryWarning,
  Brush,
  Bus,
  Building2,
  CalendarCheck,
  Car,
  Caravan,
  Circle,
  CircleDot,
  ClipboardList,
  ClipboardCheck,
  Crosshair,
  Cog,
  Construction,
  Container,
  Disc,
  Droplet,
  Droplets,
  Factory,
  FileText,
  Fuel,
  Hammer,
  Handshake,
  Gauge,
  Headphones,
  HardHat,
  HelpCircle,
  Key,
  LifeBuoy,
  Lightbulb,
  MapPin,
  MapPinned,
  MoveVertical,
  Package,
  PaintBucket,
  PanelsTopLeft,
  PhoneCall,
  Recycle,
  Radio,
  RectangleHorizontal,
  RefreshCw,
  Route,
  Ruler,
  ScanLine,
  Search,
  Settings,
  ShoppingCart,
  ShieldCheck,
  Siren,
  Speaker,
  Snowflake,
  Sparkle,
  Sparkles,
  Sun,
  Tag,
  Thermometer,
  ThumbsUp,
  Timer,
  Tractor,
  Triangle,
  Truck,
  Users,
  Volume2,
  Wind,
  Wrench,
  Zap,
  Fan,
  Flame,
  Footprints,
  Leaf,
  CloudRain,
  Layers,
  SprayCan,
  Store,
  Fence,
  TreePine,
  Waves,
}

export function Icon({ name, className, strokeWidth }: { name: string; className?: string; strokeWidth?: number }) {
  const Component = ICONS[name] || Wrench
  return <Component className={className} strokeWidth={strokeWidth} />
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
  // The pages for cleaners have no small label over every title.
  if (useSpecialty().profile.theme.day) return null
  return (
    <p className={`mb-4 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.3em] text-[var(--mark)] ${center ? 'justify-center' : ''}`}>
      <span className="h-px w-8 bg-gradient-to-r from-transparent to-[var(--mark)]" />
      {children}
      {center && <span className="h-px w-8 bg-gradient-to-l from-transparent to-[var(--mark)]" />}
    </p>
  )
}

// Italic glyphs overhang their box; the padding keeps bg-clip-text from cutting off the last letter.
export const metal = 'bg-gradient-to-b from-white via-[color:var(--metal-mid)] to-[color:var(--metal-end)] bg-clip-text pr-[0.12em] text-transparent [box-decoration-break:clone]'
export const radius = 'rounded-[var(--radius)]'
export const surface = `${radius} border border-white/10 bg-[var(--surface)]`
export const brandButton = `${radius} inline-flex items-center justify-center gap-2 bg-[var(--brand)] font-bold uppercase tracking-wider text-[var(--on-brand)] shadow-[0_18px_40px_-14px_rgba(var(--brand-rgb),0.8)] transition hover:brightness-110 active:scale-[0.98]`
export const ghostButton = `${radius} inline-flex items-center justify-center gap-2 border border-white/25 bg-white/[0.03] font-bold uppercase tracking-wider text-white backdrop-blur transition hover:border-white/60`

export interface QuoteRequest {
  option?: string
  note?: string
  panels?: string[]
  values?: Record<string, string>
  nonce: number
}

interface SpecialtyContextValue {
  config: PreviewConfig
  profile: SpecialtyProfile
  presentation: SpecialtyPresentation
  isPreview: boolean
  request: QuoteRequest
  requestQuote: (option?: string, note?: string, panels?: string[], values?: Record<string, string>) => void
}

export const SpecialtyContext = createContext<SpecialtyContextValue | null>(null)

export function useSpecialty() {
  const value = useContext(SpecialtyContext)
  if (!value) throw new Error('useSpecialty must be used inside the specialty template')
  return value
}

/** The shop's own online store, when the profile offers one and the preview has an https link. */
export function useShopLink(): { url?: string; label: string } {
  const { config, profile } = useSpecialty()
  const label = config.shop?.label || profile.hero.shopCta || 'Shop online'
  const url = config.shop?.url
  return { url: profile.hero.shopCta && url?.startsWith('https://') ? url : undefined, label }
}

/** Theme heading classes plus tight leading. */
export function useHeading() {
  return `${useSpecialty().profile.theme.heading} leading-[0.98]`
}

export function Title({ parts, className = '' }: { parts: [string, string]; className?: string }) {
  const heading = useHeading()
  const { font, day } = useSpecialty().profile.theme
  if (day) return <h2 className={`${heading} text-[2.3rem] !leading-[1.02] text-white text-balance sm:text-5xl lg:text-[3.75rem] ${className}`}>{parts[0]} {parts[1]}</h2>
  const industrial = font === 'industrial' || font === 'sport'
  return (
    <h2 className={`${heading} ${industrial ? 'text-[2.9rem] sm:text-6xl md:text-7xl [&>span]:inline-block' : 'text-[2.15rem] sm:text-5xl md:text-6xl'} ${className}`}>
      <span className={metal}>{parts[0]}</span> <span className="text-[var(--mark)]">{parts[1]}</span>
    </h2>
  )
}

export function scrollToQuote() {
  document.getElementById('quote')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
