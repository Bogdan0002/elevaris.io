'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Camera, CheckCircle2, Clock, MapPin, Menu, MessageSquare, Navigation, Phone, ShoppingCart, Star, X } from 'lucide-react'
import type { HoursRow } from '@/lib/previews/tire-presentation'
import type { FormField } from '@/lib/previews/specialty/types'
import { formatPhoneDisplay, formatPhoneLink, formatSmsLink } from '@/lib/previews/helpers'
import { PANEL_LABELS } from '@/lib/previews/specialty/panel-map'
import { PanelPicker } from './PanelPicker'
import { GeoField } from './GeoField'
import { ConcernsField } from './ConcernsField'
import { PartsField } from './PartsField'
import { concernText, concernsRequest, groupConcerns, openTarget, openTool, useConcerns } from './concerns-store'
import { partsRequest, usePartsRequest } from './parts-store'
import { Wordmark } from './Wordmark'
import { Icon, brandButton, ghostButton, metal, radius, scrollToQuote, useHeading, useShopLink, useSpecialty } from './shared'
import { LanguageSwitch, useLocale } from './locale'

export const YEARS = Array.from({ length: 2027 - 1990 }, (_, index) => String(2026 - index)).concat('Older')
export const MAKES = ['Chevrolet', 'Ford', 'GMC', 'Ram', 'Toyota', 'Nissan', 'Honda', 'Jeep', 'Dodge', 'Hyundai', 'Kia', 'Subaru', 'BMW', 'Mercedes-Benz', 'Volkswagen', 'Tesla']
const CONTACT = ['Call me', 'Text me']

const MODULE_LINKS: Record<string, { href: string; label: string }> = {
  'parts-explorer': { href: '#parts-finder', label: 'Find a part' },
  'symptom-explorer': { href: '#symptom-explorer', label: 'Show the problem' },
  'shop-studio': { href: '#shop-studio', label: 'Show the problem' },
  'detail-studio': { href: '#detail-studio', label: 'Build your detail' },
  'damage-studio': { href: '#damage-studio', label: 'Show the damage' },
  'tire-studio': { href: '#tire-studio', label: 'Pick your tires' },
  'room-studio': { href: '#room-studio', label: 'Build your cleaning' },
  'damage-selector': { href: '#damage', label: 'Damage check' },
  drivetrain: { href: '#drivetrain', label: 'Symptom check' },
  'engine-check': { href: '#engine-check', label: 'Engine check' },
  'diesel-check': { href: '#diesel-check', label: 'Diesel check' },
  'engine-request': { href: '#engine-request', label: 'Request' },
  'exhaust-check': { href: '#exhaust-check', label: 'Exhaust check' },
  'exhaust-request': { href: '#exhaust-request', label: 'Request' },
  'tire-finder': { href: '#tire-finder', label: 'Find tires' },
  dispatch: { href: '#dispatch', label: 'Get help now' },
  fleet: { href: '#fleet', label: 'Fleets' },
  coverage: { href: '#coverage', label: 'Coverage' },
  'tire-size': { href: '#tire-size', label: 'Tire sizes' },
  build: { href: '#build', label: 'Start a build' },
  stance: { href: '#stance', label: 'Stance builder' },
  customize: { href: '#customize', label: 'Look & sound' },
  'field-check': { href: '#field-check', label: 'Field check' },
  'atv-check': { href: '#atv-check', label: 'Machine check' },
  'body-map': { href: '#body-map', label: 'Damage map' },
  'mobile-check': { href: '#mobile-check', label: 'Vehicle check' },
  'truck-check': { href: '#truck-check', label: 'Truck check' },
  inventory: { href: '#inventory', label: 'Inventory' },
  'panel-selector': { href: '#panels', label: 'Estimate' },
  paths: { href: '#paths', label: 'Repair & performance' },
  parts: { href: '#parts', label: 'Parts' },
  industries: { href: '#industries', label: 'Industries' },
  gallery: { href: '#gallery', label: 'Projects' },
}

/** Pulsing "we're live" dot for 24/7 businesses. */
export function LiveDot({ className = '' }: { className?: string }) {
  return (
    <span className={`relative flex h-2.5 w-2.5 ${className}`}>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
    </span>
  )
}

export function useOpenStatus(hours: HoursRow[] | null) {
  const [today, setToday] = useState<HoursRow | null>(null)
  useEffect(() => {
    if (!hours) return
    setToday(hours.find((row) => row.day === new Date().getDay()) || null)
  }, [hours])
  return today
}

