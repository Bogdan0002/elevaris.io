'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, BadgeCheck, CheckCircle2, Clock, MapPin, MoveHorizontal, Phone, Quote, Sparkles, Star } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import type { CleanPresentation } from '@/lib/previews/clean-presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { CleanIcon, Eyebrow, Reveal, scrollToQuote } from './shared'

interface SectionProps {
  config: PreviewConfig
  presentation: CleanPresentation
}

interface BookableProps extends SectionProps {
  onBook: (service: string) => void
}

const BRAND_SHADOW = 'shadow-[0_14px_34px_-10px_rgba(var(--brand-rgb),0.55)]'

export function PromiseStrip({ presentation }: SectionProps) {
  const items = [
    ...presentation.promises,
    presentation.rating
      ? { icon: 'Star', title: `${presentation.rating.toFixed(1)} on Google`, text: presentation.reviewCount ? `${presentation.reviewCount} ${presentation.reviewCount === 1 ? 'Google review' : 'Google reviews'}` : 'Rated by local customers' }
      : { icon: 'CalendarCheck', title: 'Request a quote', text: 'Call or send the job details' },
  ]
  return (
    <section className="relative z-10 bg-white pb-6">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 md:px-6 lg:grid-cols-4 lg:gap-4">
        {items.map((item) => (
          <div key={item.title} className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100 md:p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
              {item.icon === 'Star' ? <Star className="h-5 w-5 fill-amber-400 text-amber-400" /> : <CleanIcon name={item.icon} className="h-5 w-5 text-[var(--brand)]" />}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-slate-900 md:text-base">{item.title}</p>
              <p className="mt-0.5 text-xs text-slate-500 md:text-sm">{item.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function Services({ config, presentation, onBook }: BookableProps) {
  const cols = presentation.services.length === 1 ? 'max-w-xl' : presentation.services.length === 2 || presentation.services.length === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'
  return (
    <section id="services" className="scroll-mt-20 bg-white py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-12 max-w-2xl">
          <Eyebrow>Our services</Eyebrow>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 md:text-5xl">
            {config.content?.servicesHeadline || `${presentation.categoryLabel}, done right`}
          </h2>
          <p className="mt-4 text-lg text-slate-600">
            {config.content?.servicesDescription || 'Pick a service to get a quote, or tell us what you need and we will recommend the right fit.'}
          </p>
        </Reveal>

        <div className={`grid gap-6 ${cols}`}>
          {presentation.services.map((service, index) => (
            <Reveal key={`${service.name}-${index}`} delay={(index % 3) * 0.08}>
              <article className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-[0_10px_40px_-12px_rgba(15,23,42,0.18)] ring-1 ring-slate-100 transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_-16px_rgba(15,23,42,0.28)]">
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={service.image} alt={service.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  <span className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 shadow-lg">
                    <CleanIcon name={service.icon} className="h-5 w-5 text-[var(--brand)]" />
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-xl font-extrabold tracking-tight text-slate-900">{service.name}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{service.description}</p>
                  <ul className="mt-4 flex-1 space-y-2">
                    {service.includes.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => onBook(service.name)}
                    className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[rgba(var(--brand-rgb),0.08)] px-4 py-3 text-sm font-bold text-[var(--brand)] transition hover:bg-[var(--brand)] hover:text-white"
                  >
                    {presentation.visit === 'shop' ? 'Ask about this' : 'Get a free quote'}
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                  </button>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function IssuePicker({ config, presentation, onBook }: BookableProps) {
  const [active, setActive] = useState(0)
  if (presentation.issues.length < 2) return null
  const current = presentation.issues[Math.min(active, presentation.issues.length - 1)]
  const phone = config.business.phone

  return (
    <section id="help" className="relative scroll-mt-20 overflow-hidden bg-slate-50 py-20 md:py-28">
      <div className="pointer-events-none absolute -right-32 top-10 h-[420px] w-[420px] rounded-full bg-[var(--brand)] opacity-[0.07] blur-[100px]" />
      <div className="relative mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="max-w-2xl">
          <Eyebrow>Quick match</Eyebrow>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 md:text-5xl">What do you need help with?</h2>
          <p className="mt-4 text-lg text-slate-600">Tap what sounds like you. We will show you the right service and exactly how we handle it.</p>
        </Reveal>

        <div className="mt-12 grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
          <div className="flex flex-wrap content-start gap-2.5">
            {presentation.issues.map((issue, index) => (
              <button
                key={issue.label}
                type="button"
                onClick={() => setActive(index)}
                className={`rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition md:text-base ${
                  index === active
                    ? `border-[var(--brand)] bg-[var(--brand)] text-white ${BRAND_SHADOW}`
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:shadow-sm'
                }`}
              >
                {issue.label}
              </button>
            ))}
          </div>

          <AnimatePresence>
            <motion.div
              key={current.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.3 }}
              className="overflow-hidden rounded-[1.75rem] bg-white shadow-[0_20px_60px_-20px_rgba(15,23,42,0.25)] ring-1 ring-slate-100"
            >
              <div className="relative h-52 md:h-64">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={current.service.image} alt={current.service.name} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/10 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 text-white">
                  <p className="text-xs font-bold uppercase tracking-widest text-white/70">Best fit</p>
                  <p className="mt-1 flex items-center gap-2 text-2xl font-black">
                    <CleanIcon name={current.service.icon} className="h-6 w-6" />
                    {current.service.name}
                  </p>
                </div>
              </div>
              <div className="p-5 md:p-7">
                <p className="text-sm font-bold uppercase tracking-wide text-slate-400">How we handle it</p>
                <ul className="mt-3 space-y-2.5">
                  {current.service.includes.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-[15px] text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand)]" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => onBook(current.service.name)}
                    className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 text-sm font-bold text-white transition hover:brightness-110 ${BRAND_SHADOW}`}
                  >
                    {presentation.wizard.cta}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  {phone && (
                    <a
                      href={`tel:${formatPhoneLink(phone)}`}
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-6 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
                    >
                      <Phone className="h-4 w-4" />
                      Ask a question
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}

export function BeforeAfter({ presentation }: SectionProps) {
  const [position, setPosition] = useState(50)
  const pair = presentation.beforeAfter
  if (!pair) return null

  return (
    <section className="relative overflow-hidden bg-slate-950 py-20 text-white md:py-28">
      <div className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[var(--brand)] opacity-20 blur-[140px]" />
      <div className="relative mx-auto max-w-6xl px-4 md:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow dark>The difference</Eyebrow>
          <h2 className="mt-4 text-3xl font-black tracking-tight md:text-5xl">See it for yourself</h2>
          <p className="mt-4 text-lg text-white/65">Drag the slider to compare before and after.</p>
        </Reveal>
        <Reveal delay={0.1} className="mt-12">
          <div className="relative aspect-[4/3] select-none overflow-hidden rounded-[1.75rem] ring-1 ring-white/10 sm:aspect-[16/9]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pair.after} alt="After cleaning" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
            <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pair.before}
                alt="Before cleaning"
                className="absolute inset-0 h-full w-full object-cover"
                style={pair.genuine ? undefined : { filter: 'grayscale(0.5) sepia(0.5) brightness(0.62) contrast(0.85) saturate(0.75) blur(0.6px)' }}
                draggable={false}
              />
              {!pair.genuine && (
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_40%,rgba(92,64,28,0.35),transparent_45%),radial-gradient(circle_at_70%_70%,rgba(60,48,30,0.4),transparent_50%)] mix-blend-multiply" />
              )}
            </div>
            <div className="pointer-events-none absolute inset-y-0" style={{ left: `${position}%` }}>
              <div className="absolute inset-y-0 -ml-px w-0.5 bg-white shadow-[0_0_20px_rgba(0,0,0,0.5)]" />
              <div className="absolute top-1/2 -ml-6 -mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-white text-slate-900 shadow-xl">
                <MoveHorizontal className="h-5 w-5" />
              </div>
            </div>
            <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-slate-950/70 px-3 py-1 text-xs font-bold uppercase tracking-wide backdrop-blur">Before</span>
            <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-wide text-slate-900">After</span>
            <input
              type="range"
              min={0}
              max={100}
              value={position}
              onChange={(event) => setPosition(Number(event.target.value))}
              aria-label="Compare before and after"
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>
          {!pair.genuine && (
            <p className="mt-4 text-center text-sm text-white/45">Example for this preview. Your real before-and-after photos go here.</p>
          )}
        </Reveal>
      </div>
    </section>
  )
}

export function Process({ presentation }: SectionProps) {
  return (
    <section className="bg-white py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 md:text-5xl">Simple from start to finish</h2>
        </Reveal>
        <div className="relative mt-14 grid gap-6 md:grid-cols-3">
          <div className="absolute left-[16%] right-[16%] top-10 hidden h-[2px] bg-gradient-to-r from-transparent via-[rgba(var(--brand-rgb),0.3)] to-transparent md:block" />
          {presentation.steps.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.1} className="relative text-center">
              <div className={`relative mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--brand)] text-3xl font-black text-white ${BRAND_SHADOW}`}>
                {index + 1}
              </div>
              <h3 className="mt-6 text-xl font-extrabold text-slate-900">{step.title}</h3>
              <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-slate-600">{step.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function About({ config, presentation }: SectionProps) {
  return (
    <section id="about" className="bg-slate-50 py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 md:px-6 lg:grid-cols-2 lg:gap-16">
        <Reveal className="relative">
          <div className="overflow-hidden rounded-[2rem] shadow-2xl shadow-slate-900/15">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={presentation.aboutImage} alt={config.business.name} loading="lazy" className="aspect-[4/5] w-full object-cover sm:aspect-[4/3] lg:aspect-[4/5]" />
          </div>
          <div className="absolute -bottom-6 left-4 right-4 rounded-2xl bg-white p-4 shadow-xl ring-1 ring-slate-100 sm:left-auto sm:right-6 sm:w-72">
            {presentation.rating ? (
              <div className="flex items-center gap-3">
                <span className="text-3xl font-black text-slate-900">{presentation.rating.toFixed(1)}</span>
                <div>
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star key={index} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-xs text-slate-500">Google rating{presentation.reviewCount ? ` · ${presentation.reviewCount} ${presentation.reviewCount === 1 ? 'review' : 'reviews'}` : ''}</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[rgba(var(--brand-rgb),0.1)]">
                  <BadgeCheck className="h-6 w-6 text-[var(--brand)]" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-slate-900">{presentation.promises[0]?.title}</p>
                  <p className="text-xs text-slate-500">{presentation.promises[0]?.text}</p>
                </div>
              </div>
            )}
          </div>
        </Reveal>

        <div className="pt-6 lg:pt-0">
          <Reveal>
            <Eyebrow>About {config.business.name}</Eyebrow>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 md:text-5xl">
              {config.content?.whyUsHeadline || (presentation.visit === 'shop' ? 'Your friendly neighborhood spot' : 'Local, reliable, and careful')}
            </h2>
            <div className="mt-5 space-y-4 text-lg leading-relaxed text-slate-600">
              {presentation.about.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </Reveal>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {presentation.reasons.map((reason, index) => (
              <Reveal key={reason.title} delay={index * 0.06}>
                <div className="h-full rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[rgba(var(--brand-rgb),0.1)]">
                    <CheckCircle2 className="h-5 w-5 text-[var(--brand)]" />
                  </span>
                  <h3 className="mt-3 font-extrabold text-slate-900">{reason.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{reason.description}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export function Reviews({ config, presentation }: SectionProps) {
  if (!presentation.reviewsAreGenuine) {
    const reviewUrl = config.placeId ? `https://search.google.com/local/reviews?placeid=${encodeURIComponent(config.placeId)}` : undefined
    return (
      <section id="reviews" className="scroll-mt-20 bg-white py-16 md:py-24">
        <div className="mx-auto max-w-3xl px-4 text-center md:px-6">
          <Eyebrow>Reviews</Eyebrow>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 md:text-5xl">Find {config.business.name} on Google</h2>
          <p className="mt-4 text-lg text-slate-600">Verified Google reviews show up here on the live site. This preview does not invent customer quotes.</p>
          {reviewUrl && (
            <a href={reviewUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex h-12 items-center justify-center rounded-xl bg-[var(--brand)] px-5 text-sm font-bold text-white">
              Read reviews on Google
            </a>
          )}
        </div>
      </section>
    )
  }
  const genuine = presentation.reviewsAreGenuine
  const count = Math.min(presentation.reviews.length, 3)
  return (
    <section id="reviews" className="scroll-mt-20 bg-white py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <Eyebrow>Reviews</Eyebrow>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 md:text-5xl">What customers said on Google</h2>
          </div>
          {presentation.rating && (
            <div className="flex items-center gap-4 rounded-2xl bg-slate-50 px-5 py-4 ring-1 ring-slate-100">
              <span className="text-4xl font-black text-slate-900">{presentation.rating.toFixed(1)}</span>
              <div>
                <div className="flex">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} className="h-4 w-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-500">Google{presentation.reviewCount ? ` · ${presentation.reviewCount} ${presentation.reviewCount === 1 ? 'review' : 'reviews'}` : ''}</p>
              </div>
            </div>
          )}
        </Reveal>
        <div className={`mt-12 grid gap-5 ${count >= 3 ? 'md:grid-cols-3' : count === 2 ? 'md:grid-cols-2' : 'max-w-2xl'}`}>
          {presentation.reviews.slice(0, 3).map((review, index) => (
            <Reveal key={`${review.name}-${index}`} delay={index * 0.08}>
              <figure className="flex h-full flex-col rounded-[1.5rem] bg-slate-50 p-6 ring-1 ring-slate-100">
                <div className="flex items-center justify-between">
                  <div className="flex">
                    {Array.from({ length: Math.round(review.stars || 5) }).map((_, star) => (
                      <Star key={star} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <Quote className="h-6 w-6 text-[rgba(var(--brand-rgb),0.35)]" />
                </div>
                <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-slate-700">{review.text}</blockquote>
                <figcaption className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200/70 pt-4">
                  <span className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand)] text-sm font-bold text-white">
                      {review.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-slate-900">{review.name}</span>
                      {review.service && <span className="block text-xs text-slate-500">{review.service}</span>}
                    </span>
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200">
                    {genuine ? 'Google review' : 'Example'}
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Area({ config, presentation }: SectionProps) {
  const phone = config.business.phone
  const cityState = [config.business.city, config.business.state].filter(Boolean).join(', ')
  const address = config.business.address?.trim()
  const location = address
    ? config.business.city && !address.toLowerCase().includes(config.business.city.toLowerCase())
      ? `${address}, ${cityState}`
      : address
    : cityState
  const shop = presentation.visit === 'shop'
  const mapTarget = address ? location : shop ? `${config.business.name} ${cityState}` : cityState
  const mapQuery = encodeURIComponent(mapTarget.trim() || config.business.name)

  return (
    <section id="area" className="scroll-mt-20 bg-slate-50 py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <Reveal>
          <Eyebrow>{shop ? 'Visit us' : 'Service area'}</Eyebrow>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 md:text-5xl">
            {shop ? 'Come see us' : `Proudly serving ${config.business.city || 'your area'}`}
          </h2>
          <div className="mt-8 space-y-3">
            {phone && (
              <a href={`tel:${formatPhoneLink(phone)}`} className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100 transition hover:ring-slate-300">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand)]">
                  <Phone className="h-5 w-5 text-white" />
                </span>
                <span>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Call or text</span>
                  <span className="block text-lg font-extrabold text-slate-900">{formatPhoneDisplay(phone)}</span>
                </span>
              </a>
            )}
            {location && (
              <div className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900">
                  <MapPin className="h-5 w-5 text-white" />
                </span>
                <span>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{shop || address ? 'Location' : 'Based in'}</span>
                  <span className="block font-bold text-slate-900">{location}</span>
                </span>
              </div>
            )}
            {config.hours && (
              <div className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900">
                  <Clock className="h-5 w-5 text-white" />
                </span>
                <span>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Hours</span>
                  <span className="block font-bold text-slate-900">{config.hours}</span>
                </span>
              </div>
            )}
          </div>
          {config.areasServed.length > 0 && (
            <div className="mt-8">
              <p className="text-sm font-bold uppercase tracking-wide text-slate-500">{shop ? 'Customers come from' : 'Areas we serve'}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {config.areasServed.map((area) => (
                  <span key={area} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200">
                    <MapPin className="h-3.5 w-3.5 text-[var(--brand)]" />
                    {area}
                  </span>
                ))}
              </div>
            </div>
          )}
        </Reveal>
        <Reveal delay={0.1}>
          <div className="h-[340px] overflow-hidden rounded-[1.75rem] bg-slate-100 shadow-xl shadow-slate-900/10 ring-1 ring-slate-200 md:h-full md:min-h-[460px]">
            <iframe
              title={`${config.business.name} map`}
              src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-full w-full border-0"
            />
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export function FinalCta({ config, presentation }: SectionProps) {
  const phone = config.business.phone
  return (
    <section className="relative overflow-hidden bg-[var(--brand)] py-24 text-white md:py-32">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={presentation.ctaImage} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-luminosity" />
      <div className="absolute inset-0 bg-gradient-to-br from-[rgba(var(--brand-rgb),0.92)] via-[rgba(var(--brand-rgb),0.85)] to-slate-950/80" />
      <Reveal className="relative mx-auto max-w-3xl px-4 text-center">
        <Sparkles className="mx-auto h-10 w-10 text-white/80" />
        <h2 className="mt-5 text-4xl font-black tracking-tight md:text-6xl">{presentation.finalHeadline}</h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-white/85">
          {presentation.visit === 'shop' ? 'Stop by, or send a request and wait for a reply.' : 'Send the job details, or call and talk with the business directly.'}
        </p>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={scrollToQuote}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-white px-8 text-base font-bold text-slate-900 shadow-xl shadow-black/20 transition hover:bg-slate-50"
          >
            {presentation.wizard.cta}
            <ArrowRight className="h-5 w-5" />
          </button>
          {phone && (
            <a
              href={`tel:${formatPhoneLink(phone)}`}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl border border-white/40 px-8 text-base font-bold text-white transition hover:bg-white/10"
            >
              <Phone className="h-5 w-5" />
              {formatPhoneDisplay(phone)}
            </a>
          )}
        </div>
      </Reveal>
    </section>
  )
}

export function Footer({ config, presentation }: SectionProps) {
  return (
    <footer className="bg-slate-950 pb-32 pt-14 text-white/60 md:pb-14">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 md:flex-row md:items-start md:justify-between md:px-6">
        <div className="max-w-sm">
          <p className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Sparkles className="h-5 w-5 text-[var(--brand)]" />
            {config.business.name}
          </p>
          <p className="mt-3 text-sm leading-relaxed">
            {config.content?.footerTagline || `${presentation.categoryLabel}${config.business.city ? ` in ${config.business.city}` : ''}. Free quotes, careful work.`}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
          <div className="space-y-2">
            <p className="font-bold text-white">Services</p>
            {presentation.services.slice(0, 4).map((service) => (
              <a key={service.name} href="#services" className="block hover:text-white">{service.name}</a>
            ))}
          </div>
          <div className="space-y-2">
            <p className="font-bold text-white">Company</p>
            <a href="#about" className="block hover:text-white">About</a>
            <a href="#reviews" className="block hover:text-white">Reviews</a>
            <a href="#area" className="block hover:text-white">{presentation.visit === 'shop' ? 'Location & hours' : 'Service area'}</a>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-white">Contact</p>
            {config.business.phone && (
              <a href={`tel:${formatPhoneLink(config.business.phone)}`} className="block hover:text-white">
                {formatPhoneDisplay(config.business.phone)}
              </a>
            )}
            {config.business.email && <a href={`mailto:${config.business.email}`} className="block hover:text-white">{config.business.email}</a>}
          </div>
        </div>
      </div>
      <div className="mx-auto mt-10 max-w-7xl border-t border-white/10 px-4 pt-6 text-xs md:px-6">
        © {new Date().getFullYear()} {config.business.name}. All rights reserved.
      </div>
    </footer>
  )
}
