'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, MapPin, Menu, Phone, Star, X, Zap } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import {
  QUOTE_OPTIONS,
  SIZE_RELEVANT,
  TIRE_COUNTS,
  WHEEL_SIZES,
  type HoursRow,
  type QuoteOptionKey,
  type TirePresentation,
} from '@/lib/previews/tire-presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { TireIcon, brandButton, chrome, ghostButton, heading, useQuote } from './shared'

const YEARS = Array.from({ length: 2027 - 1995 }, (_, index) => String(2026 - index)).concat('Older')
const MAKES = ['Chevrolet', 'Ford', 'GMC', 'Ram', 'Toyota', 'Nissan', 'Honda', 'Jeep', 'Dodge', 'Hyundai', 'Kia', 'Tesla', 'BMW', 'Mercedes-Benz']
const CONTACT = ['Call me', 'Text me']

export function useOpenStatus(hours: HoursRow[] | null) {
  const [today, setToday] = useState<HoursRow | null>(null)
  useEffect(() => {
    if (!hours) return
    setToday(hours.find((row) => row.day === new Date().getDay()) || null)
  }, [hours])
  return today
}

export function Header({ config, presentation }: { config: PreviewConfig; presentation: TirePresentation }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const phone = config.business.phone
  const today = useOpenStatus(presentation.hours)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const links = [
    { href: '#tire-finder', label: 'Find tires' },
    presentation.offers.wheels && { href: '#wheels', label: 'Wheels & Rims' },
    { href: '#services', label: 'Services' },
    { href: '#reviews', label: 'Reviews' },
    { href: '#visit', label: 'Visit' },
  ].filter(Boolean) as Array<{ href: string; label: string }>

  return (
    <header className="fixed inset-x-0 top-[var(--preview-bar,0px)] z-40">
      <nav className={`border-b transition-all duration-300 ${scrolled ? 'border-white/10 bg-[#09090b]/90 shadow-xl shadow-black/50 backdrop-blur-md' : 'border-transparent bg-gradient-to-b from-black/80 to-transparent'}`}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 md:h-20 md:px-6">
          <a href="#top" className="flex min-w-0 items-center gap-3">
            {config.branding.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={config.branding.logoUrl} alt={config.branding.logoAlt || config.business.name} className="h-10 w-auto max-w-[150px] object-contain" />
            ) : (
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[conic-gradient(from_200deg,#3f3f46,#fafafa,#52525b,#d4d4d8,#3f3f46)] p-[3px]">
                <span className="flex h-full w-full items-center justify-center rounded-full bg-[#09090b]">
                  <span className="h-3.5 w-3.5 rounded-full border-[3px] border-[var(--brand)]" />
                </span>
              </span>
            )}
            <span className="line-clamp-2 text-[13px] font-black uppercase italic leading-tight tracking-wide text-white sm:text-sm md:line-clamp-1 md:text-lg">{config.business.name}</span>
          </a>
          <div className="hidden items-center gap-7 lg:flex">
            {links.map((link) => (
              <a key={link.href} href={link.href} className="text-xs font-bold uppercase tracking-[0.15em] text-white/70 transition hover:text-white">
                {link.label}
              </a>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {today && (
              <span className="hidden items-center gap-1.5 text-xs font-semibold text-zinc-300 xl:inline-flex">
                <Clock className="h-3.5 w-3.5 text-[var(--brand)]" />
                Today {today.hours}
              </span>
            )}
            {phone && (
              <a href={`tel:${formatPhoneLink(phone)}`} className={`${brandButton} h-10 px-3 text-xs md:h-11 md:px-5 md:text-sm`}>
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
          <div className="border-t border-white/10 bg-[#09090b] px-4 py-3 lg:hidden">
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

export function Hero({ config, presentation }: { config: PreviewConfig; presentation: TirePresentation }) {
  const phone = config.business.phone
  const { requestQuote } = useQuote()
  const lines = presentation.headline.split(/(?<=[.,!?])\s+/)

  return (
    <section id="top" className="relative overflow-hidden bg-[#09090b] pt-16 md:pt-20">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={presentation.heroImage} alt={config.mode === 'production' ? '' : 'Example photo. This is not completed work from this shop.'} className="absolute inset-0 h-full w-full object-cover object-center" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#09090b] via-[#09090b]/80 to-[#09090b]/20" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-transparent to-black/60" />
      <div className="absolute -left-40 top-1/3 h-[520px] w-[520px] rounded-full bg-[var(--brand)]/20 blur-[140px]" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-10 md:px-6 md:pb-24 md:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="mb-6 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-200 backdrop-blur">
              <MapPin className="h-3.5 w-3.5 text-[var(--brand)]" />
              {presentation.location}
            </span>
            {presentation.openEveryDay && (
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-200 backdrop-blur">
                <Clock className="h-3.5 w-3.5 text-[var(--brand)]" />
                Open 7 days
              </span>
            )}
            {presentation.offers.sameDay && (
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--brand)]/50 bg-[var(--brand)]/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur">
                <Zap className="h-3.5 w-3.5 text-[var(--brand)]" />
                Same-day installs available
              </span>
            )}
          </div>
          <h1 className={`${heading} text-[2.7rem] sm:text-6xl lg:text-[5.2rem]`}>
            {lines.map((line, index) => (
              <span key={line} className={`block pr-2 ${lines.length > 1 && index === lines.length - 1 ? 'text-[var(--brand)]' : chrome}`}>
                {line}
              </span>
            ))}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-zinc-300 md:text-lg">{presentation.subheadline}</p>
          {config.mode !== 'production' && (
            <p className="mt-3 text-xs text-white/55">Example photo. The shop’s own photographs replace this during onboarding.</p>
          )}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={() => requestQuote()} className={`${brandButton} group h-14 px-7 text-sm`}>
              Get a tire quote
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" strokeWidth={3} />
            </button>
            {presentation.offers.wheels ? (
              <a href="#wheels" className={`${ghostButton} h-14 px-7 text-sm`}>
                Shop wheels & rims
              </a>
            ) : phone && (
              <a href={`tel:${formatPhoneLink(phone)}`} className={`${ghostButton} h-14 px-7 text-sm`}>
                <Phone className="h-4 w-4" />
                Call the shop
              </a>
            )}
          </div>

          <div className="mt-9">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500">Need help fast?</p>
            <div className="flex flex-wrap gap-2">
              {presentation.quickMatches.slice(0, 4).map((match) => (
                <button
                  key={match.id}
                  type="button"
                  onClick={() => requestQuote(match.quote, match.problem)}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-zinc-200 backdrop-blur transition hover:border-[var(--brand)] hover:text-white"
                >
                  <TireIcon name={match.icon} className="h-3.5 w-3.5 text-[var(--brand)]" />
                  {match.problem}
                </button>
              ))}
            </div>
          </div>

          {presentation.rating && (
            <div className="mt-8 flex items-center gap-3">
              <div className="flex">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star key={index} className="h-5 w-5 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <p className="text-sm text-zinc-300">
                <span className="font-black text-white">{presentation.rating.toFixed(1)}</span> on Google
                {presentation.reviewCount ? ` · ${presentation.reviewCount} reviews` : ''}
              </p>
            </div>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }}>
          <QuoteForm config={config} presentation={presentation} />
        </motion.div>
      </div>
    </section>
  )
}

function QuoteForm({ config, presentation }: { config: PreviewConfig; presentation: TirePresentation }) {
  const { request } = useQuote()
  const [step, setStep] = useState(0)
  const [option, setOption] = useState<QuoteOptionKey | null>(null)
  const [year, setYear] = useState('')
  const [make, setMake] = useState('')
  const [model, setModel] = useState('')
  const [size, setSize] = useState('')
  const [sizeUnknown, setSizeUnknown] = useState(false)
  const [count, setCount] = useState('4')
  const [wheelSize, setWheelSize] = useState('')
  const [note, setNote] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [contact, setContact] = useState(CONTACT[0])
  const isPreview = config.mode !== 'production'

  const lastNonce = useRef(request.nonce)
  useEffect(() => {
    if (request.nonce === lastNonce.current) return
    lastNonce.current = request.nonce
    setOption(request.option || null)
    setNote(request.note || '')
    if (request.values?.size) {
      setSize(request.values.size)
      setSizeUnknown(false)
    }
    if (request.values?.count) setCount(request.values.count)
    setStep(request.option ? 1 : 0)
  }, [request])

  const choose = (key: QuoteOptionKey) => {
    setOption(key)
    setStep(1)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || phone.replace(/\D/g, '').length < 7) return
    setStep(3)
  }

  const sizeRelevant = option ? SIZE_RELEVANT.has(option) : false
  const wheelRelevant = option === 'wheels' || option === 'packages'
  const vehicle = [year, make, model].filter(Boolean).join(' ')
  const chip = (active: boolean) =>
    `border px-3 py-2 text-xs font-bold transition ${active ? 'border-[var(--brand)] bg-[var(--brand)] text-white' : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'}`
  const input = 'w-full border border-zinc-700 bg-black/40 px-3.5 py-3 text-sm text-white placeholder:text-zinc-500 outline-none transition focus:border-[var(--brand)]'

  return (
    <div id="quote" className="relative scroll-mt-36 overflow-hidden border border-white/10 bg-[#121215]/95 shadow-2xl shadow-black/70 backdrop-blur">
      <div className="h-1 bg-gradient-to-r from-zinc-600 via-zinc-200 to-zinc-600" />
      <div className="p-5 md:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className={`${heading} text-xl text-white`}>Get a tire & wheel quote</p>
            <p className="mt-1 text-xs text-zinc-400">Vehicle, size and what you need.</p>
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
            <motion.div key="service" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>
              <p className="mb-3 text-sm font-semibold text-zinc-200">What can we help with?</p>
              <div className="grid grid-cols-2 gap-2">
                {presentation.quoteOptions.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => choose(key)}
                    className={`flex items-center gap-2.5 border px-3 py-3 text-left text-[13px] font-semibold transition ${option === key ? 'border-[var(--brand)] bg-[var(--brand)]/10 text-white' : 'border-zinc-700 text-zinc-200 hover:border-[var(--brand)]/60 hover:bg-white/[0.03]'}`}
                  >
                    <TireIcon name={QUOTE_OPTIONS[key].icon} className="h-5 w-5 shrink-0 text-[var(--brand)]" />
                    {QUOTE_OPTIONS[key].label}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {step === 1 && option && (
            <motion.div key="vehicle" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} className="space-y-3.5">
              <p className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
                <CheckCircle2 className="h-4 w-4 text-[var(--brand)]" />
                {QUOTE_OPTIONS[option].label}
              </p>
              <div className="grid grid-cols-[0.8fr_1fr] gap-2">
                <select value={year} onChange={(event) => setYear(event.target.value)} aria-label="Vehicle year" className={`${input} appearance-none`}>
                  <option value="">Year</option>
                  {YEARS.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
                <input value={make} onChange={(event) => setMake(event.target.value)} list="tire-makes" placeholder="Make" className={input} />
                <datalist id="tire-makes">
                  {MAKES.map((value) => <option key={value} value={value} />)}
                </datalist>
              </div>
              <input value={model} onChange={(event) => setModel(event.target.value)} placeholder="Model (e.g. Silverado 1500, Camry)" className={input} />
              {sizeRelevant && (
                <div>
                  <input
                    value={sizeUnknown ? '' : size}
                    disabled={sizeUnknown}
                    onChange={(event) => setSize(event.target.value.toUpperCase())}
                    placeholder="Tire size (e.g. 265/70R17)"
                    className={`${input} disabled:opacity-40`}
                  />
                  <label className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
                    <input type="checkbox" checked={sizeUnknown} onChange={(event) => setSizeUnknown(event.target.checked)} className="accent-[var(--brand)]" />
                    I don&apos;t know my size. It&apos;s on the tire sidewall, or we can look it up.
                  </label>
                </div>
              )}
              {sizeRelevant && option !== 'wheels' && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-zinc-400">How many tires?</p>
                  <div className="flex flex-wrap gap-2">
                    {TIRE_COUNTS.map((value) => (
                      <button key={value} type="button" onClick={() => setCount(value)} className={chip(count === value)}>{value}</button>
                    ))}
                  </div>
                </div>
              )}
              {wheelRelevant && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-zinc-400">Wheel diameter</p>
                  <div className="flex flex-wrap gap-2">
                    {WHEEL_SIZES.map((value) => (
                      <button key={value} type="button" onClick={() => setWheelSize(value)} className={chip(wheelSize === value)}>{value}</button>
                    ))}
                  </div>
                </div>
              )}
              <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2} placeholder="Anything else? (style, budget, what happened…)" className={`${input} resize-none`} />
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setStep(0)} aria-label="Back" className="flex h-12 w-12 items-center justify-center border border-zinc-700 text-zinc-300 hover:border-zinc-500">
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setStep(2)} className={`${brandButton} h-12 flex-1 text-sm`}>
                  Continue
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
              </div>
            </motion.div>
          )}

          {step === 2 && option && (
            <motion.form key="contact" onSubmit={submit} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} className="space-y-3.5">
              <div className="border border-zinc-800 bg-black/30 p-3 text-xs leading-relaxed text-zinc-400">
                <span className="font-bold text-white">{QUOTE_OPTIONS[option].label}</span>
                {vehicle && ` · ${vehicle}`}
                {sizeRelevant && !sizeUnknown && size && ` · ${size}`}
                {sizeRelevant && option !== 'wheels' && ` · ${count} tire${count === '1' ? '' : 's'}`}
                {wheelRelevant && wheelSize && ` · ${wheelSize} wheels`}
              </div>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" autoComplete="name" className={input} required />
              <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone number" type="tel" autoComplete="tel" className={input} required />
              <label className="block text-xs font-semibold text-zinc-400">
                Photographs of the tires or wheels (optional)
                <input type="file" accept="image/*" multiple className="mt-2 block w-full text-xs text-zinc-400" />
              </label>
              <div className="flex gap-2">
                {CONTACT.map((value) => (
                  <button key={value} type="button" onClick={() => setContact(value)} className={chip(contact === value)}>{value}</button>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setStep(1)} aria-label="Back" className="flex h-12 w-12 items-center justify-center border border-zinc-700 text-zinc-300 hover:border-zinc-500">
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button type="submit" className={`${brandButton} h-12 flex-1 text-sm`}>
                  Send my quote request
                </button>
              </div>
              <p className="text-center text-[11px] text-zinc-500">
                {isPreview ? 'Preview demo. Nothing is sent.' : 'We reply with pricing and availability. No spam.'}
              </p>
            </motion.form>
          )}

          {step === 3 && option && (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="py-6 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand)]">
                <CheckCircle2 className="h-7 w-7 text-white" strokeWidth={2.5} />
              </span>
              <p className={`${heading} mt-4 text-2xl text-white`}>Request received</p>
              <p className="mx-auto mt-2 max-w-xs text-sm text-zinc-400">
                {isPreview
                  ? 'In the live site, this goes straight to the shop’s phone and CRM with the vehicle and tire details.'
                  : `Thanks ${name.split(' ')[0]}. We'll ${contact === 'Text me' ? 'text' : 'call'} you with pricing and availability.`}
              </p>
              {config.business.phone && (
                <a href={`tel:${formatPhoneLink(config.business.phone)}`} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[var(--brand)]">
                  <Phone className="h-4 w-4" />
                  Need it now? Call {formatPhoneDisplay(config.business.phone)}
                </a>
              )}
              <button type="button" onClick={() => setStep(0)} className="mt-4 block w-full text-xs font-semibold text-zinc-500 hover:text-zinc-300">
                Start another request
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
