'use client'

import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  Clock,
  MapPin,
  MessageSquareQuote,
  Navigation,
  Phone,
  Star,
  Store,
  Zap,
} from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import {
  QUOTE_OPTIONS,
  WHEEL_SHOWCASE,
  WHEEL_STYLES,
  tireImage,
  type TirePresentation,
  type WheelStyle,
} from '@/lib/previews/tire-presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { useOpenStatus } from './Hero'
import { Kicker, Reveal, TireIcon, brandButton, chrome, ghostButton, heading, tread, useQuote } from './shared'

interface SectionProps {
  config: PreviewConfig
  presentation: TirePresentation
}

export function ProofStrip({ presentation }: SectionProps) {
  const { offers } = presentation
  const items = [
    presentation.rating && { icon: Star, value: presentation.rating.toFixed(1), label: presentation.reviewCount ? `${presentation.reviewCount} Google reviews` : 'Google rating' },
    { icon: Store, value: offers.used ? 'New & used' : 'New tires', label: 'Cars, trucks & SUVs' },
    offers.wheels && { icon: CircleDot, value: 'Wheels', label: 'Aftermarket & custom' },
    offers.sameDay && { icon: Zap, value: 'Same day', label: 'Installs available' },
    presentation.openEveryDay && { icon: Clock, value: '7 days', label: 'Open every day' },
    { icon: MessageSquareQuote, value: 'Fast quotes', label: 'Online or by phone' },
  ].filter(Boolean).slice(0, 4) as Array<{ icon: typeof Star; value: string; label: string }>

  return (
    <section className="relative border-y border-white/10 bg-gradient-to-b from-[#1a1a1e] to-[#0f0f12]">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
      <div className="mx-auto grid max-w-7xl grid-cols-2 md:grid-cols-4">
        {items.map((item, index) => (
          <div key={item.value} className={`flex items-center gap-3 px-4 py-5 md:justify-center md:px-6 md:py-7 ${index % 2 === 1 ? 'border-l border-white/10' : ''} ${index > 1 ? 'border-t border-white/10 md:border-t-0' : ''} ${index === 2 ? 'md:border-l' : ''}`}>
            <item.icon className="h-6 w-6 shrink-0 text-[var(--brand)]" strokeWidth={2.2} />
            <div className="min-w-0">
              <p className={`${heading} text-xl text-white md:text-2xl`}>{item.value}</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{item.label}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function QuickMatch({ presentation }: SectionProps) {
  const { requestQuote } = useQuote()
  const [active, setActive] = useState(presentation.quickMatches[0]?.id)
  const match = presentation.quickMatches.find((item) => item.id === active) || presentation.quickMatches[0]
  if (!match) return null

  return (
    <section id="help" className="scroll-mt-20 bg-[#09090b] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>Quick service match</Kicker>
          <h2 className={`${heading} text-4xl md:text-6xl`}>
            <span className={chrome}>What&apos;s going on</span> <span className="text-[var(--brand)]">with your tires?</span>
          </h2>
          <p className="mt-4 text-zinc-400">Tap what you&apos;re dealing with. We&apos;ll point you to the right service and start your quote.</p>
        </Reveal>
        <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {presentation.quickMatches.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActive(item.id)}
                className={`group flex items-center gap-4 border p-4 text-left transition md:p-5 ${item.id === match.id ? 'border-[var(--brand)] bg-[var(--brand)]/10' : 'border-white/10 bg-[#121215] hover:border-white/30'}`}
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${item.id === match.id ? 'bg-[var(--brand)] text-white' : 'bg-white/5 text-[var(--brand)]'}`}>
                  <TireIcon name={item.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-black uppercase italic text-white">{item.problem}</span>
                  <span className="block text-sm text-zinc-400">{item.detail}</span>
                </span>
                <ArrowRight className={`h-4 w-4 shrink-0 transition ${item.id === match.id ? 'text-[var(--brand)]' : 'text-zinc-600 group-hover:text-zinc-300'}`} />
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={match.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="relative flex min-h-[340px] flex-col justify-end overflow-hidden border border-white/10 p-6 md:p-9"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={tireImage(MATCH_IMAGES[match.id] || 6870311, 1200)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-black/30" />
              <div className="relative">
                <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--brand)]">Recommended</p>
                <h3 className={`${heading} mt-2 text-3xl text-white md:text-4xl`}>{QUOTE_OPTIONS[match.quote].label}</h3>
                <p className="mt-3 max-w-lg text-zinc-300">{match.answer}</p>
                <button type="button" onClick={() => requestQuote(match.quote, match.problem)} className={`${brandButton} mt-6 h-12 px-6 text-xs`}>
                  Start this quote
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}

const MATCH_IMAGES: Record<string, number> = {
  flat: 41253542,
  worn: 20303832,
  vibration: 3806249,
  upgrade: 34386153,
  brakes: 35832746,
}

const TIRE_TYPES = ['All-season', 'All-terrain', 'Mud-terrain', 'Highway', 'Performance', 'Light truck']

export function TireOptions({ config, presentation }: SectionProps) {
  const { requestQuote } = useQuote()
  const { offers } = presentation
  const panels = [
    offers.new && {
      key: 'new' as const,
      kicker: 'New tires',
      title: 'Premium & everyday new tires',
      image: tireImage(5640639, 1200),
      points: ['Sizes for cars, pickups and SUVs', 'Value to premium options for your budget', 'Mounted, balanced and installed'],
      cta: 'Check new tire prices',
    },
    offers.used && {
      key: 'used' as const,
      kicker: 'Used tires',
      title: 'Affordable quality used tires',
      image: tireImage(9576099, 1200),
      points: ['A safe set without the new-tire price', 'Ask about available sizes and tread', 'Great for a quick replacement'],
      cta: 'Check used tire stock',
    },
  ].filter(Boolean) as Array<{ key: 'new' | 'used'; kicker: string; title: string; image: string; points: string[]; cta: string }>

  return (
    <section id="tires" className="relative scroll-mt-20 overflow-hidden bg-[#0e0e11] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-12 grid gap-6 md:grid-cols-2 md:items-end">
          <div>
            <Kicker>Tires</Kicker>
            <h2 className={`${heading} text-4xl md:text-6xl`}>
              <span className={chrome}>The right tire</span> <span className="text-[var(--brand)]">at the right price</span>
            </h2>
          </div>
          <p className="text-zinc-400 md:text-right">
            {offers.used
              ? `New or used, ${config.business.name} helps you find a set that fits your vehicle and your budget.`
              : `${config.business.name} helps you find a set that fits your vehicle and your budget.`}
          </p>
        </Reveal>
        <div className={`grid gap-4 ${panels.length > 1 ? 'md:grid-cols-2' : ''}`}>
          {panels.map((panel, index) => (
            <Reveal key={panel.key} delay={index * 0.1}>
              <div className="group relative flex h-full min-h-[460px] flex-col justify-end overflow-hidden border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={panel.image} alt={panel.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/75 to-black/10" />
                <div className="relative p-7 md:p-10">
                  <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--brand)]">{panel.kicker}</p>
                  <h3 className={`${heading} mt-3 text-3xl text-white md:text-4xl`}>{panel.title}</h3>
                  <ul className="mt-5 space-y-2.5">
                    {panel.points.map((point) => (
                      <li key={point} className="flex items-start gap-2.5 text-sm text-zinc-200">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
                        {point}
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => requestQuote(panel.key)} className={`${brandButton} mt-7 h-12 px-6 text-xs`}>
                    {panel.cta}
                    <ArrowRight className="h-4 w-4" strokeWidth={3} />
                  </button>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-8 flex flex-wrap items-center gap-2">
          <span className="mr-2 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500">Looking for</span>
          {TIRE_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => requestQuote('new', `Looking for ${type.toLowerCase()} tires`)}
              className="rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-[var(--brand)] hover:text-white"
            >
              {type}
            </button>
          ))}
        </Reveal>
      </div>
    </section>
  )
}

export function WheelGallery({ presentation }: SectionProps) {
  const { requestQuote } = useQuote()
  const [style, setStyle] = useState<WheelStyle | 'all'>('all')
  const items = useMemo(() => WHEEL_SHOWCASE.filter((item) => style === 'all' || item.style === style), [style])
  if (!presentation.offers.wheels) return null

  return (
    <section id="wheels" className="relative scroll-mt-20 bg-[#09090b] py-20 md:py-28">
      <div className="absolute inset-x-0 top-0 h-3 opacity-80">
        <div className={`h-full ${tread}`} />
      </div>
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <Kicker>Wheels & rims</Kicker>
            <h2 className={`${heading} text-4xl md:text-6xl`}>
              <span className={chrome}>Change the</span> <span className="text-[var(--brand)]">whole look</span>
            </h2>
            <p className="mt-4 max-w-xl text-zinc-400">Aftermarket wheels for cars, trucks and SUVs. Pick a style you like and ask for sizes, fitment and price.</p>
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
            {WHEEL_STYLES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStyle(item.id)}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wide transition ${style === item.id ? 'border-white bg-white text-black' : 'border-white/15 text-zinc-300 hover:border-white/40'}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </Reveal>
        <motion.div layout className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          <AnimatePresence mode="popLayout">
            {items.map((item) => (
              <motion.button
                layout
                key={item.id}
                type="button"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.25 }}
                onClick={() => requestQuote('wheels', `Interested in: ${item.name} · ${item.finish}`)}
                className="group relative aspect-[4/5] overflow-hidden border border-white/10 text-left"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={tireImage(item.id, 700)} alt={`${item.name} wheel, ${item.finish}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110" />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-3 md:p-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">{item.fits}</p>
                  <p className="mt-0.5 font-black uppercase italic leading-tight text-white md:text-lg">{item.name}</p>
                  <p className="text-xs text-zinc-300">{item.finish}</p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-[var(--brand)] md:mt-3">
                    <span className="md:hidden">Get price</span>
                    <span className="hidden md:inline">Price & availability</span>
                    <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" strokeWidth={3} />
                  </span>
                </div>
              </motion.button>
            ))}
          </AnimatePresence>
        </motion.div>
        <p className="mt-5 text-center text-xs text-zinc-500">Styles shown are examples. Ask about current inventory, sizes and finishes.</p>
      </div>
    </section>
  )
}

export function Packages({ presentation }: SectionProps) {
  const { requestQuote } = useQuote()
  if (!presentation.offers.packages) return null
  const steps = [
    { title: 'Pick your wheels', text: 'Choose a style, finish and size.' },
    { title: 'Match the tires', text: 'All-season, all-terrain or performance, sized to fit.' },
    { title: 'Mounted & balanced', text: 'Installed and ready to roll out the door.' },
  ]

  return (
    <section className="relative overflow-hidden bg-black">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={tireImage(31150024, 2000)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-60" />
      <div className="absolute inset-0 bg-gradient-to-r from-black via-black/85 to-black/20" />
      <div className="relative mx-auto max-w-7xl px-4 py-20 md:px-6 md:py-28">
        <Reveal className="max-w-2xl">
          <Kicker>Tire & wheel packages</Kicker>
          <h2 className={`${heading} text-4xl md:text-6xl`}>
            <span className={chrome}>One package.</span> <span className="text-[var(--brand)]">Ready to roll.</span>
          </h2>
          <p className="mt-4 text-zinc-300">Upgrading your truck, SUV or car? Get wheels and tires together, matched to your vehicle and installed in one visit.</p>
        </Reveal>
        <div className="mt-10 grid max-w-4xl gap-3 sm:grid-cols-3">
          {steps.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.08}>
              <div className="h-full border border-white/15 bg-black/50 p-5 backdrop-blur">
                <span className={`${heading} text-3xl text-[var(--brand)]`}>0{index + 1}</span>
                <p className="mt-3 font-black uppercase italic text-white">{step.title}</p>
                <p className="mt-1 text-sm text-zinc-400">{step.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={0.2}>
          <button type="button" onClick={() => requestQuote('packages')} className={`${brandButton} mt-8 h-14 px-7 text-sm`}>
            Build a package quote
            <ArrowRight className="h-4 w-4" strokeWidth={3} />
          </button>
        </Reveal>
      </div>
    </section>
  )
}

export function Services({ presentation }: SectionProps) {
  const { requestQuote } = useQuote()
  return (
    <section id="services" className="scroll-mt-20 bg-[#0e0e11] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-12 text-center">
          <Kicker center>Tire services</Kicker>
          <h2 className={`${heading} text-4xl md:text-6xl`}>
            <span className={chrome}>Everything your</span> <span className="text-[var(--brand)]">wheels need</span>
          </h2>
        </Reveal>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {presentation.services.map((service, index) => (
            <Reveal key={service.name} delay={(index % 3) * 0.06}>
              <button
                type="button"
                onClick={() => requestQuote(service.quote, service.name)}
                className="group flex h-full w-full overflow-hidden border border-white/10 bg-[#141418] text-left transition hover:border-[var(--brand)]/60"
              >
                <div className="relative w-28 shrink-0 overflow-hidden sm:w-36">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={service.image} alt={service.name} loading="lazy" className="h-full w-full object-cover opacity-85 transition duration-700 group-hover:scale-110 group-hover:opacity-100" />
                  <span className="absolute left-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand)]">
                    <TireIcon name={service.icon} className="h-4 w-4 text-white" />
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <h3 className="font-black uppercase italic leading-snug text-white">{service.name}</h3>
                  <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-zinc-400 sm:text-sm">{service.description}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-zinc-500 transition group-hover:text-[var(--brand)]">
                    Get a quote
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function WhyUs({ config, presentation }: SectionProps) {
  const { offers } = presentation
  const facts = [
    offers.used ? 'New and used tires in multiple sizes' : 'New tires in popular sizes',
    offers.wheels && 'Aftermarket wheels and rims in modern styles',
    offers.sameDay && 'Same-day installation options',
    presentation.openEveryDay ? 'Open 7 days a week' : presentation.hours && 'Convenient weekday and weekend hours',
    offers.brakes && 'Brake service while your wheels are off',
    'Straight answers on price before any work',
  ].filter(Boolean) as string[]

  return (
    <section className="bg-[#09090b] py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-2 lg:items-center lg:gap-16">
        <Reveal className="relative">
          <div className="relative aspect-[4/3] overflow-hidden border border-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={tireImage(3807167, 1200)} alt={`${config.business.name} tire shop`} loading="lazy" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
          </div>
          <div className="absolute -bottom-5 right-4 border border-white/15 bg-[#121215] px-5 py-4 shadow-2xl md:right-[-20px]">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Local tire shop</p>
            <p className="font-black uppercase italic text-white">{presentation.location}</p>
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <Kicker>Why {config.business.name}</Kicker>
          <h2 className={`${heading} text-4xl md:text-5xl`}>
            <span className={chrome}>Your local</span> <span className="text-[var(--brand)]">tire & wheel</span> <span className={chrome}>destination</span>
          </h2>
          <div className="mt-6 space-y-4 text-zinc-300">
            {presentation.about.map((paragraph) => <p key={paragraph.slice(0, 24)}>{paragraph}</p>)}
          </div>
          <ul className="mt-7 grid gap-2.5 sm:grid-cols-2">
            {facts.map((fact) => (
              <li key={fact} className="flex items-start gap-2.5 text-sm text-zinc-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
                {fact}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  )
}

export function Reviews({ config, presentation }: SectionProps) {
  const hasRating = Boolean(presentation.rating)
  const isPreview = config.mode !== 'production'
  const highlights = (config.content?.whyUsReasons || []).filter((item) => item.title?.trim()).slice(0, 4)
  const city = config.business.city?.trim().toLowerCase()
  const areas = (config.areasServed || []).filter((area) => area.trim() && area.trim().toLowerCase() !== city).slice(0, 10)
  return (
    <section id="reviews" className="scroll-mt-20 bg-[#0e0e11] py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <Reveal>
          <Kicker>Reviews</Kicker>
          <h2 className={`${heading} text-4xl md:text-6xl`}>
            <span className={chrome}>Drivers who</span> <span className="text-[var(--brand)]">roll with us</span>
          </h2>
          <div className="mt-8 border border-white/10 bg-[#141418] p-7">
            {hasRating ? (
              <div className="flex items-end gap-4">
                <span className={`${heading} text-7xl text-white`}>{presentation.rating!.toFixed(1)}</span>
                <div className="pb-1">
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star key={index} className="h-5 w-5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="mt-1 text-sm text-zinc-400">Google rating{presentation.reviewCount ? ` · ${presentation.reviewCount} reviews` : ''}</p>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} className="h-5 w-5 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="mt-3 text-zinc-300">See what local drivers say about us on Google, or share your own experience.</p>
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-2 [&>a]:whitespace-nowrap">
              {presentation.profileUrl && (
                <a href={presentation.profileUrl} target="_blank" rel="noopener noreferrer" className={`${ghostButton} h-11 px-5 text-xs`}>
                  Read reviews on Google
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
              {presentation.reviewUrl && (
                <a href={presentation.reviewUrl} target="_blank" rel="noopener noreferrer" className={`${brandButton} h-11 px-5 text-xs`}>
                  <Star className="h-4 w-4" strokeWidth={2.5} />
                  Leave a review
                </a>
              )}
            </div>
          </div>
        </Reveal>
        <div className="grid content-start gap-3">
          {presentation.reviews.length > 0 ? (
            presentation.reviews.slice(0, 4).map((review, index) => (
              <Reveal key={review.name + review.text.slice(0, 20)} delay={index * 0.06}>
                <figure className="border-l-4 border-[var(--brand)] bg-[#141418] p-6">
                  <div className="mb-3 flex">
                    {Array.from({ length: review.stars }).map((_, star) => (
                      <Star key={star} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <blockquote className="text-sm leading-relaxed text-zinc-200">&ldquo;{review.text}&rdquo;</blockquote>
                  <figcaption className="mt-3 text-xs font-bold uppercase tracking-wider text-zinc-500">
                    {review.name}
                    {review.source === 'google' ? ' · Google review' : ''}
                  </figcaption>
                </figure>
              </Reveal>
            ))
          ) : highlights.length > 0 ? (
            <Reveal>
              <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500">What drivers mention in reviews</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {highlights.map((item) => (
                  <div key={item.title} className="border-l-4 border-[var(--brand)] bg-[#141418] p-5">
                    <TireIcon name={item.icon || 'ThumbsUp'} className="h-5 w-5 text-[var(--brand)]" />
                    <p className="mt-3 font-black uppercase italic text-white">{item.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-400">{item.description}</p>
                  </div>
                ))}
              </div>
              {areas.length > 0 && (
                <>
                  <p className="mb-3 mt-7 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500">Drivers come in from</p>
                  <div className="flex flex-wrap gap-2">
                    {areas.map((area) => (
                      <span key={area} className="inline-flex items-center gap-1.5 border border-white/10 bg-[#141418] px-3 py-1.5 text-xs font-semibold text-zinc-300">
                        <MapPin className="h-3.5 w-3.5 text-[var(--brand)]" />
                        {area}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </Reveal>
          ) : (
            <Reveal>
              <div className="relative overflow-hidden border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={tireImage(6870311, 1200)} alt="" loading="lazy" className="h-[320px] w-full object-cover opacity-70" />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
                <p className={`${heading} absolute inset-x-0 bottom-0 p-6 text-2xl text-white md:text-3xl`}>
                  {isPreview ? 'Your Google reviews show up right here on the live site.' : 'Real reviews from local drivers, on Google.'}
                </p>
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  )
}

export function Visit({ config, presentation }: SectionProps) {
  const today = useOpenStatus(presentation.hours)
  const phone = config.business.phone
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${presentation.mapQuery}`
  const nearby = config.areasServed.filter((area) => area.toLowerCase() !== config.business.city.toLowerCase())

  return (
    <section id="visit" className="scroll-mt-20 bg-[#09090b] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10">
          <Kicker>Visit the shop</Kicker>
          <h2 className={`${heading} text-4xl md:text-6xl`}>
            <span className={chrome}>Tire shop in</span> <span className="text-[var(--brand)]">{presentation.location}</span>
          </h2>
          {nearby.length > 0 && (
            <p className="mt-4 max-w-2xl text-zinc-400">
              New and used tires, wheels and tire repair for drivers in {config.business.city}, {nearby.slice(0, -1).join(', ')}
              {nearby.length > 1 ? ' and ' : ''}
              {nearby[nearby.length - 1]}.
            </p>
          )}
        </Reveal>
        <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
          <Reveal>
            <div className="h-full border border-white/10 bg-[#121215] p-6 md:p-8">
              {config.business.address && (
                <p className="flex items-start gap-3 text-white">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand)]" />
                  <span className="font-semibold">{config.business.address}</span>
                </p>
              )}
              {phone && (
                <a href={`tel:${formatPhoneLink(phone)}`} className="mt-4 flex items-center gap-3 font-semibold text-white hover:text-[var(--brand)]">
                  <Phone className="h-5 w-5 text-[var(--brand)]" />
                  {formatPhoneDisplay(phone)}
                </a>
              )}
              {presentation.hours ? (
                <table className="mt-6 w-full text-sm">
                  <tbody>
                    {presentation.hours.map((row) => (
                      <tr key={row.day} className={`border-t border-white/5 ${today?.day === row.day ? 'text-white' : 'text-zinc-400'}`}>
                        <td className="py-2 font-semibold">
                          {row.label}
                          {today?.day === row.day && <span className="ml-2 rounded-full bg-[var(--brand)] px-2 py-0.5 text-[10px] font-bold uppercase text-white">Today</span>}
                        </td>
                        <td className="py-2 text-right">{row.hours}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : config.hours && (
                <p className="mt-6 flex items-start gap-3 text-sm text-zinc-300">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand)]" />
                  {config.hours}
                </p>
              )}
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                <a href={directions} target="_blank" rel="noopener noreferrer" className={`${brandButton} h-12 text-xs`}>
                  <Navigation className="h-4 w-4" />
                  Get directions
                </a>
                {phone && (
                  <a href={`tel:${formatPhoneLink(phone)}`} className={`${ghostButton} h-12 text-xs`}>
                    <Phone className="h-4 w-4" />
                    Call now
                  </a>
                )}
              </div>
              {config.areasServed.length > 0 && (
                <div className="mt-7 border-t border-white/10 pt-6">
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500">Serving</p>
                  <div className="flex flex-wrap gap-2">
                    {config.areasServed.map((area) => (
                      <span key={area} className="inline-flex items-center gap-1.5 border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-zinc-300">
                        <MapPin className="h-3 w-3 text-[var(--brand)]" />
                        {area}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="h-full min-h-[380px] overflow-hidden border border-white/10">
              <iframe
                title={`Map to ${config.business.name}`}
                src={`https://www.google.com/maps?q=${presentation.mapQuery}&output=embed`}
                loading="lazy"
                className="block h-full min-h-[380px] w-full grayscale invert-[0.9] hue-rotate-180"
              />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function FinalCta({ config, presentation }: SectionProps) {
  const { requestQuote } = useQuote()
  const phone = config.business.phone
  return (
    <section className="relative overflow-hidden bg-[var(--brand)] py-16 text-white md:py-20">
      <div className={`absolute inset-0 opacity-[0.12] ${tread}`} />
      <div className="relative mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 md:px-6 lg:flex-row lg:items-center">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.25em] text-white/70">Flat, worn or ready for an upgrade?</p>
          <h2 className={`${heading} mt-3 max-w-3xl text-4xl md:text-6xl`}>{presentation.slogan}</h2>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          {phone && (
            <a href={`tel:${formatPhoneLink(phone)}`} className="inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap bg-black px-7 text-sm font-black uppercase tracking-wider text-white transition hover:bg-zinc-800">
              <Phone className="h-4 w-4" />
              {formatPhoneDisplay(phone)}
            </a>
          )}
          <button type="button" onClick={() => requestQuote()} className="inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap border-2 border-white px-7 text-sm font-black uppercase tracking-wider transition hover:bg-white hover:text-black">
            Get a quote
            <ArrowRight className="h-4 w-4" strokeWidth={3} />
          </button>
        </div>
      </div>
    </section>
  )
}

export function Footer({ config, presentation }: SectionProps) {
  const phone = config.business.phone
  return (
    <footer className="bg-[#060607] pb-28 pt-14 text-sm text-zinc-500 md:pb-14">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:grid-cols-3 md:px-6">
        <div>
          <p className="text-base font-black uppercase italic tracking-wide text-white">{config.business.name}</p>
          <p className="mt-3 max-w-xs leading-relaxed">{presentation.slogan}</p>
        </div>
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-zinc-400">Services</p>
          <ul className="space-y-1.5">
            {presentation.services.slice(0, 8).map((service) => (
              <li key={service.name}>{service.name}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-zinc-400">Contact</p>
          {phone && (
            <a href={`tel:${formatPhoneLink(phone)}`} className="flex items-center gap-2 font-bold text-white hover:text-[var(--brand)]">
              <Phone className="h-4 w-4 text-[var(--brand)]" />
              {formatPhoneDisplay(phone)}
            </a>
          )}
          <p className="mt-2 flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
            {config.business.address || presentation.location}
          </p>
          {config.hours && (
            <p className="mt-2 flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
              {config.hours}
            </p>
          )}
        </div>
      </div>
      <div className="mx-auto mt-10 max-w-7xl border-t border-white/10 px-4 pt-6 text-xs md:px-6">
        © {new Date().getFullYear()} {config.business.name}. All rights reserved.
      </div>
    </footer>
  )
}
