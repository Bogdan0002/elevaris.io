'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Award, CheckCircle2, MapPin, Menu, Phone, Star, Truck, Wrench, X } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import { HEAVY_EQUIPMENT_TYPES, type HeavyPresentation } from '@/lib/previews/heavy-presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { HeavyIcon, hazardStripe, scrollToRequest } from './shared'

const URGENCY = ['Down now — ASAP', 'This week', 'Planned / maintenance']
const SITE = ['Come to my site', "I'll bring it in"]

export function Header({ config }: { config: PreviewConfig }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const phone = config.business.phone

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const links = [
    { href: '#services', label: 'Services' },
    { href: '#equipment', label: 'Equipment' },
    { href: '#reviews', label: 'Reviews' },
    { href: '#area', label: 'Service Area' },
  ]

  return (
    <header className="fixed inset-x-0 top-[var(--preview-bar,0px)] z-40">
      <nav className={`border-b transition-all duration-300 ${scrolled ? 'border-white/10 bg-[#0b0b0c]/95 shadow-xl shadow-black/40 backdrop-blur-md' : 'border-transparent bg-gradient-to-b from-black/70 to-transparent'}`}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:h-20 md:px-6">
          <a href="#top" className="flex min-w-0 items-center gap-3">
            {config.branding.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={config.branding.logoUrl} alt={config.branding.logoAlt || config.business.name} className="h-10 w-auto max-w-[150px] object-contain" />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--brand)] [clip-path:polygon(25%_0,75%_0,100%_50%,75%_100%,25%_100%,0_50%)]">
                <Wrench className="h-5 w-5 text-black" strokeWidth={2.5} />
              </span>
            )}
            <span className="truncate text-sm font-black uppercase tracking-wide text-white md:text-lg">{config.business.name}</span>
          </a>
          <div className="hidden items-center gap-8 lg:flex">
            {links.map((link) => (
              <a key={link.href} href={link.href} className="text-xs font-bold uppercase tracking-[0.15em] text-white/70 transition hover:text-[var(--brand)]">
                {link.label}
              </a>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {phone && (
              <a
                href={`tel:${formatPhoneLink(phone)}`}
                className="inline-flex h-10 items-center gap-2 bg-[var(--brand)] px-3 text-sm font-black uppercase tracking-wide text-black transition hover:brightness-110 md:h-11 md:px-5"
              >
                <Phone className="h-4 w-4" strokeWidth={2.5} />
                <span className="hidden sm:inline">{formatPhoneDisplay(phone)}</span>
                <span className="sm:hidden">Call</span>
              </a>
            )}
            <button
              type="button"
              aria-label="Menu"
              onClick={() => setOpen((value) => !value)}
              className="flex h-10 w-10 items-center justify-center border border-white/20 text-white lg:hidden"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open && (
          <div className="border-t border-white/10 bg-[#0b0b0c] px-4 py-3 lg:hidden">
            {links.map((link) => (
              <a key={link.href} href={link.href} onClick={() => setOpen(false)} className="block py-3 text-sm font-bold uppercase tracking-[0.15em] text-white/80">
                {link.label}
              </a>
            ))}
          </div>
        )}
      </nav>
    </header>
  )
}

interface HeroProps {
  config: PreviewConfig
  presentation: HeavyPresentation
  equipment: string
  onEquipment: (value: string) => void
}

