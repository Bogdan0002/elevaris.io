'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Clock,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
  Star,
  Wrench,
  X,
} from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import type { AutoPresentation } from '@/lib/previews/auto-presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { ServiceIcon, scrollToBooking } from './shared'

const NOT_SURE = 'Not sure, diagnose it'
const TIMES = ['Earliest available', 'This week', 'Drop off & leave it']

interface HeaderProps {
  config: PreviewConfig
}

export function Header({ config }: HeaderProps) {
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
    { href: '#diagnose', label: "What's wrong?" },
    { href: '#reviews', label: 'Reviews' },
    { href: '#visit', label: 'Visit' },
  ]

  return (
    <header className="fixed inset-x-0 top-[var(--preview-bar,0px)] z-40">
      <div className={`hidden border-b border-white/10 bg-black/80 text-xs text-white/70 backdrop-blur transition-all md:block ${scrolled ? 'h-0 overflow-hidden border-transparent' : 'h-9'}`}>
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between px-6">
          <span className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 text-[var(--brand)]" />
            {config.business.address || [config.business.city, config.business.state].filter(Boolean).join(', ')}
          </span>
          {config.hours && (
            <span className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-[var(--brand)]" />
              {config.hours}
            </span>
          )}
        </div>
      </div>
      <nav className={`transition-all duration-300 ${scrolled ? 'bg-zinc-950/95 shadow-lg shadow-black/20 backdrop-blur-md' : 'bg-transparent'}`}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:h-[72px] md:px-6">
          <a href="#top" className="flex min-w-0 items-center gap-3">
            {config.branding.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={config.branding.logoUrl} alt={config.branding.logoAlt || config.business.name} className="h-10 w-auto max-w-[140px] object-contain" />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand)] shadow-lg shadow-black/30">
                <Wrench className="h-5 w-5 text-white" />
              </span>
            )}
            <span className="truncate text-base font-extrabold tracking-tight text-white md:text-lg">{config.business.name}</span>
          </a>
          <div className="hidden items-center gap-7 lg:flex">
            {links.map((link) => (
              <a key={link.href} href={link.href} className="text-sm font-medium text-white/75 transition hover:text-white">
                {link.label}
              </a>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {phone && (
              <a
                href={`tel:${formatPhoneLink(phone)}`}
                className="hidden items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10 md:inline-flex"
              >
                <Phone className="h-4 w-4 text-[var(--brand)]" />
                {formatPhoneDisplay(phone)}
              </a>
            )}
            {phone && (
              <a
                href={`tel:${formatPhoneLink(phone)}`}
                aria-label="Call"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white md:hidden"
              >
                <Phone className="h-4 w-4" />
              </a>
            )}
            <button
              type="button"
              onClick={scrollToBooking}
              className="rounded-full bg-[var(--brand)] px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-black/30 transition hover:brightness-110 active:scale-[0.97]"
            >
              Book now
            </button>
            <button
              type="button"
              aria-label="Menu"
              onClick={() => setOpen((value) => !value)}
              className="hidden h-10 w-10 items-center justify-center rounded-full text-white sm:flex lg:hidden"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-white/10 bg-zinc-950 lg:hidden"
            >
              <div className="flex flex-col px-4 py-3">
                {links.map((link) => (
                  <a key={link.href} href={link.href} onClick={() => setOpen(false)} className="py-3 text-base font-semibold text-white/85">
                    {link.label}
                  </a>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </header>
  )
}

interface HeroProps {
  config: PreviewConfig
  presentation: AutoPresentation
  selectedService: string
  onSelectService: (service: string) => void
}

export function Hero({ config, presentation, selectedService, onSelectService }: HeroProps) {
  const phone = config.business.phone
  const location = [config.business.city, config.business.state].filter(Boolean).join(', ')

  return (
    <section id="top" className="relative overflow-hidden bg-zinc-950 pb-14 pt-28 text-white md:pb-20 md:pt-40">
      <motion.div
        initial={{ scale: 1.08 }}
        animate={{ scale: 1 }}
        transition={{ duration: 1.6, ease: 'easeOut' }}
        className="absolute inset-0"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={presentation.heroImage} alt="" className="h-full w-full object-cover" />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-r from-zinc-950 via-zinc-950/85 to-zinc-950/40" />
      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-zinc-950/60" />
      <div className="pointer-events-none absolute -left-40 top-1/3 h-96 w-96 rounded-full bg-[var(--brand)] opacity-20 blur-[120px]" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 md:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
        <div>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold backdrop-blur"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            Quote requests{location ? ` · ${location}` : ''}
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-[2.6rem] font-black leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl"
          >
            {presentation.headline}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-5 max-w-xl text-lg leading-relaxed text-white/75 md:text-xl"
          >
            {presentation.subheadline}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-8 flex flex-col gap-3 sm:flex-row"
          >
            <button
              type="button"
              onClick={scrollToBooking}
              className="group inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-7 text-base font-bold text-white shadow-xl shadow-black/40 transition hover:brightness-110 active:scale-[0.98]"
            >
              <CalendarCheck className="h-5 w-5" />
              Request service
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </button>
            {phone && (
              <a
                href={`tel:${formatPhoneLink(phone)}`}
                className="inline-flex h-14 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/5 px-7 text-base font-bold text-white backdrop-blur transition hover:bg-white/15"
              >
                <Phone className="h-5 w-5 text-[var(--brand)]" />
                Call {formatPhoneDisplay(phone)}
              </a>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.45 }}
            className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-white/80"
          >
            {presentation.rating ? (
              <span className="flex items-center gap-2">
                <span className="flex">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} className="h-4 w-4 fill-amber-400 text-amber-400" />
                  ))}
                </span>
                <span className="font-bold text-white">{presentation.rating.toFixed(1)}</span>
                on Google{presentation.reviewCount ? ` · ${presentation.reviewCount} reviews` : ''}
              </span>
            ) : null}
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--brand)]" />
              Estimate request
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--brand)]" />
              Cars, trucks & SUVs
            </span>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.25 }}
        >
          <BookingCard
            config={config}
            presentation={presentation}
            selectedService={selectedService}
            onSelectService={onSelectService}
          />
        </motion.div>
      </div>
    </section>
  )
}