export function Header() {
  const { config, presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const phone = config.business.phone
  const today = useOpenStatus(presentation.hours)
  const shop = useShopLink()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const links = [
    { href: '#services', label: tx('Services') },
    ...presentation.modules
      .map((module) => (module === 'paths' && profile.pathsCopy?.nav ? { href: '#paths', label: profile.pathsCopy.nav } : module === 'gallery' && profile.gallery?.nav ? { href: '#gallery', label: profile.gallery.nav } : module === 'truck-check' && profile.truckCheck?.nav ? { href: '#truck-check', label: profile.truckCheck.nav } : module === 'engine-check' && profile.engineCheck?.nav ? { href: '#engine-check', label: profile.engineCheck.nav } : module === 'room-studio' && profile.roomStudio?.tool ? { href: '#room-studio', label: 'Try it' } : MODULE_LINKS[module]))
      .filter(Boolean)
      .slice(0, shop.url ? 2 : 3),
    ...(config.features?.showReviews === false ? [] : [{ href: '#reviews', label: tx('Reviews') }]),
    { href: '#visit', label: tx(profile.visit?.nav || 'Visit') },
    ...(shop.url ? [{ href: shop.url, label: shop.label, external: true }] : []),
  ] as Array<{ href: string; label: string; external?: boolean }>

  return (
    <header className="fixed inset-x-0 top-[var(--preview-bar,0px)] z-40">
      <nav className={`border-b transition-all duration-300 ${scrolled ? 'border-white/10 bg-[rgba(var(--bg-rgb),0.9)] shadow-xl shadow-black/50 backdrop-blur-md' : 'border-transparent bg-gradient-to-b from-black/80 to-transparent'}`}>
        <div className={`mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 md:px-6 ${config.branding.logoUrl || profile.wordmark ? 'h-[4.75rem] md:h-24' : 'h-16 md:h-20'}`}>
          <a href={presentation.area ? `/p/${config.slug}` : '#top'} className="flex min-w-0 items-center gap-3">
            {config.branding.logoUrl ? (
              <span className={profile.logoPlate === 'light' ? `${radius} inline-flex max-w-full items-center bg-[#f4f0e8] px-1.5 py-1` : 'contents'}>
                {config.site?.shopStudio && profile.favicon ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={profile.favicon} alt={config.branding.logoAlt || config.business.name} className="h-11 w-11 object-contain sm:hidden" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={config.branding.logoUrl} alt={config.branding.logoAlt || config.business.name} className="hidden h-11 w-auto max-w-[200px] object-contain sm:block md:h-14 md:max-w-[240px] lg:h-12 lg:max-w-[220px] xl:h-14 xl:max-w-[260px]" />
                  </>
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={config.branding.logoUrl} alt={config.branding.logoAlt || config.business.name} className={profile.logoPlate === 'light' ? 'h-12 w-auto max-w-[156px] object-contain sm:max-w-[188px] md:h-16 md:max-w-[228px]' : profile.logoFit === 'emblem' ? 'h-[4.25rem] w-auto max-w-[4.25rem] object-contain md:h-[5.5rem] md:max-w-[5.5rem]' : 'h-14 w-auto max-w-[168px] object-contain sm:max-w-[200px] md:h-[4.5rem] md:max-w-[240px]'} />
                )}
              </span>
            ) : profile.wordmark ? (
              <Wordmark spec={profile.wordmark} />
            ) : (
              <span className={`${radius} flex h-10 w-10 shrink-0 items-center justify-center bg-gradient-to-br from-white/25 via-white/5 to-white/20 p-px`}>
                <span className={`${radius} flex h-full w-full items-center justify-center bg-[var(--bg)]`}>
                  <Icon name={profile.logoIcon || profile.services[0]?.icon || 'Wrench'} className="h-5 w-5 text-[var(--mark)]" strokeWidth={2.25} />
                </span>
              </span>
            )}
            {!config.branding.logoUrl && !profile.wordmark && <span className={`${profile.theme.heading} line-clamp-2 text-[13px] leading-tight text-white sm:text-sm md:line-clamp-1 md:text-lg`}>{config.business.name}</span>}
          </a>
          <div className="hidden items-center gap-7 lg:flex">
            {links.map((link) => (
              <a key={link.href} href={link.href} {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="whitespace-nowrap text-xs font-bold uppercase tracking-[0.15em] text-white/70 transition hover:text-white">
                {tx(link.label)}
              </a>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {profile.emergency && presentation.open24 ? (
              <span className="hidden items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/80 md:inline-flex">
                <LiveDot />
                Open 24/7
              </span>
            ) : (
              today && (
                <span className="hidden items-center gap-1.5 text-xs font-semibold text-white/70 xl:inline-flex">
                  <Clock className="h-3.5 w-3.5 text-[var(--mark)]" />
                  {tx('Today')} {tx(today.hours)}
                </span>
              )
            )}
            {phone && (
              <a href={`tel:${formatPhoneLink(phone)}`} className={`${brandButton} h-10 px-3 text-xs md:h-11 md:px-5 md:text-sm`}>
                <Phone className="h-4 w-4" strokeWidth={2.5} />
                <span className="hidden sm:inline">{formatPhoneDisplay(phone)}</span>
                <span className="sm:hidden">{tx(profile.emergency ? 'Call now' : 'Call')}</span>
              </a>
            )}
            {phone && profile.hero.textCta && (
              <a href={`sms:${formatSmsLink(phone)}`} className={`${ghostButton} h-10 px-3 text-xs md:h-11 md:px-4 md:text-sm`}>
                <MessageSquare className="h-4 w-4" strokeWidth={2.5} />
                <span>Text</span>
              </a>
            )}
            <LanguageSwitch />
            <button
              type="button"
              aria-label={tx('Menu')}
              onClick={() => setOpen((value) => !value)}
              className={`${radius} flex h-10 w-10 items-center justify-center border border-white/20 text-white lg:hidden`}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open && (
          <div className="border-t border-white/10 bg-[var(--bg)] px-4 py-3 lg:hidden">
            {links.map((link) => (
              <a key={link.href} href={link.href} {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} onClick={() => setOpen(false)} className="block py-3 text-sm font-bold uppercase tracking-[0.15em] text-white/80">
                {tx(link.label)}
              </a>
            ))}
          </div>
        )}
      </nav>
    </header>
  )
}

/** Splits "A. B." into lines; a single-line "X in City" headline highlights the place. */
function headlineLines(headline: string): Array<{ text: string; accent: boolean }> {
  const sentences = headline.split(/(?<=[.!?])\s+/).filter(Boolean)
  if (sentences.length > 1) return sentences.map((text, index) => ({ text, accent: index === sentences.length - 1 }))
  const place = /^(.+?)\s+(in|for)\s+(.+)$/i.exec(headline)
  if (place) return [{ text: place[1], accent: false }, { text: `${place[2]} ${place[3]}`, accent: true }]
  return [{ text: headline, accent: false }]
}

export function Hero() {
  const { config, presentation, profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const phone = config.business.phone
  const industrial = profile.theme.font === 'industrial' || profile.theme.font === 'sport'
  const custom = profile.hero.lines
  const marked = Boolean(custom?.some((text) => text.includes('*')))
  const lines = custom && custom.join(' ').replace(/\*/g, '').toLowerCase() === presentation.headline.toLowerCase()
    ? custom.map((text, index) => ({ text, accent: !marked && index === custom.length - 1 }))
    : headlineLines(presentation.headline)
  // Long lines get a smaller size so the headline never breaks in a different place than planned.
  const reach = Math.max(12, ...lines.map((line) => line.text.replace(/\*/g, '').length * (profile.theme.font === 'heritage' ? 1.42 : profile.theme.font === 'fresh' ? 1.24 : profile.theme.font === 'soft' ? 1.2 : profile.theme.font === 'sport' ? 1.08 : 1)))
  const headlineSize = { ['--h-phone' as string]: `${Math.min(17, 205 / reach).toFixed(2)}vw`, ['--h-tablet' as string]: `${Math.min(6, 72 / reach).toFixed(2)}rem`, ['--h-wide' as string]: `${Math.min(7.5, 90 / reach).toFixed(2)}rem`, ['--h-short' as string]: `${Math.min(4.5, 54 / reach).toFixed(2)}rem` }
  const { url: shopUrl, label: shopLabel } = useShopLink()
  const emergency = profile.emergency
  // With its own phone crop, the photo sits above the headline on phones instead of behind it.
  const banner = Boolean(profile.hero.imageMobile && !config.hero?.backgroundImage)

  return (
    <section id="top" className={`relative overflow-hidden bg-[var(--bg)] ${config.branding.logoUrl || profile.wordmark ? 'pt-[4.75rem] md:pt-24' : 'pt-16 md:pt-20'}`}>
      <picture>
        {banner && <source media="(max-width: 767px)" srcSet={profile.hero.imageMobile} />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={presentation.heroImage} alt="" style={profile.hero.focus ? { ['--focus' as string]: profile.hero.focus } : undefined} className={banner ? 'absolute inset-x-0 top-[4.75rem] h-[118vw] w-full object-cover object-top md:top-0 md:h-full md:[object-position:var(--focus,center)]' : 'absolute inset-0 h-full w-full object-cover object-center'} />
      </picture>
      {banner ? (
        <>
          <div className="absolute inset-x-0 top-[4.75rem] h-[calc(118vw+1px)] bg-[linear-gradient(to_bottom,rgba(var(--bg-rgb),0.1)_0%,rgba(var(--bg-rgb),0.2)_26%,rgba(var(--bg-rgb),0.82)_52%,var(--bg)_84%)] md:hidden" />
          <div data-hero-veil="side" className="absolute inset-0 hidden bg-gradient-to-r from-[var(--bg)] via-[rgba(var(--bg-rgb),0.76)] via-35% to-[rgba(var(--bg-rgb),0.08)] md:block" />
          <div data-hero-veil="foot" className="absolute inset-0 hidden bg-gradient-to-t from-[var(--bg)] via-transparent to-black/40 md:block" />
        </>
      ) : profile.hero.photo === 'open' ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--bg)] via-[rgba(var(--bg-rgb),0.72)] to-[rgba(var(--bg-rgb),0.18)]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-transparent to-black/40" />
        </>
      ) : (
        <>
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--bg)] via-[rgba(var(--bg-rgb),0.85)] to-[rgba(var(--bg-rgb),0.25)]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-transparent to-black/60" />
        </>
      )}
      <div className="absolute -left-40 top-1/3 h-[520px] w-[520px] rounded-full bg-[rgba(var(--brand-rgb),0.2)] blur-[140px]" />

      <div className={`relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 ${banner ? 'pt-[35vw] [@media(min-width:1024px)_and_(max-height:760px)]:!pt-7' : 'pt-10'} md:px-6 md:pb-24 md:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12`}>
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className={`${banner ? 'mb-4 md:mb-6 [@media(min-width:1024px)_and_(max-height:760px)]:!mb-3' : 'mb-6'} flex flex-wrap gap-2`}>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white/85 backdrop-blur">
              <MapPin className="h-3.5 w-3.5 text-[var(--mark)]" />
              {presentation.area ? `Serving ${presentation.area.label}` : profile.hero.eyebrow || presentation.location}
            </span>
            {config.site && presentation.rating && (
              <a href="#reviews" className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-3 py-1.5 text-[11px] font-bold tracking-wide text-white/85 backdrop-blur">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {presentation.rating.toFixed(1)}{presentation.reviewCount ? ` · ${presentation.reviewCount} ${tx(presentation.reviewCount === 1 ? 'Google review' : 'Google reviews')}` : ` ${tx('on Google')}`}
              </a>
            )}
            {emergency && presentation.open24 && (
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-200 backdrop-blur">
                <LiveDot />
                Available 24/7
              </span>
            )}
            {presentation.badge && (
              <span className="inline-flex items-center gap-2 rounded-full border border-[rgba(var(--brand-rgb),0.5)] bg-[rgba(var(--brand-rgb),0.15)] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur">
                <BadgeCheck className="h-3.5 w-3.5 text-[var(--mark)]" />
                {presentation.badge}
              </span>
            )}
          </div>
          <h1 style={banner ? headlineSize : undefined} className={`${heading} ${banner ? 'text-[length:clamp(2.2rem,var(--h-phone),5.6rem)] sm:text-[length:var(--h-tablet)] lg:text-[length:var(--h-wide)] [@media(min-width:1024px)_and_(max-height:760px)]:!text-[length:var(--h-short)] ' + (profile.theme.font === 'heritage' || profile.theme.light ? '!leading-[1.02]' : '!leading-[0.9]') : industrial ? 'text-[clamp(3.5rem,18vw,4.6rem)] sm:text-[6rem] lg:text-[7.5rem] !leading-[0.9]' : lines.some((line) => line.text.length > 22) ? 'text-[2.3rem] sm:text-5xl lg:text-[4.1rem]' : 'text-[2.6rem] sm:text-6xl lg:text-[4.9rem]'}`}>
            {lines.map((line) => (
              line.text.includes('*') ? (
                <span key={line.text} className="block">
                  {line.text.split('*').map((part, index) => part && <span key={part} className={index % 2 ? 'text-[var(--mark)]' : metal}>{part}</span>)}
                </span>
              ) : (
                <span key={line.text} className={`block ${line.accent ? 'pr-2 text-[var(--mark)]' : metal}`}>
                  {line.text}
                </span>
              )
            ))}
          </h1>
          <p className={`${banner ? 'mt-4 text-white/85 md:mt-6 [@media(min-width:1024px)_and_(max-height:760px)]:!mt-4 [@media(min-width:1024px)_and_(max-height:760px)]:!max-w-2xl' : 'mt-6 text-white/75'} max-w-xl text-base leading-relaxed md:text-lg`}>{presentation.subheadline}</p>
          {emergency ? (
            <div className="mt-8">
              <div className="flex flex-col gap-3 sm:flex-row">
                {phone && (
                  <a href={`tel:${formatPhoneLink(phone)}`} className={`${brandButton} group relative h-16 px-7 text-base`}>
                    <span className="absolute inset-0 animate-ping rounded-[var(--radius)] bg-[var(--brand)] opacity-20 [animation-duration:2s]" />
                    <Phone className="relative h-5 w-5" strokeWidth={2.75} />
                    <span className="relative text-left leading-tight">
                      {emergency.callCta}
                      <span className="block text-[11px] font-semibold tracking-widest opacity-80">{formatPhoneDisplay(phone)}</span>
                    </span>
                  </a>
                )}
                {profile.hero.primaryHref ? (
                  <button type="button" onClick={() => openTool(profile.hero.primaryHref!)} className={`${ghostButton} h-16 px-7 text-sm`}>
                    {profile.hero.primaryCta}
                    <ArrowRight className="h-4 w-4 text-[var(--mark)]" strokeWidth={3} />
                  </button>
                ) : (
                <button type="button" onClick={() => requestQuote(emergency.requestOption)} className={`${ghostButton} h-16 px-7 text-sm`}>
                  <Navigation className="h-4 w-4 text-[var(--mark)]" />
                  {emergency.requestCta}
                </button>
                )}
              </div>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <button type="button" onClick={() => requestQuote(emergency.secondaryOption)} className="group inline-flex items-center gap-2 text-sm font-bold text-white/75 transition hover:text-white">
                  <Icon name={profile.quote.options.find((item) => item.key === emergency.secondaryOption)?.icon || 'Truck'} className="h-4 w-4 text-[var(--mark)]" />
                  {emergency.secondaryCta}
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </button>
                {profile.hero.directionsCta && (
                  <a href={presentation.directionsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-bold text-white/85 transition hover:text-white">
                    <Navigation className="h-4 w-4 text-[var(--mark)]" />
                    {tx(profile.hero.directionsCta)}
                  </a>
                )}
              </div>
            </div>
          ) : (
          <div className={`${banner ? 'mt-6 md:mt-8 [@media(min-width:1024px)_and_(max-height:760px)]:!mt-5' : 'mt-8'} flex flex-col gap-3 sm:flex-row sm:flex-wrap`}>
            <button type="button" onClick={() => (profile.hero.primaryHref ? openTool(profile.hero.primaryHref) : requestQuote(profile.hero.primaryOption))} className={`${brandButton} group h-14 px-7 text-sm`}>
              {tx(profile.hero.primaryCta)}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" strokeWidth={3} />
            </button>
            {profile.hero.secondaryHref.startsWith('#') ? (
              <button type="button" onClick={() => openTool(profile.hero.secondaryHref as '#parts-finder')} className={`${ghostButton} h-14 px-7 text-sm`}>
                <Icon name={profile.quote.options.find((item) => item.key === profile.hero.secondaryOption)?.icon || profile.logoIcon || 'Wrench'} className="h-4 w-4" />
                {tx(profile.hero.secondaryCta)}
              </button>
            ) : profile.hero.secondaryOption ? (
              <button type="button" onClick={() => requestQuote(profile.hero.secondaryOption)} className={`${ghostButton} h-14 px-7 text-sm`}>
                <Icon name={profile.quote.options.find((item) => item.key === profile.hero.secondaryOption)?.icon || 'Wrench'} className="h-4 w-4" />
                {tx(profile.hero.secondaryCta)}
              </button>
            ) : phone ? (
              <a href={`tel:${formatPhoneLink(phone)}`} className={`${ghostButton} h-14 px-7 text-sm`}>
                <Phone className="h-4 w-4" />
                {tx(profile.hero.secondaryCta) || `Call ${formatPhoneDisplay(phone)}`}
              </a>
            ) : (
              <a href={profile.hero.secondaryHref} className={`${ghostButton} h-14 px-7 text-sm`}>
                {profile.hero.secondaryCta}
              </a>
            )}
            {profile.hero.tertiaryOption && profile.hero.tertiaryCta && (
              <button type="button" onClick={() => requestQuote(profile.hero.tertiaryOption)} className={`${ghostButton} h-14 px-7 text-sm`}>
                <Icon name={profile.quote.options.find((item) => item.key === profile.hero.tertiaryOption)?.icon || 'Wrench'} className="h-4 w-4" />
                {tx(profile.hero.tertiaryCta)}
              </button>
            )}
            {!profile.hero.tertiaryOption && profile.hero.tertiaryCta && phone && (
              <a href={`tel:${formatPhoneLink(phone)}`} className={`${ghostButton} h-14 px-7 text-sm`}>
                <Phone className="h-4 w-4" />
                {tx(profile.hero.tertiaryCta)}
              </a>
            )}
            {profile.hero.textCta && phone && (
              <a href={`sms:${formatSmsLink(phone)}`} className={`${ghostButton} h-14 px-7 text-sm`}>
                <MessageSquare className="h-4 w-4" />
                {profile.hero.textCta}
              </a>
            )}
          </div>
          )}
          {emergency ? null : shopUrl ? (
            <a href={shopUrl} target="_blank" rel="noopener noreferrer" className="group mt-4 inline-flex items-center gap-2 text-sm font-bold text-white/85 transition hover:text-white">
              <ShoppingCart className="h-4 w-4 text-[var(--mark)]" />
              {shopLabel}
              <ArrowUpRight className="h-4 w-4 text-white/50 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
            </a>
          ) : (
            (() => {
              const secondaryIsCall = Boolean(phone) && !profile.hero.secondaryOption && !profile.hero.secondaryHref.startsWith('#')
              const showCall = Boolean((profile.hero.secondaryOption || profile.hero.tertiaryOption) && phone && !secondaryIsCall)
              const showDirections = Boolean(profile.hero.directionsCta)
              if (!showCall && !showDirections) return null
              return (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  {showCall && phone && (
                    <a href={`tel:${formatPhoneLink(phone)}`} className="inline-flex items-center gap-2 text-sm font-bold text-white/85 transition hover:text-white">
                      <Phone className="h-4 w-4 text-[var(--mark)]" />
                      Or call the shop: {formatPhoneDisplay(phone)}
                    </a>
                  )}
                  {showDirections && (
                    <a href={presentation.directionsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-bold text-white/85 transition hover:text-white">
                      <Navigation className="h-4 w-4 text-[var(--mark)]" />
                      {tx(profile.hero.directionsCta || 'Get directions')}
                    </a>
                  )}
                </div>
              )
            })()
          )}

          <div className="mt-9">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-white/45">{tx(profile.quickMatch.kicker)}</p>
            <div className="flex flex-wrap gap-2">
              {profile.quickMatch.items.slice(0, 4).map((match) => (
                <button
                  key={match.id}
                  type="button"
                  onClick={() => openTarget(match) || requestQuote(match.option, match.problem)}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-white/85 backdrop-blur transition hover:border-[var(--brand)] hover:text-white"
                >
                  <Icon name={match.icon} className="h-3.5 w-3.5 text-[var(--mark)]" />
                  {tx(match.problem)}
                </button>
              ))}
            </div>
          </div>

          {!config.site && presentation.rating && (
            <div className="mt-8 flex items-center gap-3">
              <div className="flex">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star key={index} className="h-5 w-5 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <p className="text-sm text-white/75">
                <span className="font-black text-white">{presentation.rating.toFixed(1)}</span> {tx('on Google')}
                {presentation.reviewCount ? ` · ${presentation.reviewCount} ${tx(presentation.reviewCount === 1 ? 'review' : 'reviews')}` : ''}
              </p>
            </div>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }}>
          <QuoteForm />
        </motion.div>
      </div>
    </section>
  )
}

export function QuoteForm() {
  const { config, presentation, profile, request, isPreview } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const { quote } = profile
  const [step, setStep] = useState(0)
  const [option, setOption] = useState<string | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [panels, setPanels] = useState<string[]>([])
  const [photos, setPhotos] = useState<Array<{ name: string; url: string; video?: boolean }>>([])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [contact, setContact] = useState(CONTACT[0])
  const [smsOk, setSmsOk] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const picks = usePartsRequest()
  const concerns = useConcerns()

  const lastNonce = useRef(request.nonce)
  useEffect(() => {
    if (request.nonce === lastNonce.current) return
    lastNonce.current = request.nonce
    setOption(request.option || null)
    const notes = [request.note, request.values?.notes].filter((value, index, all) => Boolean(value) && all.indexOf(value) === index).join(' ')
    setValues((current) => ({ ...current, ...request.values, notes: notes || current.notes || '' }))
    if (request.panels) setPanels(request.panels)
    setStep(request.option ? 1 : 0)
  }, [request])

  const photosRef = useRef(photos)
  photosRef.current = photos
  useEffect(() => () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url)), [])

  const set = (key: string, value: string) => setValues((current) => ({ ...current, [key]: value }))
  const optionLabel = quote.options.find((item) => item.key === option)?.label || ''
  const fields = quote.fields.filter((field) => (!field.showFor || (option && field.showFor.includes(option))) && !(field.fromTool && concerns.some((item) => item.id.startsWith(`${field.key}:`))))
  const cleaning = config.niche === 'cleaning'
  const hasNotesField = fields.some((field) => field.key === 'notes')
  const towns = [config.business.city, ...presentation.areas.map((area) => area.name)].filter(Boolean)

  const addPhotos = (files: FileList | null) => {
    if (!files) return
    const next = Array.from(files)
      .filter((file) => file.type.startsWith('image/') || (quote.video && file.type.startsWith('video/')))
      .slice(0, 4 - photos.length)
      .map((file) => ({ name: file.name, url: URL.createObjectURL(file), video: file.type.startsWith('video/') }))
    setPhotos((current) => [...current, ...next])
  }
  const removePhoto = (url: string) => {
    URL.revokeObjectURL(url)
    setPhotos((current) => current.filter((photo) => photo.url !== url))
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || phone.replace(/\D/g, '').length < 7) return
    if (contact === 'Text me' && !smsOk) return
    setStep(3)
  }

  const chip = (active: boolean) =>
    `${radius} border px-3 py-2 text-xs font-bold transition ${active ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 text-white/75 hover:border-white/40'}`
  const input = `${radius} w-full border border-white/15 bg-black/40 px-3.5 py-3 text-sm text-white placeholder:text-white/40 outline-none transition focus:border-[var(--brand)]`
  const vehicle = [values.year, values.make, values.model].filter(Boolean).join(' ')
  const partLabels = quote.fields.some((field) => field.type === 'parts') ? picks.map((item) => tx(item.label)) : []
  const concernGroups = fields.some((field) => field.type === 'concerns') ? groupConcerns(concerns).map((group) => ({ area: tx(group.area), text: group.items.map((item) => (item.mode ? `${tx(item.label)} (${tx(item.mode)})` : tx(concernText(item)))).join(', ') })) : []
  const fileNoun = photos.some((photo) => photo.video) ? 'file' : 'photo'
  const summary = [
    tx(optionLabel),
    config.site?.truckStudio && option === 'build' && values.concept,
    ...partLabels,
    ...concernGroups.map((group) => `${group.area}: ${group.text}`),
    vehicle,
    ...fields.filter((field) => ['chips', 'multi', 'select', 'location', 'geo'].includes(field.type) && values[field.key] && !vehicle.includes(values[field.key])).map((field) => values[field.key].split(', ').map((item) => tx(item)).join(', ')),
    panels.length ? `${panels.length} panel${panels.length === 1 ? '' : 's'}` : '',
    photos.length ? `${photos.length} ${tx(photos.length === 1 ? fileNoun : `${fileNoun}s`)}` : '',
  ].filter(Boolean)

  const renderField = (field: FormField) => {
    const value = values[field.key] || ''
    switch (field.type) {
      case 'year':
        return (
          <select value={value} onChange={(event) => set(field.key, event.target.value)} aria-label={tx(field.label)} className={`${input} appearance-none`}>
            <option value="">{tx('Year')}</option>
            {YEARS.map((year) => <option key={year} value={year}>{tx(year)}</option>)}
          </select>
        )
      case 'make':
        return (
          <>
            <input value={value} onChange={(event) => set(field.key, event.target.value)} list="specialty-makes" placeholder={tx('Make')} aria-label={tx(field.label)} className={input} />
            <datalist id="specialty-makes">
              {MAKES.map((make) => <option key={make} value={make} />)}
            </datalist>
          </>
        )
      case 'select':
        return (
          <select value={value} onChange={(event) => set(field.key, event.target.value)} aria-label={tx(field.label)} className={`${input} appearance-none`}>
            <option value="">{tx(field.label)}</option>
            {field.options?.map((item) => <option key={item} value={item}>{tx(item)}</option>)}
          </select>
        )
      case 'geo':
        return <GeoField value={value} onChange={(next) => set(field.key, next)} placeholder={field.placeholder} inputClassName={input} />
      case 'textarea':
        return <textarea value={value} onChange={(event) => set(field.key, event.target.value)} rows={field.key === 'concept' ? 4 : 2} placeholder={tx(field.placeholder || field.label)} aria-label={tx(field.label)} className={`${input} resize-none`} />
      case 'chips':
        return (
          <div>
            <p className="mb-2 text-xs font-semibold text-white/55">{tx(field.label)}</p>
            <div className="flex flex-wrap gap-2">
              {field.options?.map((item) => (
                <button key={item} type="button" onClick={() => set(field.key, value === item ? '' : item)} className={chip(value === item)}>{tx(item)}</button>
              ))}
            </div>
          </div>
        )
      case 'multi': {
        const selected = value ? value.split(', ').filter(Boolean) : []
        return (
          <div>
            <p className="mb-2 text-xs font-semibold text-white/55">{tx(field.label)}</p>
            <div className="flex flex-wrap gap-2">
              {field.options?.map((item) => {
                const active = selected.includes(item)
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={config.site?.truckStudio ? active : undefined}
                    onClick={() => set(field.key, (active ? selected.filter((choice) => choice !== item) : [...selected, item]).join(', '))}
                    className={chip(active)}
                  >
                    {tx(item)}
                  </button>
                )
              })}
            </div>
          </div>
        )
      }
      case 'location':
        return config.features?.mobileService ? (
          <div>
            <p className="mb-2 text-xs font-semibold text-white/55">{field.label}</p>
            <div className="flex flex-wrap gap-2">
              {field.options?.map((item) => (
                <button key={item} type="button" onClick={() => set(field.key, item)} className={chip(value === item)}>{item}</button>
              ))}
            </div>
          </div>
        ) : (
          <select value={value} onChange={(event) => set(field.key, event.target.value)} aria-label="Closest town" className={`${input} appearance-none`}>
            <option value="">Closest town</option>
            {towns.map((town) => <option key={town} value={town}>{town}</option>)}
          </select>
        )
      case 'concerns':
        return <ConcernsField label={field.label} />
      case 'parts':
        return <PartsField label={field.label} inputClassName={input} />
      case 'panels':
        return (
          <div className={`${radius} border border-white/10 bg-black/30 p-3`}>
            <p className="mb-2 text-xs font-semibold text-white/55">{field.label}</p>
            <PanelPicker
              compact
              mode="body"
              labels={PANEL_LABELS}
              levels={Object.fromEntries(panels.map((id) => [id, 1]))}
              onTap={(id) => setPanels((current) => (current.includes(id) ? current.filter((panel) => panel !== id) : [...current, id]))}
              show={panels[panels.length - 1]}
              hint=""
            />
            <div className="mt-2 flex min-h-7 flex-wrap content-start gap-1.5" aria-live="polite">
              {panels.length ? (
                panels.map((id) => (
                  <button key={id} type="button" aria-label={`Remove ${PANEL_LABELS[id]}`} onClick={() => setPanels((current) => current.filter((panel) => panel !== id))} className={`${radius} min-h-9 bg-[rgba(var(--brand-rgb),0.28)] px-2.5 text-[13px] font-semibold text-white`}>{PANEL_LABELS[id]} ×</button>
                ))
              ) : (
                <p className="text-[13px] leading-relaxed text-white/70">Tap the damaged panels on the car.</p>
              )}
            </div>
          </div>
        )
      default:
        return <input value={value} onChange={(event) => set(field.key, event.target.value)} placeholder={tx(field.placeholder || field.label)} aria-label={tx(field.label)} className={input} />
    }
  }

  const grouped: Array<FormField[]> = []
  fields.forEach((field) => {
    const last = grouped[grouped.length - 1]
    if (field.half && last?.length === 1 && last[0].half) last.push(field)
    else grouped.push([field])
  })

  return (
    <div id="quote" className={`${radius} relative scroll-mt-36 overflow-hidden border border-white/10 bg-[rgba(var(--surface-rgb),0.95)] shadow-2xl shadow-black/70 backdrop-blur`}>
      <div className="h-1 bg-gradient-to-r from-[var(--brand)] via-[var(--accent)] to-[var(--brand)]" />
      <div className="p-5 md:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className={`${heading} text-xl text-white`}>{tx(quote.title)}</p>
            <p className="mt-1 text-xs text-white/55">{tx(quote.subtitle)}</p>
          </div>
          {step < 3 && <span className={`${radius} border border-white/15 px-2 py-1 text-[11px] font-bold text-white/55`}>{step + 1}/3</span>}
        </div>
        {step < 3 && (
          <div className="mb-5 grid grid-cols-3 gap-1.5">
            {[0, 1, 2].map((index) => (
              <span key={index} className={`h-1 rounded-full transition-colors duration-300 ${index <= step ? 'bg-[var(--brand)]' : 'bg-white/10'}`} />
            ))}
          </div>
        )}

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div key="option" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>
              <p className="mb-3 text-sm font-semibold text-white/85">{tx(quote.optionsTitle)}</p>
              <div className="grid grid-cols-2 gap-2">
                {quote.options.filter((item) => !item.hidden).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setOption(item.key)
                      setStep(1)
                    }}
                    className={`${radius} flex items-center gap-2.5 border px-3 py-3 text-left text-[13px] font-semibold transition ${option === item.key ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.1)] text-white' : 'border-white/15 text-white/85 hover:border-[rgba(var(--brand-rgb),0.6)] hover:bg-white/[0.03]'}`}
                  >
                    <Icon name={item.icon} className="h-5 w-5 shrink-0 text-[var(--mark)]" />
                    {tx(item.label)}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {step === 1 && option && (
            <motion.div key="details" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} className="space-y-3.5">
              <p className="flex items-center gap-2 text-sm font-semibold text-white/85">
                <CheckCircle2 className="h-4 w-4 text-[var(--mark)]" />
                {tx(optionLabel)}
              </p>
              {grouped.map((group) =>
                group.length === 2 ? (
                  <div key={group[0].key} className="grid grid-cols-2 gap-2">
                    {group.map((field) => <div key={field.key}>{renderField(field)}</div>)}
                  </div>
                ) : (
                  <div key={group[0].key}>{renderField(group[0])}</div>
                ),
              )}
              {!hasNotesField && values.notes && (
                <textarea value={values.notes} onChange={(event) => set('notes', event.target.value)} rows={2} aria-label={tx('Notes')} className={`${input} resize-none`} />
              )}
              {quote.photo && (
                <div>
                  <input ref={fileInput} type="file" accept={quote.video ? 'image/*,video/*' : 'image/*'} multiple className="hidden" onChange={(event) => { addPhotos(event.target.files); event.target.value = '' }} />
                  <div className="flex flex-wrap items-center gap-2">
                    {photos.map((photo) => (
                      <span key={photo.url} className={`${radius} relative h-14 w-14 overflow-hidden border border-white/15`}>
                        {photo.video
                          ? <video src={photo.url} muted playsInline preload="metadata" aria-label={photo.name} className="h-full w-full object-cover" />
                          // eslint-disable-next-line @next/next/no-img-element
                          : <img src={photo.url} alt={photo.name} className="h-full w-full object-cover" />}
                        <button type="button" aria-label={tx('Remove photo')} onClick={() => removePhoto(photo.url)} className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white">
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    {photos.length < 4 && (
                      <button type="button" onClick={() => fileInput.current?.click()} className={`${radius} flex min-h-14 flex-1 items-center justify-center gap-2 border border-dashed border-white/25 px-3 py-3 text-xs font-semibold text-white/70 transition hover:border-[var(--brand)] hover:text-white`}>
                        <Camera className="h-4 w-4 text-[var(--mark)]" />
                        {tx(photos.length ? (quote.video ? 'Add another' : 'Add another photo') : (option && quote.photoLabels?.[option]) || quote.photoLabel || 'Add a photo or video (optional)')}
                      </button>
                    )}
                  </div>
                </div>
              )}
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setStep(0)} aria-label={tx('Back')} className={`${radius} flex h-12 w-12 items-center justify-center border border-white/15 text-white/75 hover:border-white/40`}>
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => { setStep(2); if (config.site?.truckStudio || config.site?.paintStudio) scrollToQuote() }} className={`${brandButton} h-12 flex-1 text-sm`}>
                  {tx('Continue')}
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
              </div>
            </motion.div>
          )}

          {step === 2 && option && (
            <motion.form key="contact" onSubmit={submit} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} className="space-y-3.5">
              <div className={`${radius} border border-white/10 bg-black/30 p-3 text-xs leading-relaxed text-white/55`}>
                <span className="font-bold text-white">{summary[0]}</span>
                {summary.slice(1).map((item) => ` · ${item}`)}
              </div>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder={tx('Your name')} autoComplete="name" className={input} required />
              <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder={tx('Phone number')} type="tel" autoComplete="tel" className={input} required />
              <div className="flex gap-2">
                {CONTACT.map((value) => (
                  <button key={value} type="button" onClick={() => setContact(value)} className={chip(contact === value)}>{tx(value)}</button>
                ))}
              </div>
              {contact === 'Text me' && (
                <label className="flex items-start gap-2 text-xs leading-relaxed text-white/70">
                  <input type="checkbox" checked={smsOk} onChange={(event) => setSmsOk(event.target.checked)} className="mt-0.5" required />
                  {tx('I agree to receive a text about this request.')}
                </label>
              )}
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setStep(1)} aria-label={tx('Back')} className={`${radius} flex h-12 w-12 items-center justify-center border border-white/15 text-white/75 hover:border-white/40`}>
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button type="submit" className={`${brandButton} h-12 flex-1 text-sm`}>
                  {tx(quote.submit)}
                </button>
              </div>
              <p className="text-center text-[11px] text-white/45">
                {tx(isPreview ? 'Preview demo. Nothing is sent and photos stay on your device.' : 'We reply with next steps and an estimate. No spam.')}
              </p>
            </motion.form>
          )}

          {step === 3 && option && (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="py-6 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand)]">
                <CheckCircle2 className="h-7 w-7 text-[var(--on-brand)]" strokeWidth={2.5} />
              </span>
              <p className={`${heading} mt-4 text-2xl text-white`}>{tx(quote.ticket?.heading || 'Request received')}</p>
              <p className="mx-auto mt-2 max-w-xs text-sm text-white/55">
                {isPreview
                  ? `${tx(cleaning ? 'In the live site, this goes straight to your phone and CRM with the' : 'In the live site, this goes straight to the shop’s phone and CRM with the')} ${tx(quote.summaryNoun)} ${tx('details and photos.')}`
                  : `${tx("Thanks")} ${name.split(' ')[0]}. ${tx("We'll")} ${tx(contact === 'Text me' ? 'text' : 'call')} ${tx('you about your')} ${tx(quote.summaryNoun)} ${tx('request')}.`}
              </p>
              {quote.ticket && (
                <div data-ticket className={`${radius} mt-5 overflow-hidden border border-white/15 bg-black/40 text-left`}>
                  <p className={`${heading} flex items-center justify-between gap-3 bg-[var(--brand)] px-4 py-2.5 text-lg text-[var(--on-brand)]`}>
                    {tx(quote.ticket.title)}
                    <span className="text-sm">{partLabels.length ? `${partLabels.length} ${tx(partLabels.length === 1 ? 'part' : 'parts')}` : concernGroups.length && !cleaning ? `${concerns.length} ${tx(concerns.length === 1 ? 'concern' : 'concerns')}` : ''}</span>
                  </p>
                  <dl className="divide-y divide-white/10 text-sm">
                    {([
                      ['Request', tx(optionLabel)],
                      ['Parts', partLabels.join(', ')],
                      ...concernGroups.map((group) => [group.area, group.text]),
                      ['Vehicle', vehicle],
                      ...fields.filter(field => field.key === 'concept' || (config.site?.truckStudio && field.type === 'multi')).map(field => [field.label, values[field.key]]),
                      ...fields.filter((field) => (field.type === 'text' && field.key !== 'model') || (concernGroups.length > 0 && field.type === 'select')).map((field) => [field.label, values[field.key] || '']),
                      ['Details', values.notes || ''],
                      [fileNoun === 'file' ? 'Files' : 'Photos', photos.length ? `${photos.length} attached` : ''],
                      ['Customer', `${name} · ${phone}`],
                      ['Reply by', contact === 'Text me' ? 'Text' : 'Phone call'],
                    ] as Array<[string, string]>).filter(([, value]) => value).map(([label, value]) => (
                      <div key={label} className="grid grid-cols-[84px_1fr] gap-3 px-4 py-2.5">
                        <dt className="text-white/60">{tx(label)}</dt>
                        <dd className="min-w-0 break-words font-semibold text-white">{tx(value)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
              {config.business.phone && (
                <a href={`tel:${formatPhoneLink(config.business.phone)}`} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[var(--mark)]">
                  <Phone className="h-4 w-4" />
                  {tx('Need it now? Call')} {formatPhoneDisplay(config.business.phone)}
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setStep(0)
                  setPanels([])
                  partsRequest.clear()
                  concernsRequest.clear()
                  setValues({})
                }}
                className="mt-4 block w-full text-xs font-semibold text-white/45 hover:text-white/75"
              >
                {tx('Start another request')}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
