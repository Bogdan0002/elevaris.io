'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Menu, Phone, ShieldCheck, Sparkles, Star, X } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import type { CleanPresentation } from '@/lib/previews/clean-presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { CleanIcon, scrollToQuote } from './shared'

const SOMETHING_ELSE = 'Something else'

export function Header({ config, presentation }: { config: PreviewConfig; presentation: CleanPresentation }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const phone = config.business.phone
  const solid = scrolled || open

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const links = [
    { href: '#services', label: 'Services' },
    ...(presentation.issues.length ? [{ href: '#help', label: 'Find your service' }] : []),
    { href: '#reviews', label: 'Reviews' },
    { href: '#area', label: presentation.visit === 'shop' ? 'Visit' : 'Service area' },
  ]

  return (
    <header
      className={`fixed inset-x-0 top-[var(--preview-bar,0px)] z-40 transition-all duration-300 ${
        solid ? 'bg-white/95 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur-md' : 'bg-gradient-to-b from-slate-950/80 to-transparent'
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:h-[76px] md:px-6">
        <a href="#top" className="flex min-w-0 items-center gap-2.5">
          {config.branding.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={config.branding.logoUrl} alt={config.branding.logoAlt || config.business.name} className="h-10 w-auto max-w-[140px] object-contain" />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand)] shadow-[0_14px_34px_-10px_rgba(var(--brand-rgb),0.55)]">
              <Sparkles className="h-5 w-5 text-white" />
            </span>
          )}
          <span className={`truncate text-base font-extrabold tracking-tight md:text-lg ${solid ? 'text-slate-900' : 'text-white'}`}>{config.business.name}</span>
        </a>
        <div className="hidden items-center gap-7 lg:flex">
          {links.map((link) => (
            <a key={link.href} href={link.href} className={`text-sm font-semibold transition ${solid ? 'text-slate-600 hover:text-slate-900' : 'text-white/80 hover:text-white'}`}>
              {link.label}
            </a>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {phone && (
            <a
              href={`tel:${formatPhoneLink(phone)}`}
              className={`hidden items-center gap-2 rounded-full px-3 py-2 text-sm font-bold transition md:inline-flex ${solid ? 'text-slate-800 hover:bg-slate-100' : 'text-white hover:bg-white/10'}`}
            >
              <Phone className={`h-4 w-4 ${solid ? 'text-[var(--brand)]' : 'text-white'}`} />
              {formatPhoneDisplay(phone)}
            </a>
          )}
          {phone && (
            <a
              href={`tel:${formatPhoneLink(phone)}`}
              aria-label="Call"
              className={`flex h-10 w-10 items-center justify-center rounded-full md:hidden ${solid ? 'border border-slate-200 bg-white text-slate-800' : 'border border-white/25 bg-white/10 text-white'}`}
            >
              <Phone className="h-4 w-4" />
            </a>
          )}
          <button
            type="button"
            onClick={scrollToQuote}
            className="rounded-full bg-[var(--brand)] px-4 py-2.5 text-sm font-bold text-white shadow-[0_14px_34px_-10px_rgba(var(--brand-rgb),0.55)] transition hover:brightness-110 active:scale-[0.97]"
          >
            {presentation.visit === 'shop' ? 'Contact us' : 'Free quote'}
          </button>
          <button
            type="button"
            aria-label="Menu"
            onClick={() => setOpen((value) => !value)}
            className={`flex h-10 w-10 items-center justify-center rounded-full lg:hidden ${solid ? 'text-slate-800' : 'text-white'}`}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-slate-100 bg-white lg:hidden"
          >
            <div className="flex flex-col px-4 py-3">
              {links.map((link) => (
                <a key={link.href} href={link.href} onClick={() => setOpen(false)} className="py-3 text-base font-semibold text-slate-800">
                  {link.label}
                </a>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

interface HeroProps {
  config: PreviewConfig
  presentation: CleanPresentation
  selectedService: string
  onSelectService: (service: string) => void
}

export function Hero({ config, presentation, selectedService, onSelectService }: HeroProps) {
  const phone = config.business.phone
  const location = [config.business.city, config.business.state].filter(Boolean).join(', ')

  return (
    <section id="top" className="relative overflow-hidden bg-slate-950 text-white">
      <motion.div
        initial={{ opacity: 0, scale: 1.04 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.2, ease: 'easeOut' }}
        className="absolute inset-0"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={presentation.heroImage} alt={`Example photo for ${presentation.categoryLabel}. This is not a photograph of completed work from ${config.business.name}.`} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/80 to-slate-950/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/50" />
      </motion.div>

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-28 md:px-6 md:pb-20 md:pt-32 lg:min-h-[760px] lg:grid-cols-[1fr_440px] lg:gap-16">
        <div className="lg:max-w-xl">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/35 px-3.5 py-1.5 text-xs font-bold text-white/90 backdrop-blur"
          >
            {presentation.visit === 'shop'
              ? location ? `Serving ${location}` : 'Serving locally'
              : `Quote requests${location ? ` · ${location}` : ''}`}
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="max-w-xl text-[2.5rem] font-black leading-[1.04] tracking-tight text-white sm:text-6xl lg:text-[3.6rem] xl:text-[4rem]"
          >
            {presentation.headline}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-5 max-w-lg text-lg leading-relaxed text-white/80 md:text-xl"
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
              onClick={scrollToQuote}
              className="group inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-7 text-base font-bold text-white shadow-[0_14px_34px_-10px_rgba(var(--brand-rgb),0.55)] transition hover:brightness-110 active:scale-[0.98]"
            >
              {presentation.wizard.cta}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </button>
            {phone && (
              <a
                href={`tel:${formatPhoneLink(phone)}`}
                className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-7 text-base font-bold text-white backdrop-blur transition hover:bg-white/15"
              >
                <Phone className="h-5 w-5" />
                {formatPhoneDisplay(phone)}
              </a>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.45 }}
            className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium text-white/80"
          >
            {presentation.rating ? (
              <span className="flex items-center gap-2">
                <span className="flex">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} className="h-4 w-4 fill-amber-400 text-amber-400" />
                  ))}
                </span>
                <span className="font-extrabold text-white">{presentation.rating.toFixed(1)}</span>
                on Google{presentation.reviewCount ? ` · ${presentation.reviewCount} ${presentation.reviewCount === 1 ? 'review' : 'reviews'}` : ''}
              </span>
            ) : null}
            {presentation.promises.slice(0, 2).map((promise) => (
              <span key={promise.title} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[var(--brand)]" />
                {promise.title}
              </span>
            ))}
          </motion.div>
          <p className="mt-5 text-xs text-white/55">Example photo. The business’s own photographs replace this during onboarding.</p>
        </div>

        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.25 }}>
          <QuoteCard config={config} presentation={presentation} selectedService={selectedService} onSelectService={onSelectService} />
        </motion.div>
      </div>
    </section>
  )
}

function QuoteCard({ config, presentation, selectedService, onSelectService }: HeroProps) {
  const isPreview = config.mode !== 'production'
  const { wizard } = presentation
  const [step, setStep] = useState(0)
  const [size, setSize] = useState(wizard.sizes[0])
  const [time, setTime] = useState(wizard.times[0])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [photos, setPhotos] = useState(0)

  useEffect(() => {
    if (selectedService) setStep((current) => (current === 2 ? current : 1))
  }, [selectedService])

  const options = [
    ...presentation.services.slice(0, 6).map((service) => ({ name: service.name, icon: service.icon })),
    { name: SOMETHING_ELSE, icon: 'Sparkles' },
  ]

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setStep(2)
  }

  const reset = () => {
    setStep(0)
    setName('')
    setPhone('')
    setPhotos(0)
    onSelectService('')
  }

  return (
    <div
      id="quote"
      className="relative scroll-mt-28 rounded-[1.75rem] bg-white p-5 text-slate-900 shadow-[0_30px_80px_-20px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/5 sm:p-6"
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">{presentation.visit === 'shop' ? 'Send a quick request' : 'Get your free quote'}</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
            <Clock className="h-3.5 w-3.5" />
            Share the details, then wait for a reply
          </p>
        </div>
        <span className="rounded-full bg-[rgba(var(--brand-rgb),0.08)] px-2.5 py-1 text-xs font-bold text-[var(--brand)]">
          {Math.min(step + 1, 3)}/3
        </span>
      </div>
      <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <motion.div className="h-full rounded-full bg-[var(--brand)]" animate={{ width: `${((step + 1) / 3) * 100}%` }} transition={{ duration: 0.4 }} />
      </div>

      <AnimatePresence>
        {step === 0 && (
          <motion.div key="service" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <p className="mb-3 text-sm font-semibold text-slate-700">What can we help with?</p>
            <div className="grid grid-cols-2 gap-2.5">
              {options.map((option) => (
                <button
                  key={option.name}
                  type="button"
                  onClick={() => {
                    onSelectService(option.name)
                    setStep(1)
                  }}
                  className={`flex min-h-[56px] items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left text-sm font-semibold transition hover:border-[var(--brand)] hover:bg-[rgba(var(--brand-rgb),0.04)] ${
                    selectedService === option.name ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.06)]' : 'border-slate-200'
                  } ${option.name === SOMETHING_ELSE ? 'col-span-2 justify-center border-dashed' : ''}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[rgba(var(--brand-rgb),0.08)]">
                    <CleanIcon name={option.icon} className="h-4 w-4 text-[var(--brand)]" />
                  </span>
                  <span className="leading-tight">{option.name}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {step === 1 && (
          <motion.form key="details" onSubmit={submit} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
            <button type="button" onClick={() => setStep(0)} className="flex w-full items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2.5 text-left text-sm">
              <ArrowLeft className="h-4 w-4 text-slate-400" />
              <span className="text-slate-500">Service:</span>
              <span className="truncate font-bold">{selectedService || SOMETHING_ELSE}</span>
            </button>
            <Chips label={wizard.sizeLabel} options={wizard.sizes} value={size} onChange={setSize} />
            <Chips label={wizard.timeLabel} options={wizard.times} value={time} onChange={setTime} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Your name" value={name} onChange={setName} placeholder="Alex" />
              <Field label="Mobile" value={phone} onChange={setPhone} placeholder="(555) 123-4567" type="tel" />
            </div>
            <label className="block text-sm font-semibold text-slate-700">
              Photographs of the job (optional)
              <input
                type="file"
                accept="image/*"
                multiple
                className="mt-2 block w-full text-sm text-slate-600"
                onChange={(event) => setPhotos(event.target.files?.length || 0)}
              />
              {photos > 0 && <span className="mt-1 block text-xs font-medium text-slate-500">{photos} photograph{photos === 1 ? '' : 's'} selected. {isPreview ? 'Demo only.' : ''}</span>}
            </label>
            <button
              type="submit"
              className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] py-3.5 text-base font-bold text-white shadow-[0_14px_34px_-10px_rgba(var(--brand-rgb),0.55)] transition hover:brightness-110 active:scale-[0.98]"
            >
              {wizard.cta}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </button>
            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5" />
              {isPreview ? 'Preview demo. Nothing is sent.' : 'No spam. We reply by text or call.'}
            </p>
          </motion.form>
        )}

        {step === 2 && (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="py-2 text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16 }}
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/30"
            >
              <CheckCircle2 className="h-9 w-9 text-white" />
            </motion.div>
            <h3 className="mt-4 text-xl font-extrabold">{isPreview ? 'Demo request saved' : 'Request received'}</h3>
            <div className="mx-auto mt-4 max-w-xs space-y-1.5 rounded-2xl bg-slate-50 p-4 text-left text-sm">
              <Row label="Service" value={selectedService || SOMETHING_ELSE} />
              <Row label={wizard.sizeLabel} value={size} />
              <Row label={wizard.timeLabel} value={time} />
              {photos > 0 && <Row label="Photographs" value={String(photos)} />}
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              {isPreview
                ? 'Preview only. Nothing was sent.'
                : `Thanks${name ? `, ${name}` : ''}! We will text or call you shortly with your quote.`}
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

function Chips({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              value === option ? 'border-[var(--brand)] bg-[var(--brand)] text-white' : 'border-slate-200 text-slate-700 hover:border-slate-400'
            }`}
          >
            {option}
          </button>
        ))}
      </div>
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
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-[var(--brand)] focus:ring-4 focus:ring-[rgba(var(--brand-rgb),0.12)]"
      />
    </label>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className="truncate font-semibold">{value}</span>
    </div>
  )
}
