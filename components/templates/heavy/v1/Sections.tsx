'use client'

import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  MessageSquareQuote,
  Phone,
  Search,
  Star,
  Timer,
  Truck,
  Warehouse,
  Wrench,
} from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import { HEAVY_EQUIPMENT_TYPES, heavyImage, type HeavyPresentation } from '@/lib/previews/heavy-presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { HeavyIcon, Kicker, Reveal, hazardStripe, scrollToRequest } from './shared'

interface SectionProps {
  config: PreviewConfig
  presentation: HeavyPresentation
}

const THEME_ICONS = [Wrench, Search, BadgeCheck, ClipboardCheck, Truck]

export function ProofStrip({ presentation }: SectionProps) {
  const items = [
    presentation.rating && { icon: Star, value: presentation.rating.toFixed(1), label: 'Google rating' },
    presentation.reviewCount && { icon: MessageSquareQuote, value: String(presentation.reviewCount), label: 'Google reviews' },
    ...presentation.badges.map((badge) => ({ icon: Award, value: badge.label, label: badge.description })),
    presentation.hasMobile && { icon: Truck, value: 'Mobile', label: 'On-site repairs' },
    { icon: ClipboardCheck, value: 'Quote', label: 'Repair request' },
  ].filter(Boolean) as Array<{ icon: typeof Star; value: string; label: string }>

  return (
    <section className="bg-[var(--brand)] text-black">
      <div className="mx-auto grid max-w-7xl grid-cols-2 md:grid-cols-5">
        {items.slice(0, 5).map((item, index) => (
          <div key={item.label} className={`flex items-center gap-3 px-4 py-5 md:justify-center md:px-6 md:py-7 ${index > 0 ? 'md:border-l md:border-black/15' : ''} ${index === 4 ? 'col-span-2 justify-center border-t border-black/15 md:col-span-1 md:border-t-0' : ''}`}>
            <item.icon className="h-6 w-6 shrink-0" strokeWidth={2.5} />
            <div>
              <p className="text-xl font-black uppercase leading-none md:text-2xl">{item.value}</p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-black/70">{item.label}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function Services({ config, presentation }: SectionProps) {
  const featured = presentation.services.slice(0, 3)
  const rest = presentation.services.slice(3)

  return (
    <section id="services" className="scroll-mt-20 bg-[#0b0b0c] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <Kicker>What we fix</Kicker>
            <h2 className="max-w-2xl text-4xl font-black uppercase leading-[0.95] tracking-tight text-white md:text-6xl">
              Built for the <span className="text-[var(--brand)]">hardest working</span> machines
            </h2>
          </div>
          <p className="max-w-md text-zinc-400">
            From diesel engines to hydraulics, in the shop or out in the field. Send the machine details for a quote.
          </p>
        </Reveal>

        <div className="grid gap-4 lg:grid-cols-3">
          {featured.map((service, index) => (
            <Reveal key={service.name} delay={index * 0.08}>
              <button
                type="button"
                onClick={scrollToRequest}
                className="group relative block h-[420px] w-full overflow-hidden text-left md:h-[480px]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={service.image} alt={service.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/10" />
                <span className="absolute left-0 top-0 bg-[var(--brand)] px-3 py-1.5 text-xs font-black text-black">0{index + 1}</span>
                <div className="absolute inset-x-0 bottom-0 p-6 md:p-7">
                  <span className="mb-4 flex h-12 w-12 items-center justify-center border border-[var(--brand)]/50 bg-black/50 backdrop-blur">
                    <HeavyIcon name={service.icon} className="h-6 w-6 text-[var(--brand)]" />
                  </span>
                  <h3 className="text-2xl font-black uppercase leading-tight text-white">{service.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-300">{service.description}</p>
                  <span className="mt-5 inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[var(--brand)]">
                    Request this repair
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" strokeWidth={3} />
                  </span>
                </div>
              </button>
            </Reveal>
          ))}
        </div>

        {config.mode !== 'production' && (
          <p className="mt-4 text-center text-xs text-white/50">Example photos for this kind of work. These are not completed repairs from this shop.</p>
        )}
        {rest.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-4">
            {rest.map((service, index) => (
              <Reveal key={service.name} delay={index * 0.05} className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(25%-0.75rem)]">
                <button
                  type="button"
                  onClick={scrollToRequest}
                  className="group flex h-full w-full overflow-hidden border border-white/10 bg-[#141416] text-left transition hover:border-[var(--brand)]/60 sm:flex-col"
                >
                  <div className="relative w-28 shrink-0 overflow-hidden sm:h-36 sm:w-auto">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={service.image} alt={service.name} loading="lazy" className="h-full w-full object-cover opacity-80 transition duration-700 group-hover:scale-105 group-hover:opacity-100" />
                    <div className="absolute inset-0 hidden bg-gradient-to-t from-[#141416] to-transparent sm:block" />
                    <span className="absolute bottom-2 left-2 flex h-8 w-8 items-center justify-center bg-[var(--brand)] sm:bottom-3 sm:left-4 sm:h-10 sm:w-10">
                      <HeavyIcon name={service.icon} className="h-4 w-4 text-black sm:h-5 sm:w-5" />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <h3 className="text-sm font-black uppercase leading-snug text-white sm:text-base">{service.name}</h3>
                    <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-zinc-400 sm:mt-2 sm:text-sm">{service.description}</p>
                    <ArrowUpRight className="mt-4 hidden h-5 w-5 text-zinc-600 transition group-hover:text-[var(--brand)] sm:block" />
                  </div>
                </button>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export function ShopOrField({ config, presentation }: SectionProps) {
  const panels = [
    presentation.hasMobile && {
      icon: Truck,
      title: 'We come to you',
      kicker: 'Mobile field repair',
      image: heavyImage(31103436, 1200),
      points: ['Job sites, farms, yards and roadside', 'No hauling broken equipment to a shop', 'Fully equipped for diagnostics in the field'],
      cta: 'Request mobile service',
    },
    {
      icon: Warehouse,
      title: 'Bring it to the shop',
      kicker: 'In-shop repair',
      image: heavyImage(7541351, 1200),
      points: [config.business.address || `Located in ${presentation.location}`, 'Engine, hydraulic and drivetrain work', 'Send the machine details for a quote'],
      cta: 'Schedule equipment repair',
    },
  ].filter(Boolean) as Array<{ icon: typeof Truck; title: string; kicker: string; image: string; points: string[]; cta: string }>

  return (
    <section className="bg-[#111113] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-12 text-center">
          <Kicker center>Shop or field</Kicker>
          <h2 className="text-4xl font-black uppercase leading-[0.95] tracking-tight text-white md:text-6xl">
            Downtime costs money. <span className="text-[var(--brand)]">We cut it short.</span>
          </h2>
        </Reveal>
        <div className={`grid gap-4 ${panels.length > 1 ? 'md:grid-cols-2' : ''}`}>
          {panels.map((panel, index) => (
            <Reveal key={panel.title} delay={index * 0.1}>
              <div className="group relative h-full min-h-[440px] overflow-hidden border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={panel.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/75 to-black/20" />
                <div className="relative flex h-full flex-col justify-end p-7 md:p-10">
                  <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-[var(--brand)]">
                    <panel.icon className="h-4 w-4" />
                    {panel.kicker}
                  </p>
                  <h3 className="mt-3 text-3xl font-black uppercase text-white md:text-4xl">{panel.title}</h3>
                  <ul className="mt-5 space-y-2.5">
                    {panel.points.map((point) => (
                      <li key={point} className="flex items-start gap-2.5 text-sm text-zinc-200">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
                        {point}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={scrollToRequest}
                    className="mt-7 inline-flex h-12 w-fit items-center gap-2 bg-[var(--brand)] px-6 text-xs font-black uppercase tracking-wider text-black transition hover:brightness-110"
                  >
                    {panel.cta}
                    <ArrowRight className="h-4 w-4" strokeWidth={3} />
                  </button>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Equipment({ onEquipment }: { onEquipment: (value: string) => void }) {
  return (
    <section id="equipment" className="scroll-mt-20 bg-[#0b0b0c] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-12 grid gap-6 md:grid-cols-2 md:items-end">
          <div>
            <Kicker>Equipment we work on</Kicker>
            <h2 className="text-4xl font-black uppercase leading-[0.95] tracking-tight text-white md:text-6xl">
              If it runs on diesel, <span className="text-[var(--brand)]">we fix it.</span>
            </h2>
          </div>
          <p className="text-zinc-400 md:text-right">Tap your equipment to start a repair request.</p>
        </Reveal>
        <div className="grid grid-cols-2 gap-px overflow-hidden border border-white/10 bg-white/10 md:grid-cols-4">
          {HEAVY_EQUIPMENT_TYPES.map((type, index) => (
            <Reveal key={type.label} delay={index * 0.04}>
              <button
                type="button"
                onClick={() => {
                  onEquipment(type.label)
                  scrollToRequest()
                }}
                className="group flex h-full w-full flex-col items-start gap-6 bg-[#0b0b0c] p-6 text-left transition hover:bg-[var(--brand)] md:p-8"
              >
                <HeavyIcon name={type.icon} className="h-9 w-9 text-[var(--brand)] transition group-hover:text-black md:h-11 md:w-11" />
                <span className="flex w-full items-center justify-between gap-2 text-sm font-black uppercase tracking-wide text-white transition group-hover:text-black md:text-base">
                  {type.label}
                  <ArrowRight className="h-4 w-4 shrink-0 opacity-0 transition group-hover:opacity-100" strokeWidth={3} />
                </span>
              </button>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Process({ presentation }: SectionProps) {
  const steps = [
    { icon: Phone, title: 'Call or request', text: 'Tell us the machine, the symptoms and where it is.' },
    { icon: Search, title: 'Accurate diagnosis', text: presentation.hasMobile ? 'On-site or in the shop, we find the real cause.' : 'We find the real cause before replacing parts.' },
    { icon: ClipboardCheck, title: 'Quote request', text: 'The shop reviews the details and replies.' },
    { icon: Timer, title: 'Next step', text: 'The shop confirms the repair plan with you.' },
  ]

  return (
    <section className="relative overflow-hidden bg-[#111113] py-20 md:py-28">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={heavyImage(6720519, 1600)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-[0.12]" />
      <div className="relative mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-14 text-center">
          <Kicker center>How it works</Kicker>
          <h2 className="text-4xl font-black uppercase leading-[0.95] tracking-tight text-white md:text-6xl">
            From breakdown to <span className="text-[var(--brand)]">back to work</span>
          </h2>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.08}>
              <div className="relative h-full border border-white/10 bg-black/50 p-7 backdrop-blur">
                <span className="absolute right-5 top-3 text-6xl font-black text-white/[0.06]">0{index + 1}</span>
                <span className="flex h-12 w-12 items-center justify-center bg-[var(--brand)]">
                  <step.icon className="h-6 w-6 text-black" strokeWidth={2.5} />
                </span>
                <h3 className="mt-6 text-lg font-black uppercase text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{step.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Reviews({ config, presentation }: SectionProps) {
  const placeId = config.googleBusinessProfile?.placeId || config.placeId
  const profileUrl = config.googleBusinessProfile?.profileUrl || (placeId ? `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}` : undefined)

  return (
    <section id="reviews" className="scroll-mt-20 bg-[#0b0b0c] py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <Reveal>
          <Kicker>Customer reviews</Kicker>
          <h2 className="text-4xl font-black uppercase leading-[0.95] tracking-tight text-white md:text-6xl">
            Trusted by the people who <span className="text-[var(--brand)]">can&apos;t afford downtime</span>
          </h2>
          {presentation.rating && (
            <div className="mt-8 border border-white/10 bg-[#141416] p-7">
              <div className="flex items-end gap-4">
                <span className="text-7xl font-black leading-none text-white">{presentation.rating.toFixed(1)}</span>
                <div className="pb-1">
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star key={index} className="h-5 w-5 fill-[var(--brand)] text-[var(--brand)]" />
                    ))}
                  </div>
                  <p className="mt-1 text-sm text-zinc-400">
                    Google rating{presentation.reviewCount ? ` · ${presentation.reviewCount} reviews` : ''}
                  </p>
                </div>
              </div>
              {presentation.badges.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2 border-t border-white/10 pt-6">
                  {presentation.badges.map((badge) => (
                    <span key={badge.label} className="inline-flex items-center gap-2 border border-[var(--brand)]/40 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-white">
                      <Award className="h-4 w-4 text-[var(--brand)]" />
                      {badge.label} {badge.description}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-6 flex flex-wrap gap-2 [&>a]:whitespace-nowrap">
                {profileUrl && (
                  <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center justify-center gap-2 border border-white/20 px-5 text-xs font-black uppercase tracking-wider text-white transition hover:border-[var(--brand)]">
                    Read reviews on Google
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                )}
                {presentation.reviewUrl && (
                  <a href={presentation.reviewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center justify-center gap-2 bg-[var(--brand)] px-5 text-xs font-black uppercase tracking-wider text-black transition hover:brightness-110">
                    <Star className="h-4 w-4" strokeWidth={2.5} />
                    Leave a Google review
                  </a>
                )}
              </div>
            </div>
          )}
        </Reveal>

        <div>
          <Reveal>
            <p className="mb-5 text-xs font-bold uppercase tracking-[0.2em] text-zinc-500">What customers mention most</p>
          </Reveal>
          <div className="grid gap-3 sm:grid-cols-2">
            {presentation.themes.map((theme, index) => {
              const Icon = THEME_ICONS[index % THEME_ICONS.length]
              return (
                <Reveal key={theme.title} delay={index * 0.06} className={index === presentation.themes.length - 1 && presentation.themes.length % 2 === 1 ? 'sm:col-span-2' : ''}>
                  <div className="flex h-full gap-4 border border-white/10 bg-[#141416] p-5 transition hover:border-[var(--brand)]/50">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-[var(--brand)]/40">
                      <Icon className="h-5 w-5 text-[var(--brand)]" />
                    </span>
                    <div>
                      <h3 className="font-black uppercase text-white">{theme.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-zinc-400">{theme.description}</p>
                    </div>
                  </div>
                </Reveal>
              )
            })}
          </div>
          {presentation.reviews.length > 0 && (
            <div className="mt-3 grid gap-3">
              {presentation.reviews.slice(0, 3).map((review) => (
                <Reveal key={review.name + review.text.slice(0, 20)}>
                  <figure className="border-l-4 border-[var(--brand)] bg-[#141416] p-6">
                    <div className="mb-3 flex">
                      {Array.from({ length: review.stars }).map((_, index) => (
                        <Star key={index} className="h-4 w-4 fill-[var(--brand)] text-[var(--brand)]" />
                      ))}
                    </div>
                    <blockquote className="text-sm leading-relaxed text-zinc-200">&ldquo;{review.text}&rdquo;</blockquote>
                    <figcaption className="mt-3 text-xs font-bold uppercase tracking-wider text-zinc-500">{review.name} · Google review</figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export function Area({ config, presentation }: SectionProps) {
  return (
    <section id="area" className="scroll-mt-20 bg-[#111113] py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-2 lg:items-center lg:gap-14">
        <Reveal>
          <Kicker>Service area</Kicker>
          <h2 className="text-4xl font-black uppercase leading-[0.95] tracking-tight text-white md:text-6xl">
            Serving <span className="text-[var(--brand)]">{config.business.city}</span> and beyond
          </h2>
          <p className="mt-5 max-w-lg text-zinc-400">
            {presentation.hasMobile
              ? 'Our mobile mechanics travel to job sites, farms and yards across the area. Not sure if we reach you? Just call.'
              : 'Customers bring equipment in from across the area. Not sure if we can help? Just call.'}
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {config.areasServed.map((area) => (
              <span key={area} className="inline-flex items-center gap-1.5 border border-white/15 bg-white/[0.03] px-3.5 py-2 text-sm font-semibold text-zinc-200">
                <MapPin className="h-3.5 w-3.5 text-[var(--brand)]" />
                {area}
              </span>
            ))}
          </div>
          {config.business.address && (
            <p className="mt-8 flex items-center gap-2 text-sm text-zinc-400">
              <Warehouse className="h-4 w-4 text-[var(--brand)]" />
              Shop: <span className="font-semibold text-white">{config.business.address}</span>
            </p>
          )}
        </Reveal>
        <Reveal delay={0.1}>
          <div className="relative overflow-hidden border border-white/10">
            <div className={`h-1.5 ${hazardStripe}`} />
            <iframe
              title="Service area map"
              src={`https://www.google.com/maps?q=${presentation.mapQuery}&output=embed`}
              loading="lazy"
              className="block h-[380px] w-full grayscale invert-[0.9] hue-rotate-180 md:h-[440px]"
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
    <section className="relative overflow-hidden bg-[var(--brand)] py-16 text-black md:py-24">
      <div className="absolute inset-0 opacity-[0.07] [background-image:repeating-linear-gradient(-45deg,#000_0_2px,transparent_2px_18px)]" />
      <div className="relative mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 md:px-6 lg:flex-row lg:items-center">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.25em] text-black/60">Equipment down?</p>
          <h2 className="mt-3 max-w-3xl text-4xl font-black uppercase leading-[0.95] tracking-tight md:text-6xl">{presentation.slogan}</h2>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          {phone && (
            <a href={`tel:${formatPhoneLink(phone)}`} className="inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap bg-black px-7 text-sm font-black uppercase tracking-wider text-white transition hover:bg-zinc-800">
              <Phone className="h-4 w-4" />
              {formatPhoneDisplay(phone)}
            </a>
          )}
          <button type="button" onClick={scrollToRequest} className="inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap border-2 border-black px-7 text-sm font-black uppercase tracking-wider transition hover:bg-black hover:text-white">
            Request a repair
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
    <footer className="bg-[#070708] pb-28 pt-14 text-sm text-zinc-500 md:pb-14">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:grid-cols-3 md:px-6">
        <div>
          <p className="text-base font-black uppercase tracking-wide text-white">{config.business.name}</p>
          <p className="mt-3 max-w-xs leading-relaxed">{presentation.slogan}</p>
        </div>
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-zinc-400">Services</p>
          <ul className="space-y-1.5">
            {presentation.services.slice(0, 6).map((service) => (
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
        </div>
      </div>
      <div className="mx-auto mt-10 max-w-7xl border-t border-white/10 px-4 pt-6 text-xs md:px-6">
        © {new Date().getFullYear()} {config.business.name}. All rights reserved.
      </div>
    </footer>
  )
}