export function Hero({ config, presentation, equipment, onEquipment }: HeroProps) {
  const phone = config.business.phone
  const words = presentation.headline.split(/(?<=\.)\s+/)

  return (
    <section id="top" className="relative overflow-hidden bg-[#0b0b0c] pt-16 md:pt-20">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={presentation.heroImage} alt={config.mode === 'production' ? '' : 'Example photo. This is not completed work from this shop.'} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0b0b0c]/95 via-[#0b0b0c]/70 to-[#0b0b0c]/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0c] via-transparent to-black/50" />
      <div className="absolute inset-0 opacity-[0.06] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:56px_56px]" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-12 md:px-6 md:pb-24 md:pt-16 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="mb-6 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-2 border border-[var(--brand)]/40 bg-[var(--brand)]/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--brand)]">
              <MapPin className="h-3.5 w-3.5" />
              {presentation.location}
            </span>
            {presentation.hasMobile && (
              <span className="inline-flex items-center gap-2 border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-white/80">
                <Truck className="h-3.5 w-3.5" />
                Mobile repair available
              </span>
            )}
          </div>
          <h1 className="text-[2.6rem] font-black uppercase leading-[0.95] tracking-tight text-white sm:text-6xl lg:text-7xl">
            {words.map((word, index) => (
              <span key={word} className={`block ${words.length > 1 && index === words.length - 1 ? 'text-[var(--brand)]' : ''}`}>
                {word}
              </span>
            ))}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-zinc-300 md:text-lg">{presentation.subheadline}</p>
          {config.mode !== 'production' && (
            <p className="mt-3 text-xs text-white/55">Example photo. The shop’s own photographs replace this during onboarding.</p>
          )}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={scrollToRequest}
              className="group inline-flex h-14 items-center justify-center gap-2 bg-[var(--brand)] px-7 text-sm font-black uppercase tracking-wider text-black shadow-[0_18px_40px_-12px_rgba(var(--brand-rgb),0.6)] transition hover:brightness-110 active:scale-[0.98]"
            >
              Request a Repair Quote
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" strokeWidth={3} />
            </button>
            {phone && (
              <a
                href={`tel:${formatPhoneLink(phone)}`}
                className="inline-flex h-14 items-center justify-center gap-2 border-2 border-white/25 px-7 text-sm font-black uppercase tracking-wider text-white transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
              >
                <Phone className="h-4 w-4" strokeWidth={2.5} />
                Call a Mechanic
              </a>
            )}
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
            {presentation.rating && (
              <div className="flex items-center gap-3">
                <div className="flex">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} className="h-5 w-5 fill-[var(--brand)] text-[var(--brand)]" />
                  ))}
                </div>
                <p className="text-sm text-zinc-300">
                  <span className="font-black text-white">{presentation.rating.toFixed(1)}</span> on Google
                  {presentation.reviewCount ? ` · ${presentation.reviewCount} reviews` : ''}
                </p>
              </div>
            )}
            {presentation.badges.map((badge) => (
              <div key={badge.label} className="flex items-center gap-2 text-sm text-zinc-300">
                <Award className="h-5 w-5 text-[var(--brand)]" />
                <span className="font-black text-white">{badge.label}</span> {badge.description}
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }}>
          <RepairForm config={config} equipment={equipment} onEquipment={onEquipment} hasMobile={presentation.hasMobile} />
        </motion.div>
      </div>
      <div className={`relative h-2.5 ${hazardStripe}`} />
    </section>
  )
}