function BookingCard({ config, presentation, selectedService, onSelectService }: HeroProps) {
  const isPreview = config.mode !== 'production'
  const [step, setStep] = useState(0)
  const [vehicle, setVehicle] = useState('')
  const [time, setTime] = useState(TIMES[0])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [photos, setPhotos] = useState(0)

  useEffect(() => {
    if (selectedService) setStep((current) => (current === 2 ? current : 1))
  }, [selectedService])

  const options = [...presentation.services.slice(0, 6).map((service) => ({ name: service.name, icon: service.icon })), { name: NOT_SURE, icon: 'Gauge' }]

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setStep(2)
  }

  const reset = () => {
    setStep(0)
    setVehicle('')
    setName('')
    setPhone('')
    setPhotos(0)
    onSelectService('')
  }

  return (
    <div id="book" className="relative scroll-mt-28 rounded-3xl bg-white p-5 text-zinc-900 shadow-2xl shadow-black/50 ring-1 ring-black/5 sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">Request service</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-zinc-500">
            <Clock className="h-3.5 w-3.5" />
            Vehicle and the problem
          </p>
        </div>
        <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-bold text-zinc-600">
          {Math.min(step + 1, 3)}/3
        </span>
      </div>
      <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-zinc-100">
        <motion.div
          className="h-full rounded-full bg-[var(--brand)]"
          animate={{ width: `${((step + 1) / 3) * 100}%` }}
          transition={{ duration: 0.4 }}
        />
      </div>

      <AnimatePresence>
        {step === 0 && (
          <motion.div key="service" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <p className="mb-3 text-sm font-semibold text-zinc-700">What does your vehicle need?</p>
            <div className="grid grid-cols-2 gap-2.5">
              {options.map((option) => (
                <button
                  key={option.name}
                  type="button"
                  onClick={() => {
                    onSelectService(option.name)
                    setStep(1)
                  }}
                  className={`flex min-h-[56px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition hover:border-[var(--brand)] hover:bg-[rgba(var(--brand-rgb),0.05)] ${
                    selectedService === option.name ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.06)]' : 'border-zinc-200'
                  } ${option.name === NOT_SURE ? 'col-span-2 justify-center border-dashed' : ''}`}
                >
                  <ServiceIcon name={option.icon} className="h-4 w-4 shrink-0 text-[var(--brand)]" />
                  <span className="leading-tight">{option.name}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {step === 1 && (
          <motion.form key="details" onSubmit={submit} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-3.5">
            <button type="button" onClick={() => setStep(0)} className="flex w-full items-center gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-left text-sm">
              <ArrowLeft className="h-4 w-4 text-zinc-400" />
              <span className="text-zinc-500">Service:</span>
              <span className="truncate font-bold">{selectedService || NOT_SURE}</span>
            </button>
            <Field label="Year, make & model" value={vehicle} onChange={setVehicle} placeholder="2018 Honda Accord" />
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">When works for you?</p>
              <div className="flex flex-wrap gap-2">
                {TIMES.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setTime(option)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      time === option ? 'border-[var(--brand)] bg-[var(--brand)] text-white' : 'border-zinc-200 text-zinc-700 hover:border-zinc-400'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Your name" value={name} onChange={setName} placeholder="Alex" />
              <Field label="Mobile" value={phone} onChange={setPhone} placeholder="(555) 123-4567" type="tel" />
            </div>
            <label className="block text-sm font-semibold text-zinc-700">
              Photographs of the vehicle (optional)
              <input
                type="file"
                accept="image/*"
                multiple
                className="mt-2 block w-full text-sm text-zinc-600"
                onChange={(event) => setPhotos(event.target.files?.length || 0)}
              />
              {photos > 0 && <span className="mt-1 block text-xs font-medium text-zinc-500">{photos} photograph{photos === 1 ? '' : 's'} selected. {isPreview ? 'Demo only.' : ''}</span>}
            </label>
            <button
              type="submit"
              className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] py-3.5 text-base font-bold text-white shadow-lg shadow-black/20 transition hover:brightness-110 active:scale-[0.98]"
            >
              Send service request
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </button>
            <p className="text-center text-xs text-zinc-500">
              {isPreview ? 'Preview demo. Nothing is sent.' : 'We confirm by text or call. No spam.'}
            </p>
          </motion.form>
        )}

        {step === 2 && (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="py-2 text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16 }}
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500"
            >
              <CheckCircle2 className="h-9 w-9 text-white" />
            </motion.div>
            <h3 className="mt-4 text-xl font-extrabold">{isPreview ? 'Demo request saved' : 'Request received'}</h3>
            <div className="mx-auto mt-4 max-w-xs space-y-1.5 rounded-xl bg-zinc-50 p-4 text-left text-sm">
              <Row label="Service" value={selectedService || NOT_SURE} />
              {vehicle && <Row label="Vehicle" value={vehicle} />}
              <Row label="Timing" value={time} />
              {photos > 0 && <Row label="Photographs" value={String(photos)} />}
            </div>
            <p className="mt-4 text-sm leading-relaxed text-zinc-600">
              {isPreview
                ? 'Preview only. Nothing was sent.'
                : `Thanks${name ? `, ${name}` : ''}! We will text or call you shortly to confirm.`}
            </p>
            <button type="button" onClick={reset} className="mt-4 text-sm font-semibold text-[var(--brand)] hover:underline">
              Start over
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  type?: string
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-500">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm outline-none transition placeholder:text-zinc-400 focus:border-[var(--brand)] focus:ring-4 focus:ring-[rgba(var(--brand-rgb),0.12)]"
      />
    </label>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-zinc-500">{label}</span>
      <span className="truncate font-semibold">{value}</span>
    </div>
  )
}
