'use client'

import { ArrowRight, ArrowUpRight, Check, Clock, MapPin, MessageSquare, Navigation, Phone, Star } from 'lucide-react'
import { pexels } from '@/lib/previews/specialty/presentation'
import { formatPhoneDisplay, formatPhoneLink, formatSmsLink } from '@/lib/previews/helpers'
import { useOpenStatus } from './Hero'
import { Icon, Kicker, Reveal, Title, brandButton, ghostButton, metal, radius, surface, useHeading, useSpecialty } from './shared'
import { openTarget, openTool } from './concerns-store'
import { Wordmark } from './Wordmark'
import { useLocale } from './locale'

export function ProofStrip() {
  const { profile } = useSpecialty()
  const { tx } = useLocale()
  return (
    <section data-field className="border-y border-white/10 bg-[var(--surface)]">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-px bg-white/5 lg:grid-cols-4">
        {profile.copy.facts.slice(0, 4).map((fact) => (
          <div key={fact} className="flex items-center gap-3 bg-[var(--surface)] px-4 py-5 md:px-6">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[rgba(var(--brand-rgb),0.15)]">
              <Check className="h-4 w-4 text-[var(--mark)]" strokeWidth={3} />
            </span>
            <span className="text-xs font-semibold leading-snug text-white/80 md:text-sm">{tx(fact)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

/** More cards than this and nobody reads them. The rest stay one tap away. */
const MAX_CARDS = 6

export function Services() {
  const { presentation, profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const cards = presentation.services.slice(0, MAX_CARDS)
  const more = presentation.services.slice(MAX_CARDS)
  const open = (service: (typeof cards)[number]) => openTarget(profile.services.find((item) => item.key === service.key)) || requestQuote(service.option, service.name)
  return (
    <section id="services" className="scroll-mt-20 bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>{tx(profile.copy.servicesKicker)}</Kicker>
          <Title parts={[tx(profile.copy.servicesTitle[0]), tx(profile.copy.servicesTitle[1])]} />
        </Reveal>
        <div className={`grid gap-4 sm:grid-cols-2 ${cards.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
          {cards.map((service, index) => (
            <Reveal key={service.name} delay={(index % 3) * 0.05}>
              <article className={`${surface} group flex h-full flex-col overflow-hidden transition hover:border-[var(--brand)]`}>
                <div className="relative h-44 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={service.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--surface)] to-transparent" />
                  <span className={`${radius} absolute bottom-3 left-4 flex h-10 w-10 items-center justify-center bg-[var(--brand)] text-[var(--on-brand)]`}>
                    <Icon name={service.icon} className="h-5 w-5" />
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className={`${heading} text-xl text-white`}>{service.name}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-white/60">{service.description}</p>
                  <button type="button" onClick={() => open(service)} className="mt-4 inline-flex items-center gap-1.5 self-start text-xs font-bold uppercase tracking-wider text-[var(--mark)]">
                    {tx(profile.copy.serviceCta || 'Get an estimate')}
                    <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                  </button>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
        {more.length > 0 && (
          <Reveal className="mt-6 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-sm font-semibold text-white/70">{tx('Also:')}</span>
            {more.map((service) => (
              <button key={service.name} type="button" onClick={() => open(service)} className={`${radius} inline-flex min-h-11 items-center gap-2 border border-white/15 bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-white/90 transition hover:border-[var(--brand)] hover:text-white`}>
                <Icon name={service.icon} className="h-4 w-4 text-[var(--mark)]" />
                {service.name}
              </button>
            ))}
          </Reveal>
        )}
      </div>
    </section>
  )
}

export function WhyUs() {
  const { presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  return (
    <section id="about" className="scroll-mt-20 bg-[var(--surface)] py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 md:px-6 lg:grid-cols-2 lg:gap-16">
        <Reveal className={`${radius} on-dark relative overflow-hidden border border-white/10`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pexels(profile.images.about, 1400)} alt="" loading="lazy" className="h-[340px] w-full object-cover md:h-[500px]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <p className="absolute bottom-5 left-5 text-xs font-bold uppercase tracking-[0.25em] text-white/80">{tx(profile.industry)}</p>
        </Reveal>
        <div>
          <Reveal>
            <Kicker>{tx(profile.copy.whyKicker || 'Why choose us')}</Kicker>
            <Title parts={profile.copy.whyTitle} />
            {presentation.about.map((paragraph) => (
              <p key={paragraph.slice(0, 32)} className="mt-4 leading-relaxed text-white/65">{paragraph}</p>
            ))}
          </Reveal>
          <ul className="mt-7 grid gap-3 sm:grid-cols-2">
            {profile.copy.facts.map((fact, index) => (
              <Reveal key={fact} delay={index * 0.05}>
                <li className={`${radius} flex h-full items-start gap-3 border border-white/10 bg-[var(--bg)] p-4 text-sm font-semibold text-white/85`}>
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mark)]" strokeWidth={3} />
                  {tx(fact)}
                </li>
              </Reveal>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

export function Reviews() {
  const { presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  return (
    <section id="reviews" className="scroll-mt-20 bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <Reveal>
          <Kicker>{tx('Reviews')}</Kicker>
          <Title parts={[tx(profile.copy.reviewsTitle[0]), tx(profile.copy.reviewsTitle[1])]} />
          <div className={`${surface} mt-8 p-7`}>
            {presentation.rating ? (
              <div className="flex items-end gap-4">
                <span className={`${heading} text-7xl text-white`}>{presentation.rating.toFixed(1)}</span>
                <div className="pb-1">
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star key={index} className="h-5 w-5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="mt-1 text-sm text-white/55">{tx('Google rating')}{presentation.reviewCount ? ` · ${presentation.reviewCount} ${tx(presentation.reviewCount === 1 ? 'review' : 'reviews')}` : ''}</p>
                </div>
              </div>
            ) : (
              <div>
                {profile.copy.showUnratedStars !== false && (
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star key={index} className="h-5 w-5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                )}
                <p className={`${profile.copy.showUnratedStars === false ? '' : 'mt-3 '}text-white/75`}>{tx('See what local customers say about us on Google, or share your own experience.')}</p>
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-2 [&>a]:whitespace-nowrap">
              {presentation.profileUrl && (
                <a href={presentation.profileUrl} target="_blank" rel="noopener noreferrer" className={`${ghostButton} h-11 px-5 text-xs`}>
                  {tx('Read reviews on Google')}
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
              {presentation.reviewUrl && (
                <a href={presentation.reviewUrl} target="_blank" rel="noopener noreferrer" className={`${brandButton} h-11 px-5 text-xs`}>
                  <Star className="h-4 w-4" strokeWidth={2.5} />
                  {tx('Leave a review')}
                </a>
              )}
            </div>
          </div>
        </Reveal>
        <div className="grid content-start gap-3">
          {presentation.reviews.length > 0 ? (
            presentation.reviews.slice(0, 4).map((review, index) => (
              <Reveal key={review.name + review.text.slice(0, 20)} delay={index * 0.06}>
                <figure className={`${radius} border-l-4 border-[var(--brand)] bg-[var(--surface)] p-6`}>
                  <div className="mb-3 flex">
                    {Array.from({ length: review.stars }).map((_, star) => (
                      <Star key={star} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <blockquote className="text-sm leading-relaxed text-white/85">&ldquo;{review.text}&rdquo;</blockquote>
                  <figcaption className="mt-3 text-xs font-bold uppercase tracking-wider text-white/45">
                    {review.name}
                    {review.source === 'google' ? ' · Google review' : ''}
                  </figcaption>
                </figure>
              </Reveal>
            ))
          ) : (
            <Reveal>
              <div className={`${radius} on-dark relative overflow-hidden border border-white/10`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pexels(profile.images.process, 1200)} alt="" loading="lazy" className="h-[320px] w-full object-cover opacity-70" />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
                <p className={`${heading} absolute inset-x-0 bottom-0 p-6 text-2xl text-white md:text-3xl`}>
                  {tx('See the Google listing, or leave a review.')}
                </p>
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  )
}

export function Visit() {
  const { config, presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const today = useOpenStatus(presentation.hours)
  const phone = config.business.phone
  const directions = presentation.directionsUrl
  const base = `/p/${config.slug}`

  return (
    <section id="visit" className="scroll-mt-20 bg-[var(--surface)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10">
          <Kicker>{tx(profile.visit?.kicker || 'Visit the shop')}</Kicker>
          <Title parts={(profile.visit?.title || [presentation.area ? `Serving ${presentation.area.name} from` : 'Find us in', presentation.location]).map((part) => tx(part)) as [string, string]} />
          {presentation.areas.length > 0 && (
            <p className="mt-4 max-w-2xl text-white/60">
              {`${tx(profile.areaService || '')} ${tx('for')} ${[config.business.city, ...presentation.areas.map((area) => area.name)].filter((name, index, all) => name && all.indexOf(name) === index).slice(0, -1).join(', ')}${presentation.areas.length > 0 ? ` ${tx('and')} ` : ''}${[config.business.city, ...presentation.areas.map((area) => area.name)].filter((name, index, all) => name && all.indexOf(name) === index).slice(-1)[0]}.`}
            </p>
          )}
        </Reveal>
        <div className={`grid gap-4 ${profile.visit?.hideMap ? '' : 'lg:grid-cols-[0.85fr_1.15fr]'}`}>
          <Reveal>
            <div className={`${radius} h-full border border-white/10 bg-[var(--bg)] p-6 md:p-8`}>
              {config.business.address && !profile.visit?.hideAddress && (
                <p className="flex items-start gap-3 text-white">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--mark)]" />
                  <span className="font-semibold">{config.business.address}</span>
                </p>
              )}
              {profile.visit?.note && (
                <p className="flex items-start gap-3 text-white">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--mark)]" />
                  <span className="font-semibold">{profile.visit.note}</span>
                </p>
              )}
              {phone && (
                <a href={`tel:${formatPhoneLink(phone)}`} className="mt-4 flex items-center gap-3 font-semibold text-white hover:text-[var(--mark)]">
                  <Phone className="h-5 w-5 text-[var(--mark)]" />
                  {formatPhoneDisplay(phone)}
                </a>
              )}
              {phone && profile.hero.textCta && (
                <a href={`sms:${formatSmsLink(phone)}`} className="mt-3 flex items-center gap-3 font-semibold text-white hover:text-[var(--mark)]">
                  <MessageSquare className="h-5 w-5 text-[var(--mark)]" />
                  {profile.hero.textCta}
                </a>
              )}
              {config.business.email && (
                <a href={`mailto:${config.business.email}`} className="mt-4 flex items-center gap-3 font-semibold text-white hover:text-[var(--mark)]">
                  {config.business.email}
                </a>
              )}
              {presentation.hours && !config.site?.paintStudio ? (
                <table className="mt-6 w-full text-sm">
                  <tbody>
                    {presentation.hours.map((row) => (
                      <tr key={row.day} className={`border-t border-white/5 ${today?.day === row.day ? 'text-white' : 'text-white/55'}`}>
                        <td className="py-2 font-semibold">
                          {tx(row.label)}
                          {today?.day === row.day && <span className="ml-2 rounded-full bg-[var(--brand)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--on-brand)]">{tx('Today')}</span>}
                        </td>
                        <td className="py-2 text-right">{tx(row.hours)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : config.hours && (
                <p className="mt-6 flex items-start gap-3 text-sm text-white/75">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--mark)]" />
                  {config.hours}
                </p>
              )}
              <div className={`mt-6 grid gap-2 ${profile.visit?.hideDirections ? '' : 'sm:grid-cols-2'}`}>
                {!profile.visit?.hideDirections && (
                  <a href={directions} target="_blank" rel="noopener noreferrer" className={`${brandButton} h-12 text-xs`}>
                    <Navigation className="h-4 w-4" />
                    {tx('Get directions')}
                  </a>
                )}
                {phone && (
                  <a href={`tel:${formatPhoneLink(phone)}`} className={`${profile.visit?.hideDirections ? brandButton : ghostButton} h-12 text-xs`}>
                    <Phone className="h-4 w-4" />
                    {tx('Call now')}
                  </a>
                )}
                {phone && profile.hero.textCta && (
                  <a href={`sms:${formatSmsLink(phone)}`} className={`${ghostButton} h-12 text-xs`}>
                    <MessageSquare className="h-4 w-4" />
                    {profile.hero.textCta}
                  </a>
                )}
              </div>
              {presentation.areas.length > 0 && (
                <div className="mt-7 border-t border-white/10 pt-6">
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-white/45">{tx('Areas we serve')}</p>
                  <div className="flex flex-wrap gap-2">
                    {presentation.area && (
                      <a href={base} className={`${radius} inline-flex items-center gap-1.5 border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-white/75 transition hover:border-[var(--brand)] hover:text-white`}>
                        <MapPin className="h-3 w-3 text-[var(--mark)]" />
                        {config.business.city}
                      </a>
                    )}
                    {presentation.areas.map((area) => (
                      <a
                        key={area.slug}
                        href={`${base}/${area.slug}`}
                        aria-current={presentation.area?.slug === area.slug ? 'page' : undefined}
                        className={`${radius} inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold transition hover:border-[var(--brand)] hover:text-white ${presentation.area?.slug === area.slug ? 'border-[var(--brand)] text-white' : 'border-white/10 bg-white/[0.03] text-white/75'}`}
                      >
                        <MapPin className="h-3 w-3 text-[var(--mark)]" />
                        {area.name}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Reveal>
          {!profile.visit?.hideMap && (
          <Reveal delay={0.1}>
            <div className={`${radius} h-full min-h-[380px] overflow-hidden border border-white/10`}>
              <iframe
                title={profile.mapEmbed === 'area' ? `Service area map for ${config.business.name}` : `Map to ${config.business.name}`}
                src={`https://www.google.com/maps?q=${presentation.mapEmbedQuery}&output=embed`}
                loading="lazy"
                className={`block h-full min-h-[380px] w-full ${profile.theme.light ? '' : 'grayscale invert-[0.9] hue-rotate-180'}`}
              />
            </div>
          </Reveal>
          )}
        </div>
      </div>
    </section>
  )
}

export function FinalCta() {
  const { config, profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const phone = config.business.phone
  return (
    <section data-field="end" className="on-dark relative overflow-hidden bg-[var(--brand)] py-16 text-[var(--on-brand)] md:py-20">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_20%,rgba(255,255,255,0.25),transparent_45%)]" />
      <div className="relative mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 md:px-6 lg:flex-row lg:items-center">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.25em] opacity-70">{profile.copy.finalKicker}</p>
          <h2 className={`${heading} mt-3 max-w-3xl text-4xl md:text-6xl`}>{profile.copy.finalTitle}</h2>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          {phone && (
            <a href={`tel:${formatPhoneLink(phone)}`} className={`${radius} inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap bg-black px-7 text-sm font-black uppercase tracking-wider text-white transition hover:bg-zinc-800`}>
              <Phone className="h-4 w-4" />
              {formatPhoneDisplay(phone)}
            </a>
          )}
          {phone && profile.hero.textCta && (
            <a href={`sms:${formatSmsLink(phone)}`} className={`${radius} inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap border-2 border-current px-7 text-sm font-black uppercase tracking-wider transition hover:bg-black hover:text-white`}>
              <MessageSquare className="h-4 w-4" />
              {profile.hero.textCta}
            </a>
          )}
          <button type="button" onClick={() => (profile.hero.primaryHref ? openTool(profile.hero.primaryHref) : requestQuote())} className={`${radius} inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap border-2 border-current px-7 text-sm font-black uppercase tracking-wider transition hover:bg-black hover:text-white`}>
            {tx(profile.hero.primaryCta)}
            <ArrowRight className="h-4 w-4" strokeWidth={3} />
          </button>
        </div>
      </div>
    </section>
  )
}

export function Footer() {
  const { config, presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const phone = config.business.phone
  const base = `/p/${config.slug}`
  return (
    <footer className={`on-dark ${profile.theme.light ? 'bg-[var(--deep)]' : 'bg-black'} pb-28 pt-14 text-sm text-white/45 md:pb-14`}>
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:grid-cols-4 md:px-6">
        <div>
          {config.branding.logoUrl ? (
            <span className={profile.logoPlate === 'light' ? `${radius} inline-flex items-center bg-[#f4f0e8] px-2 py-1.5` : 'contents'}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={config.branding.logoUrl} alt={config.branding.logoAlt || config.business.name} className={profile.logoPlate === 'light' ? 'h-[4.5rem] w-auto max-w-[244px] object-contain' : profile.logoFit === 'emblem' ? 'h-28 w-auto max-w-[7.5rem] object-contain' : 'h-20 w-auto max-w-[260px] object-contain'} />
            </span>
          ) : profile.wordmark ? (
            <Wordmark spec={profile.wordmark} wrap />
          ) : (
            <p className={`${profile.theme.heading} text-base text-white`}>{config.business.name}</p>
          )}
          <p className={`mt-3 max-w-xs leading-relaxed ${metal}`}>{presentation.slogan}</p>
        </div>
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/60">{tx('Services')}</p>
          <ul className="space-y-1.5">
            {presentation.services.map((service) => (
              <li key={service.name}>{service.name}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/60">{tx('Areas')}</p>
          <ul className="space-y-1.5">
            {presentation.areas.slice(0, 8).map((area) => (
              <li key={area.slug}>
                <a href={`${base}/${area.slug}`} className="transition hover:text-white">
                  {area.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/60">{tx('Contact')}</p>
          {phone && (
            <a href={`tel:${formatPhoneLink(phone)}`} className="flex items-center gap-2 font-bold text-white hover:text-[var(--mark)]">
              <Phone className="h-4 w-4 text-[var(--mark)]" />
              {formatPhoneDisplay(phone)}
            </a>
          )}
          {phone && profile.hero.textCta && (
            <a href={`sms:${formatSmsLink(phone)}`} className="mt-2 flex items-center gap-2 font-bold text-white hover:text-[var(--mark)]">
              <MessageSquare className="h-4 w-4 text-[var(--mark)]" />
              {profile.hero.textCta}
            </a>
          )}
          {config.business.email && (
            <a href={`mailto:${config.business.email}`} className="mt-2 block font-semibold text-white hover:text-[var(--mark)]">
              {config.business.email}
            </a>
          )}
          {config.business.website && (
            <a href={config.business.website} target="_blank" rel="noopener noreferrer" className="mt-2 block font-semibold text-white hover:text-[var(--mark)]">
              {tx('Instagram')}
            </a>
          )}
          <p className="mt-2 flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mark)]" />
            {profile.visit?.hideAddress ? profile.visit.note || presentation.location : config.business.address || presentation.location}
          </p>
          {config.hours && (
            <p className="mt-2 flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mark)]" />
              {tx(config.hours)}
            </p>
          )}
        </div>
      </div>
      <div className="mx-auto mt-10 max-w-7xl border-t border-white/10 px-4 pt-6 text-xs md:px-6">
        © {new Date().getFullYear()} {config.business.name}. {tx('All rights reserved.')}
      </div>
    </footer>
  )
}
