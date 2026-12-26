'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MapPin,
  MessageSquareText,
  Phone,
  Quote,
  ScanLine,
  ShieldCheck,
  Star,
  Wrench,
} from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import type { AutoPresentation } from '@/lib/previews/auto-presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { Eyebrow, Reveal, ServiceIcon, scrollToBooking } from './shared'

interface SectionProps {
  config: PreviewConfig
  presentation: AutoPresentation
}

interface BookableProps extends SectionProps {
  onBook: (service: string) => void
}

export function TrustStrip({ presentation }: SectionProps) {
  const items = [
    { icon: ClipboardCheck, title: 'Estimate first', text: 'You approve before we start' },
    { icon: ScanLine, title: 'Real diagnostics', text: 'We find the cause, not guess' },
    { icon: MessageSquareText, title: 'Plain-English updates', text: 'Know what is urgent and what can wait' },
    presentation.rating
      ? { icon: Star, title: `${presentation.rating.toFixed(1)} on Google`, text: presentation.reviewCount ? `${presentation.reviewCount} reviews from local drivers` : 'Rated by local drivers' }
      : { icon: CalendarCheck, title: 'Request service', text: 'Send the vehicle details' },
  ]
  return (
    <section className="border-y border-white/10 bg-zinc-900 text-white">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-px bg-white/5 lg:grid-cols-4">
        {items.map((item) => (
          <div key={item.title} className="flex items-start gap-3 bg-zinc-900 px-4 py-5 md:px-6 md:py-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[rgba(var(--brand-rgb),0.15)]">
              <item.icon className="h-5 w-5 text-[var(--brand)]" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold md:text-base">{item.title}</p>
              <p className="mt-0.5 text-xs text-white/55 md:text-sm">{item.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function Services({ config, presentation, onBook }: BookableProps) {
  return (
    <section id="services" className="scroll-mt-20 bg-zinc-50 py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <Eyebrow>What we fix</Eyebrow>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-zinc-900 md:text-5xl">
              {config.content?.servicesHeadline || `${presentation.categoryLabel} services`}
            </h2>
            <p className="mt-4 text-lg text-zinc-600">
              {config.content?.servicesDescription || 'Pick a service to book it, or tell us what your car is doing and we will figure it out.'}
            </p>
          </div>
          <button
            type="button"
            onClick={scrollToBooking}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-bold text-zinc-900 transition hover:border-zinc-900 md:self-auto"
          >
            Not sure? Get it diagnosed
            <ArrowRight className="h-4 w-4" />
          </button>
        </Reveal>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {presentation.services.map((service, index) => (
            <Reveal key={service.name} delay={(index % 3) * 0.08}>
              <article className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200/80 transition duration-300 hover:-translate-y-1 hover:shadow-xl">
                <div className="relative aspect-[16/10] overflow-hidden bg-zinc-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={service.image}
                    alt={service.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/0" />
                  <span className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-xl bg-white/95 shadow-lg">
                    <ServiceIcon name={service.icon} className="h-5 w-5 text-[var(--brand)]" />
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-xl font-extrabold tracking-tight text-zinc-900">{service.name}</h3>
                  <p className="mt-2 flex-1 text-[15px] leading-relaxed text-zinc-600">{service.description}</p>
                  <button
                    type="button"
                    onClick={() => onBook(service.name)}
                    className="mt-5 inline-flex items-center gap-2 self-start text-sm font-bold text-[var(--brand)]"
                  >
                    Book this service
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

export function SymptomChecker({ config, presentation, onBook }: BookableProps) {
  const [active, setActive] = useState(0)
  if (!presentation.symptoms.length) return null
  const current = presentation.symptoms[Math.min(active, presentation.symptoms.length - 1)]
  const phone = config.business.phone

  return (
    <section id="diagnose" className="relative scroll-mt-20 overflow-hidden bg-zinc-950 py-20 text-white md:py-28">
      <div className="pointer-events-none absolute right-0 top-0 h-[500px] w-[500px] rounded-full bg-[var(--brand)] opacity-10 blur-[140px]" />
      <div className="relative mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="max-w-2xl">
          <Eyebrow dark>Quick check</Eyebrow>
          <h2 className="mt-3 text-3xl font-black tracking-tight md:text-5xl">What is your car doing?</h2>
          <p className="mt-4 text-lg text-white/65">Tap the symptom. We will show you what it usually means and what we check first.</p>
        </Reveal>

        <div className="mt-12 grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
          <div className="flex flex-wrap content-start gap-2.5">
            {presentation.symptoms.map((symptom, index) => (
              <button
                key={symptom.label}
                type="button"
                onClick={() => setActive(index)}
                className={`rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition md:text-base ${
                  index === active
                    ? 'border-[var(--brand)] bg-[var(--brand)] text-white shadow-lg shadow-black/40'
                    : 'border-white/15 bg-white/5 text-white/85 hover:border-white/35 hover:bg-white/10'
                }`}
              >
                {symptom.label}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={current.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.3 }}
              className="overflow-hidden rounded-3xl border border-white/10 bg-zinc-900"
            >
              <div className="relative h-52 md:h-64">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={current.service.image} alt={current.service.name} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 via-zinc-900/30 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5">
                  <p className="text-xs font-bold uppercase tracking-widest text-white/60">Most likely needs</p>
                  <p className="mt-1 flex items-center gap-2 text-2xl font-black">
                    <ServiceIcon name={current.service.icon} className="h-6 w-6 text-[var(--brand)]" />
                    {current.service.name}
                  </p>
                </div>
              </div>
              <div className="p-5 md:p-7">
                <p className="text-sm font-bold uppercase tracking-wide text-white/50">What we check first</p>
                <ul className="mt-3 space-y-2.5">
                  {current.service.checks.map((check) => (
                    <li key={check} className="flex items-start gap-3 text-[15px] text-white/85">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand)]" />
                      {check}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => onBook(current.service.name)}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 text-sm font-bold text-white transition hover:brightness-110"
                  >
                    Book a check
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  {phone && (
                    <a
                      href={`tel:${formatPhoneLink(phone)}`}
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/20 px-6 text-sm font-bold text-white transition hover:bg-white/10"
                    >
                      <Phone className="h-4 w-4" />
                      Ask a mechanic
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

export function Process() {
  const steps = [
    { icon: CalendarCheck, title: 'Book online or call', text: 'Pick a service or describe the problem. We confirm your time by text.' },
    { icon: ScanLine, title: 'We inspect & quote', text: 'We find the cause and send a clear estimate. Nothing starts until you approve.' },
    { icon: Wrench, title: 'Fixed, you drive away', text: 'We do the work, walk you through it, and get you back on the road.' },
  ]
  return (
    <section className="bg-white py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-3 text-3xl font-black tracking-tight text-zinc-900 md:text-5xl">No surprises. Ever.</h2>
        </Reveal>
        <div className="relative mt-14 grid gap-6 md:grid-cols-3">
          <div className="absolute left-[16%] right-[16%] top-10 hidden h-[2px] bg-gradient-to-r from-transparent via-zinc-200 to-transparent md:block" />
          {steps.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.1} className="relative text-center">
              <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-zinc-950 shadow-xl shadow-zinc-950/20">
                <step.icon className="h-8 w-8 text-white" />
                <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--brand)] text-xs font-black text-white ring-4 ring-white">
                  {index + 1}
                </span>
              </div>
              <h3 className="mt-6 text-xl font-extrabold text-zinc-900">{step.title}</h3>
              <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-zinc-600">{step.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function WhyUs({ config, presentation }: SectionProps) {
  const icons = [ClipboardCheck, ScanLine, ShieldCheck, CalendarCheck]
  return (
    <section id="about" className="bg-zinc-50 py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 md:px-6 lg:grid-cols-2 lg:gap-16">
        <Reveal className="relative">
          <div className="overflow-hidden rounded-3xl shadow-2xl shadow-zinc-900/20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={presentation.aboutImage} alt={`${config.business.name} shop`} loading="lazy" className="aspect-[4/5] w-full object-cover sm:aspect-[4/3] lg:aspect-[4/5]" />
          </div>
          <div className="absolute -bottom-6 left-4 right-4 rounded-2xl bg-white p-4 shadow-xl ring-1 ring-zinc-100 sm:left-auto sm:right-6 sm:w-72">
            {presentation.rating ? (
              <div className="flex items-center gap-3">
                <span className="text-3xl font-black text-zinc-900">{presentation.rating.toFixed(1)}</span>
                <div>
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star key={index} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-xs text-zinc-500">Google rating{presentation.reviewCount ? ` · ${presentation.reviewCount} reviews` : ''}</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[rgba(var(--brand-rgb),0.12)]">
                  <BadgeCheck className="h-6 w-6 text-[var(--brand)]" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-zinc-900">Estimate request</p>
                  <p className="text-xs text-zinc-500">You approve every repair</p>
                </div>
              </div>
            )}
          </div>
        </Reveal>

        <div className="pt-6 lg:pt-0">
          <Reveal>
            <Eyebrow>About {config.business.name}</Eyebrow>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-zinc-900 md:text-5xl">
              {config.content?.whyUsHeadline || 'Straight answers. Fair prices. Work done right.'}
            </h2>
            <div className="mt-5 space-y-4 text-lg leading-relaxed text-zinc-600">
              {presentation.about.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </Reveal>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {presentation.reasons.map((reason, index) => {
              const Icon = icons[index % icons.length]
              return (
                <Reveal key={reason.title} delay={index * 0.06}>
                  <div className="h-full rounded-2xl bg-white p-5 ring-1 ring-zinc-200/80">
                    <Icon className="h-6 w-6 text-[var(--brand)]" />
                    <h3 className="mt-3 font-extrabold text-zinc-900">{reason.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{reason.description}</p>
                  </div>
                </Reveal>
              )
            })}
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
      <section id="reviews" className="scroll-mt-20 bg-zinc-950 py-16 text-white md:py-24">
        <div className="mx-auto max-w-3xl px-4 text-center md:px-6">
          <Eyebrow dark>Reviews</Eyebrow>
          <h2 className="mt-3 text-3xl font-black tracking-tight md:text-5xl">Find {config.business.name} on Google</h2>
          <p className="mt-4 text-lg text-white/65">Verified Google reviews show up here on the live site. This preview does not invent customer quotes.</p>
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
  return (
    <section id="reviews" className="scroll-mt-20 bg-zinc-950 py-20 text-white md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <Eyebrow dark>Reviews</Eyebrow>
            <h2 className="mt-3 text-3xl font-black tracking-tight md:text-5xl">What customers said on Google</h2>
          </div>
          {presentation.rating && (
            <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 px-5 py-4">
              <span className="text-4xl font-black">{presentation.rating.toFixed(1)}</span>
              <div>
                <div className="flex">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} className="h-4 w-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="mt-1 text-xs text-white/60">
                  Google{presentation.reviewCount ? ` · ${presentation.reviewCount} reviews` : ''}
                </p>
              </div>
            </div>
          )}
        </Reveal>
        <div
          className={`mt-12 grid gap-5 ${
            presentation.reviews.length >= 3 ? 'md:grid-cols-3' : presentation.reviews.length === 2 ? 'md:grid-cols-2' : 'max-w-2xl'
          }`}
        >
          {presentation.reviews.slice(0, 3).map((review, index) => (
            <Reveal key={`${review.name}-${index}`} delay={index * 0.08}>
              <figure className="flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                <Quote className="h-7 w-7 text-[var(--brand)]" />
                <div className="mt-4 flex">
                  {Array.from({ length: Math.round(review.stars || 5) }).map((_, star) => (
                    <Star key={star} className="h-4 w-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <blockquote className="mt-3 flex-1 text-[15px] leading-relaxed text-white/85">{review.text}</blockquote>
                <figcaption className="mt-6 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <span className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-sm font-bold">
                      {review.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}
                    </span>
                    <span>
                      <span className="block text-sm font-bold">{review.name}</span>
                      {review.service && <span className="block text-xs text-white/50">{review.service}</span>}
                    </span>
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/60">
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

export function Visit({ config }: SectionProps) {
  const phone = config.business.phone
  const cityState = [config.business.city, config.business.state].filter(Boolean).join(', ')
  const address = config.business.address?.trim()
  const location = address
    ? config.business.city && !address.toLowerCase().includes(config.business.city.toLowerCase())
      ? `${address}, ${cityState}`
      : address
    : cityState
  const mapQuery = encodeURIComponent(`${config.business.name} ${location}`)
  return (
    <section id="visit" className="scroll-mt-20 bg-white py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <Reveal>
          <Eyebrow>Visit the shop</Eyebrow>
          <h2 className="mt-3 text-3xl font-black tracking-tight text-zinc-900 md:text-5xl">Come see us</h2>
          <div className="mt-8 space-y-3">
            {phone && (
              <a href={`tel:${formatPhoneLink(phone)}`} className="flex items-center gap-4 rounded-2xl bg-zinc-50 p-4 ring-1 ring-zinc-200/80 transition hover:ring-zinc-400">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand)]">
                  <Phone className="h-5 w-5 text-white" />
                </span>
                <span>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">Call or text</span>
                  <span className="block text-lg font-extrabold text-zinc-900">{formatPhoneDisplay(phone)}</span>
                </span>
              </a>
            )}
            {location && (
              <div className="flex items-center gap-4 rounded-2xl bg-zinc-50 p-4 ring-1 ring-zinc-200/80">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900">
                  <MapPin className="h-5 w-5 text-white" />
                </span>
                <span>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">Location</span>
                  <span className="block font-bold text-zinc-900">{location}</span>
                </span>
              </div>
            )}
            {config.hours && (
              <div className="flex items-center gap-4 rounded-2xl bg-zinc-50 p-4 ring-1 ring-zinc-200/80">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900">
                  <Clock className="h-5 w-5 text-white" />
                </span>
                <span>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">Hours</span>
                  <span className="block font-bold text-zinc-900">{config.hours}</span>
                </span>
              </div>
            )}
          </div>
          {config.areasServed.length > 0 && (
            <div className="mt-8">
              <p className="text-sm font-bold uppercase tracking-wide text-zinc-500">Serving drivers from</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {config.areasServed.map((area) => (
                  <span key={area} className="rounded-full border border-zinc-200 px-3.5 py-1.5 text-sm font-semibold text-zinc-700">
                    {area}
                  </span>
                ))}
              </div>
            </div>
          )}
        </Reveal>
        <Reveal delay={0.1}>
          <div className="h-[340px] overflow-hidden rounded-3xl bg-zinc-100 ring-1 ring-zinc-200 md:h-full md:min-h-[460px]">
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
    <section className="relative overflow-hidden bg-zinc-950 py-24 text-white md:py-32">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={presentation.ctaImage} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-35" />
      <div className="absolute inset-0 bg-gradient-to-br from-zinc-950 via-zinc-950/80 to-[rgba(var(--brand-rgb),0.45)]" />
      <Reveal className="relative mx-auto max-w-3xl px-4 text-center">
        <h2 className="text-4xl font-black tracking-tight md:text-6xl">Car acting up? Let&apos;s get it fixed.</h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-white/75">Book online in about a minute, or call and talk to the shop directly.</p>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={scrollToBooking}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-8 text-base font-bold text-white shadow-xl shadow-black/40 transition hover:brightness-110"
          >
            <CalendarCheck className="h-5 w-5" />
            Book my appointment
          </button>
          {phone && (
            <a
              href={`tel:${formatPhoneLink(phone)}`}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-white px-8 text-base font-bold text-zinc-900 transition hover:bg-zinc-100"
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
    <footer className="bg-black pb-32 pt-14 text-white/60 md:pb-14">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 md:flex-row md:items-start md:justify-between md:px-6">
        <div className="max-w-sm">
          <p className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Wrench className="h-5 w-5 text-[var(--brand)]" />
            {config.business.name}
          </p>
          <p className="mt-3 text-sm leading-relaxed">
            {config.content?.footerTagline || `${presentation.categoryLabel}${config.business.city ? ` in ${config.business.city}` : ''}. Clear estimates, honest work.`}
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
            <p className="font-bold text-white">Shop</p>
            <a href="#about" className="block hover:text-white">About</a>
            <a href="#reviews" className="block hover:text-white">Reviews</a>
            <a href="#visit" className="block hover:text-white">Location & hours</a>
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