function RepairForm({ config, equipment, onEquipment, hasMobile }: { config: PreviewConfig; equipment: string; onEquipment: (value: string) => void; hasMobile: boolean }) {
  const [step, setStep] = useState(0)
  const [make, setMake] = useState('')
  const [symptoms, setSymptoms] = useState('')
  const [site, setSite] = useState(SITE[0])
  const [where, setWhere] = useState('')
  const [urgency, setUrgency] = useState(URGENCY[0])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const isPreview = config.mode !== 'production'

  const lastEquipment = useRef(equipment)
  useEffect(() => {
    if (equipment && equipment !== lastEquipment.current) setStep(1)
    lastEquipment.current = equipment
  }, [equipment])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || phone.replace(/\D/g, '').length < 7) return
    setStep(3)
  }

  const chip = (active: boolean) =>
    `border px-3 py-2 text-xs font-bold uppercase tracking-wide transition ${active ? 'border-[var(--brand)] bg-[var(--brand)] text-black' : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'}`
  const input = 'w-full border border-zinc-700 bg-black/40 px-3.5 py-3 text-sm text-white placeholder:text-zinc-500 outline-none transition focus:border-[var(--brand)]'

  return (
    <div id="request" className="relative scroll-mt-28 border border-white/10 bg-[#141416]/95 shadow-2xl shadow-black/60 backdrop-blur">
      <div className={`h-1.5 ${hazardStripe}`} />
      <div className="p-5 md:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-lg font-black uppercase tracking-wide text-white">Request a repair</p>
            <p className="mt-0.5 text-xs text-zinc-400">Machine, symptoms and location</p>
          </div>
          {step < 3 && <span className="border border-zinc-700 px-2 py-1 text-[11px] font-bold text-zinc-400">{step + 1}/3</span>}
        </div>
        {step < 3 && (
          <div className="mb-5 grid grid-cols-3 gap-1.5">
            {[0, 1, 2].map((index) => (
              <span key={index} className={`h-1 transition-colors duration-300 ${index <= step ? 'bg-[var(--brand)]' : 'bg-zinc-800'}`} />
            ))}
          </div>
        )}

        <AnimatePresence>
          {step === 0 && (
            <motion.div key="equipment" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>
              <p className="mb-3 text-sm font-semibold text-zinc-200">What needs repair?</p>
              <div className="grid grid-cols-2 gap-2">
                {HEAVY_EQUIPMENT_TYPES.map((type) => (
                  <button
                    key={type.label}
                    type="button"
                    onClick={() => {
                      onEquipment(type.label)
                      setStep(1)
                    }}
                    className={`flex items-center gap-2.5 border px-3 py-3 text-left text-[13px] font-semibold transition ${equipment === type.label ? 'border-[var(--brand)] bg-[var(--brand)]/10 text-white' : 'border-zinc-700 text-zinc-200 hover:border-[var(--brand)]/60 hover:bg-white/[0.03]'}`}
                  >
                    <HeavyIcon name={type.icon} className="h-5 w-5 shrink-0 text-[var(--brand)]" />
                    {type.label}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div key="details" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} className="space-y-3.5">
              <p className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
                <CheckCircle2 className="h-4 w-4 text-[var(--brand)]" />
                {equipment}
              </p>
              <input value={make} onChange={(event) => setMake(event.target.value)} placeholder="Make & model (e.g. CAT 299D, Peterbilt 389)" className={input} />
              <textarea value={symptoms} onChange={(event) => setSymptoms(event.target.value)} rows={2} placeholder="What's it doing? (leaking, no power, won't start…)" className={`${input} resize-none`} />
              {hasMobile && (
                <div className="flex flex-wrap gap-2">
                  {SITE.map((value) => (
                    <button key={value} type="button" onClick={() => setSite(value)} className={chip(site === value)}>{value}</button>
                  ))}
                </div>
              )}
              <input value={where} onChange={(event) => setWhere(event.target.value)} placeholder="Equipment location (job site, farm, city)" className={input} />
              <div className="flex flex-wrap gap-2">
                {URGENCY.map((value) => (
                  <button key={value} type="button" onClick={() => setUrgency(value)} className={chip(urgency === value)}>{value}</button>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setStep(0)} aria-label="Back" className="flex h-12 w-12 items-center justify-center border border-zinc-700 text-zinc-300 hover:border-zinc-500">
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setStep(2)} className="flex h-12 flex-1 items-center justify-center gap-2 bg-[var(--brand)] text-sm font-black uppercase tracking-wider text-black transition hover:brightness-110">
                  Continue
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.form key="contact" onSubmit={submit} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} className="space-y-3.5">
              <div className="border border-zinc-800 bg-black/30 p-3 text-xs leading-relaxed text-zinc-400">
                <span className="font-bold text-white">{equipment}</span>
                {make && ` · ${make}`}
                {' · '}
                {urgency}
                {hasMobile && ` · ${site}`}
              </div>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" autoComplete="name" className={input} required />
              <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone number" type="tel" autoComplete="tel" className={input} required />
              <label className="block text-xs font-semibold text-zinc-400">
                Photographs of the equipment (optional)
                <input type="file" accept="image/*" multiple className="mt-2 block w-full text-xs text-zinc-400" />
              </label>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setStep(1)} aria-label="Back" className="flex h-12 w-12 items-center justify-center border border-zinc-700 text-zinc-300 hover:border-zinc-500">
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button type="submit" className="flex h-12 flex-1 items-center justify-center gap-2 bg-[var(--brand)] text-sm font-black uppercase tracking-wider text-black transition hover:brightness-110">
                  Send repair request
                </button>
              </div>
              <p className="text-center text-[11px] text-zinc-500">
                {isPreview ? 'Preview demo. Nothing is sent.' : 'We call or text you back to confirm. No spam.'}
              </p>
            </motion.form>
          )}

          {step === 3 && (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="py-6 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center bg-[var(--brand)]">
                <CheckCircle2 className="h-7 w-7 text-black" strokeWidth={2.5} />
              </span>
              <p className="mt-4 text-xl font-black uppercase text-white">Request received</p>
              <p className="mx-auto mt-2 max-w-xs text-sm text-zinc-400">
                {isPreview
                  ? 'In the live site, this goes straight to the shop’s phone and CRM.'
                  : `Thanks ${name.split(' ')[0]}, we'll call you shortly about your ${equipment.toLowerCase()}.`}
              </p>
              {config.business.phone && (
                <a href={`tel:${formatPhoneLink(config.business.phone)}`} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[var(--brand)]">
                  <Phone className="h-4 w-4" />
                  Need it faster? Call {formatPhoneDisplay(config.business.phone)}
                </a>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
