'use client'

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ArrowUpRight, Menu, Navigation, Phone, Star, X } from 'lucide-react'
import { pexels } from '@/lib/previews/specialty/presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { QuoteForm, useOpenStatus } from './Hero'
import { openTarget, openTool } from './concerns-store'
import { LanguageSwitch, useLocale } from './locale'
import { Wordmark } from './Wordmark'
import { Reveal, radius, useHeading, useSpecialty } from './shared'

// The page for cleaners. Big fields of the business's own colors, photos nobody writes over, and no card grids.
// Colors: --bg page, --block the big field, --pop the second field, --brand buttons. Inside .on-block and
// .on-pop the text and buttons switch to what reads on that field (day.css).

/** Average letter width in em, so a headline line always fits its column. */
const LETTER: Record<string, number> = { fresh: 0.54, soft: 0.53, bold: 0.64, round: 0.53, classic: 0.56, industrial: 0.43, sport: 0.46, heritage: 0.6 }
const button = `${radius} inline-flex h-14 items-center justify-center gap-2.5 whitespace-nowrap bg-[var(--brand)] px-7 text-base font-bold text-[var(--on-brand)] transition hover:brightness-110 active:scale-[0.98]`
const wide = 'mx-auto w-full max-w-[88rem] px-5 md:px-10'
const h2 = 'text-[2.3rem] sm:text-5xl lg:text-[3.75rem] !leading-[1.02] text-white text-balance'

function useStart() {
  const { profile, requestQuote } = useSpecialty()
  return () => (profile.hero.primaryHref ? openTool(profile.hero.primaryHref) : requestQuote(profile.hero.primaryOption))
}

/** Width of a line, in letters, once it is broken at its best spot. */
function breakAt(line: string) {
  const words = line.split(' ')
  return Math.min(...words.map((_, at) => Math.max(words.slice(0, at + 1).join(' ').length, words.slice(at + 1).join(' ').length)))
}

export const hasReviews = ({ rating, reviews }: { rating?: number; reviews: unknown[] }) => Boolean(rating || reviews.length)

export function DayHeader() {
  const { config, presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const [open, setOpen] = useState(false)
  const phone = config.business.phone
  const links = [
    { href: '#services', label: 'Services' },
    ...(presentation.modules.includes('gallery') && (profile.theme.day?.layout !== 'splash' || !presentation.gallery.isExample) ? [{ href: '#gallery', label: 'Photos' }] : []),
    { href: '#about', label: 'About' },
    ...(profile.theme.day?.layout !== 'splash' || hasReviews(presentation) ? [{ href: '#reviews', label: 'Reviews' }] : []),
    { href: '#visit', label: 'Area' },
  ]
  return (
    <header className="fixed inset-x-0 top-[var(--preview-bar,0px)] z-40 bg-[var(--bg)]">
      <div className={`${wide} flex h-[4.5rem] items-center justify-between gap-2 md:h-[5.5rem] md:gap-4`}>
        <a href={presentation.area ? `/p/${config.slug}` : '#top'} className="min-w-0">
          {config.branding.logoUrl ? (
            <span className={profile.logoPlate === 'light' ? `${radius} inline-flex items-center bg-[#fff] px-2 py-1` : 'contents'}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={config.branding.logoUrl} alt={config.branding.logoAlt || config.business.name} className="h-12 w-auto max-w-[190px] object-contain md:h-16 md:max-w-[260px]" />
            </span>
          ) : profile.wordmark ? <Wordmark spec={profile.wordmark} /> : <span className={`${profile.theme.heading} text-2xl text-white`}>{config.business.name}</span>}
        </a>
        <nav className="hidden items-center gap-8 lg:flex">
          {links.map((link) => <a key={link.href} href={link.href} className="text-[15px] font-semibold text-white/80 underline-offset-8 transition hover:text-white hover:underline">{tx(link.label)}</a>)}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitch />
          {phone && (
            <a href={`tel:${formatPhoneLink(phone)}`} className={`${radius} inline-flex h-11 items-center gap-2 bg-[var(--brand)] px-3.5 text-[15px] font-bold text-[var(--on-brand)] transition hover:brightness-110 md:h-12 md:px-5`}>
              <Phone className="hidden h-4 w-4 md:block" strokeWidth={2.5} /><span className="md:hidden">{tx('Call')}</span><span className="hidden md:inline">{formatPhoneDisplay(phone)}</span>
            </a>
          )}
          <button type="button" aria-label={tx('Menu')} aria-expanded={open} onClick={() => setOpen((value) => !value)} className="-mr-2 flex h-11 w-10 items-center justify-center text-white lg:hidden">{open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}</button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-white/15 bg-[var(--bg)] px-5 py-3 lg:hidden">
          {links.map((link) => <a key={link.href} href={link.href} onClick={() => setOpen(false)} className="block py-3 text-lg font-bold text-white">{tx(link.label)}</a>)}
        </nav>
      )}
    </header>
  )
}

export function DayHero() {
  const { config, presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const still = Boolean(useReducedMotion())
  const start = useStart()
  const layout = profile.theme.day?.layout || 'split'
  const phone = config.business.phone
  const custom = profile.hero.lines?.map((line) => line.replace(/\*/g, ''))
  const lines = custom && custom.join(' ').toLowerCase() === presentation.headline.toLowerCase() ? custom : [presentation.headline]
  const letter = LETTER[profile.theme.font || 'fresh'] || 0.55
  const full = Math.max(9, ...lines.map((line) => line.length))
  // Beside or above a photo a line may break once, so the letters can be much bigger.
  const broken = Math.max(8, ...lines.map((line) => breakAt(line)))
  // On a phone at most one of the two lines breaks, so the button stays on the first screen.
  const once = Math.max(8, Math.min(full, ...lines.map((_, at) => Math.max(...lines.map((line, index) => (index === at && lines.length < 3 ? breakAt(line) : line.length))))))
  const longest = (layout === 'split' ? broken : layout === 'poster' ? once : full) * letter
  const longestPhone = (layout === 'banner' ? broken : once) * letter
  const [column, cap, tall] = layout === 'banner' ? [90, 8, lines.length > 2 ? 10.5 : 14] : layout === 'poster' ? [41, 5.2, 9] : [39, 6.2, 10.5]
  const size = { ['--h' as string]: `min(${cap}rem, ${(column / longest).toFixed(2)}vw, ${tall}svh)`, ['--h-phone' as string]: `min(4.4rem, ${((layout === 'poster' ? 80 : 88) / longestPhone).toFixed(2)}vw)` }
  const mobilePhoto = profile.hero.imageMobile && !config.hero?.backgroundImage ? profile.hero.imageMobile : undefined

  const place = (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] font-semibold text-white/85">
      <span>{presentation.area ? `Serving ${presentation.area.label}` : profile.hero.eyebrow || presentation.location}</span>
      {presentation.rating && (
        <a href="#reviews" className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline">
          <Star className="h-4 w-4 fill-current" />{presentation.rating.toFixed(1)}{presentation.reviewCount ? `, ${presentation.reviewCount} ${tx(presentation.reviewCount === 1 ? 'Google review' : 'Google reviews')}` : ` ${tx('on Google')}`}
        </a>
      )}
    </p>
  )
  const title = <h1 style={size} className={`${heading} text-[length:var(--h-phone)] !leading-[0.98] text-white md:text-[length:var(--h)]`}>{lines.map((line) => <span key={line} className="block text-balance">{line}</span>)}</h1>
  const text = <p className="max-w-[34rem] text-base leading-relaxed text-white/90 md:text-lg">{presentation.subheadline}</p>
  const actions = (
    <div className="flex flex-col gap-x-7 gap-y-3 sm:flex-row sm:items-center">
      <button type="button" onClick={start} className={`${button} group`}>{tx(profile.hero.primaryCta)}<ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" strokeWidth={2.5} /></button>
      {phone && <a href={`tel:${formatPhoneLink(phone)}`} className="hidden items-center gap-2 text-lg font-bold text-white underline decoration-2 underline-offset-[6px] transition hover:decoration-4 sm:inline-flex">{formatPhoneDisplay(phone)}</a>}
    </div>
  )
  const photo = (className: string) => (
    <picture className="contents">
      {mobilePhoto && layout !== 'banner' && <source media="(max-width: 767px)" srcSet={mobilePhoto} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={presentation.heroImage} alt="" style={{ objectPosition: profile.hero.focus || '70% 50%' }} className={`w-full object-cover ${className}`} />
    </picture>
  )
  const rise = (delay: number) => ({ initial: still ? false as const : { opacity: 0, y: 26 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] as const } })
  const top = 'pt-[4.5rem] md:pt-[5.5rem]'

  if (layout === 'banner') return (
    <section id="top" className={`${top} bg-[var(--bg)]`}>
      <div className={`${wide} pb-8 pt-7 md:pb-10 md:pt-8`}>
        <motion.div {...rise(0)} className="[&_h1]:text-[var(--mark)]">{title}</motion.div>
        <motion.div {...rise(0.1)} className="mt-5 grid items-end gap-5 md:mt-7 lg:grid-cols-[1fr_auto] lg:gap-16">
          <div className="grid gap-3">{text}{place}</div>
          {actions}
        </motion.div>
      </div>
      <motion.div initial={still ? false : { clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} transition={{ duration: 0.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}>
        {photo('h-[62vw] md:h-[clamp(20rem,58svh,40rem)]')}
      </motion.div>
    </section>
  )

  if (layout === 'poster') return (
    <section id="top" className={`${top} relative bg-[var(--bg)]`}>
      <div className="relative md:h-[clamp(34rem,calc(100svh-8rem),52rem)]">
        {photo('h-[50vw] md:absolute md:inset-0 md:h-full')}
        <motion.div {...rise(0.1)} className="on-block relative -mt-14 ml-0 mr-5 grid gap-4 bg-[var(--block)] px-5 pb-7 pt-6 md:absolute md:bottom-0 md:left-0 md:m-0 md:w-[50vw] md:gap-6 md:px-10 md:pb-24 md:pt-9 lg:pb-28">
          {title}{text}{actions}{place}
        </motion.div>
      </div>
    </section>
  )

  return (
    <section id="top" className={`${top} on-block bg-[var(--block)]`}>
      <div className="grid md:min-h-[clamp(34rem,calc(100svh-8rem),52rem)] md:grid-cols-2">
        <div className="order-2 flex flex-col justify-center gap-4 px-5 pb-9 pt-6 md:order-1 md:gap-7 md:py-10 md:pl-10 md:pr-12 min-[1500px]:pl-[calc(50vw-41.5rem)]">
          <motion.div {...rise(0)}>{title}</motion.div>
          <motion.div {...rise(0.08)} className="grid gap-5 md:gap-7">{text}{actions}{place}</motion.div>
        </div>
        <div className="relative order-1 overflow-hidden md:order-2">
          <motion.div initial={still ? false : { scale: 1.08 }} animate={{ scale: 1 }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }} className="h-full">{photo('h-[48vw] md:absolute md:inset-0 md:h-full')}</motion.div>
        </div>
      </div>
    </section>
  )
}

/** What customers say, said the way they say it. Each one opens the tool in the right place. */
export function DayProblems() {
  const { profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const { quickMatch } = profile
  const looks = ['on-block bg-[var(--block)] text-[var(--block)]', 'on-pop bg-[var(--pop)] text-[var(--pop)]', 'on-pop bg-[var(--pop)] text-[var(--pop)]', 'on-block bg-[var(--block)] text-[var(--block)]']
  return (
    <section id="problems" className="scroll-mt-20 bg-[var(--bg)] py-20 md:py-32">
      <div className={`${wide} grid gap-10 lg:grid-cols-[0.8fr_1.6fr] lg:gap-16`}>
        <Reveal><h2 className={`${heading} ${h2}`}>{tx(quickMatch.title[0])} {tx(quickMatch.title[1])}</h2></Reveal>
        <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2">
          {quickMatch.items.map((item, index) => (
            <Reveal key={item.id} delay={index * 0.07} className={`${index % 2 ? 'ml-8 sm:ml-0 sm:translate-y-12' : 'mr-8 sm:mr-0'}`}>
              <button type="button" data-problem={item.id} onClick={() => openTarget(item) || requestQuote(item.option, item.problem)} className={`day-bubble ${index % 2 ? 'day-bubble-right' : ''} ${looks[index % 4]} group flex min-h-[10.5rem] w-full flex-col justify-between gap-6 p-6 text-left transition-transform duration-300 hover:-translate-y-1.5 md:min-h-[13rem] md:p-8`}>
                <span className={`${heading} text-[1.65rem] !leading-[1.08] text-white md:text-[2.1rem]`}>{tx(item.problem)}</span>
                <span className="flex items-center gap-2 text-[15px] font-bold text-white/90">{tx(item.cta || item.detail)}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" strokeWidth={2.5} /></span>
              </button>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/** A plain list. The photo beside it follows the row you are on. */
export function DayServices() {
  const { presentation, profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const [active, setActive] = useState(0)
  const rows = presentation.services
  const open = (service: (typeof rows)[number]) => openTarget(profile.services.find((item) => item.key === service.key)) || requestQuote(service.option, service.name)
  return (
    <section id="services" className="scroll-mt-20 bg-[var(--surface)] py-20 md:py-32">
      <div className={`${wide} grid gap-10 lg:grid-cols-[1fr_1.35fr] lg:gap-20`}>
        <div>
          <div className="lg:sticky lg:top-36">
            <Reveal><h2 className={`${heading} ${h2}`}>{tx(profile.copy.servicesTitle[0])} {tx(profile.copy.servicesTitle[1])}</h2></Reveal>
            <div aria-hidden className={`${radius} relative mt-10 hidden aspect-[4/3.4] overflow-hidden lg:block`}>
              {rows.map((service, index) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={service.name} src={service.image} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 ${index === active ? 'opacity-100' : 'scale-105 opacity-0'}`} />
              ))}
            </div>
          </div>
        </div>
        <ul className="border-t-2 border-white/90">
          {rows.map((service, index) => (
            <li key={service.name} className="border-b border-white/20">
              <button type="button" data-service={service.key} onClick={() => open(service)} onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)} className="group grid w-full grid-cols-[1fr_5.5rem] items-start gap-4 py-6 text-left md:py-8 lg:grid-cols-[1fr_2.5rem]">
                <span>
                  <span className={`${heading} block text-[1.6rem] !leading-[1.1] text-white transition-colors group-hover:text-[var(--mark)] md:text-[2.1rem]`}>{service.name}</span>
                  <span className="mt-2.5 block max-w-[38rem] text-base leading-relaxed text-white/80">{service.description}</span>
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={service.image} alt="" loading="lazy" className={`${radius} mt-1 aspect-square w-full object-cover lg:hidden`} />
                <ArrowRight className="mt-1.5 hidden h-7 w-7 text-white/40 transition group-hover:translate-x-1.5 group-hover:text-[var(--mark)] lg:block" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** Photos from edge to edge. The one under the pointer opens up. */
export function DayGallery() {
  const { presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const [active, setActive] = useState(0)
  const items = presentation.gallery.items.slice(0, 5)
  return (
    <section id="gallery" className="scroll-mt-20 overflow-hidden bg-[var(--surface)] pb-0">
      <Reveal className={`${wide} pb-8`}><h2 className={`${heading} ${h2}`}>{tx(profile.gallery?.title || 'The work')}</h2></Reveal>
      <div className="day-strip flex snap-x snap-mandatory overflow-x-auto md:h-[38rem] md:overflow-visible">
        {items.map((item, index) => (
          <figure key={item.image} onMouseEnter={() => setActive(index)} className={`relative h-[26rem] w-[80vw] shrink-0 snap-center overflow-hidden transition-[flex-grow] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] md:h-full md:w-auto md:shrink md:basis-0 ${index === active ? 'md:grow-[2.6]' : 'md:grow'}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.image} alt={tx(item.title)} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <figcaption className={`absolute bottom-0 left-0 max-w-full bg-[var(--bg)] px-4 py-2.5 text-[15px] font-semibold text-white transition-opacity duration-300 ${index === active ? '' : 'md:opacity-0'}`}>{tx(item.title)}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}

export function DaySteps() {
  const { profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const data = profile.paint
  if (!data) return null
  return (
    <section className="on-pop bg-[var(--pop)] py-20 md:py-28">
      <div className={wide}>
        <Reveal><h2 className={`${heading} ${h2} max-w-3xl`}>{tx(data.title[0])} {tx(data.title[1])}</h2></Reveal>
        <ol className="mt-12 grid gap-10 md:mt-16 md:grid-cols-3 md:gap-8">
          {data.steps.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.08}>
              <li className="border-t-2 border-white/90 pt-5">
                <p className={`${heading} text-[1.6rem] !leading-[1.1] text-white md:text-[1.9rem]`}>{index + 1}. {tx(step.title)}</p>
                <p className="mt-3 max-w-sm text-base leading-relaxed text-white/85">{tx(step.text)}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function DayAbout() {
  const { presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const [first, ...more] = presentation.about
  return (
    <section id="about" className="scroll-mt-20 bg-[var(--bg)]">
      <div className="grid lg:grid-cols-[1fr_1.15fr]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={pexels(profile.images.about, 1400)} alt="" loading="lazy" className="h-[72vw] w-full object-cover lg:h-full lg:min-h-[44rem]" />
        <div className="flex flex-col justify-center px-5 py-16 md:px-10 lg:py-24 lg:pl-20 lg:pr-[max(2.5rem,calc(50vw-41.5rem))]">
          <Reveal>
            <h2 className={`${heading} ${h2}`}>{profile.copy.whyTitle.join(' ')}</h2>
            {first && <p className="mt-7 text-xl leading-relaxed text-white/90 md:text-[1.4rem] md:leading-[1.55]">{first}</p>}
            {more.map((paragraph) => <p key={paragraph.slice(0, 32)} className="mt-5 text-[17px] leading-relaxed text-white/80">{paragraph}</p>)}
          </Reveal>
          <ul className="mt-10 grid gap-x-10 border-t-2 border-white/90 sm:grid-cols-2">
            {profile.copy.facts.map((fact) => <li key={fact} className="border-b border-white/20 py-4 text-[17px] font-bold text-white">{tx(fact)}</li>)}
          </ul>
        </div>
      </div>
    </section>
  )
}

export function DayReviews() {
  const { config, presentation } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const { rating, reviewCount, reviews } = presentation
  if (config.features?.showReviews === false && !reviews.length && !rating) return null
  const link = 'inline-flex items-center gap-1.5 text-lg font-bold text-white underline decoration-2 underline-offset-[6px] transition hover:decoration-4'
  return (
    <section id="reviews" className={`scroll-mt-20 ${rating ? 'on-block bg-[var(--block)]' : 'bg-[var(--surface)] !py-14'} py-16 md:py-24`}>
      <div className={wide}>
        <Reveal className="grid items-end gap-8 lg:grid-cols-[auto_1fr_auto] lg:gap-14">
          {rating ? (
            <p className={`${heading} flex items-center gap-4 text-[7rem] !leading-[0.8] text-white md:text-[11rem]`}>{rating.toFixed(1)}<Star className="h-14 w-14 fill-current md:h-20 md:w-20" /></p>
          ) : <h2 className={`${heading} ${h2}`}>{tx('See what people say')} {tx('on Google')}</h2>}
          {rating ? <p className="max-w-xs text-xl leading-snug text-white/90 md:text-2xl">{reviewCount ? `${reviewCount} ${tx(reviewCount === 1 ? 'Google review' : 'Google reviews')}` : tx('Google rating')}</p> : <span className="hidden lg:block" />}
          <div className="flex flex-wrap gap-x-8 gap-y-4">
            {presentation.profileUrl && <a href={presentation.profileUrl} target="_blank" rel="noopener noreferrer" className={link}>{tx('Read reviews on Google')}<ArrowUpRight className="h-5 w-5" /></a>}
            {presentation.reviewUrl && <a href={presentation.reviewUrl} target="_blank" rel="noopener noreferrer" className={link}>{tx('Leave a review')}</a>}
          </div>
        </Reveal>
        {reviews.length > 0 && (
          <div className="mt-14 grid gap-10 md:grid-cols-2">
            {reviews.slice(0, 4).map((review) => (
              <figure key={review.name + review.text.slice(0, 20)} className="border-t-2 border-white/90 pt-5">
                <blockquote className="text-xl leading-relaxed text-white">&ldquo;{review.text}&rdquo;</blockquote>
                <figcaption className="mt-4 text-[15px] font-bold text-white/75">{review.name}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export function DayVisit() {
  const { config, presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const today = useOpenStatus(presentation.hours)
  const base = `/p/${config.slug}`
  return (
    <section id="visit" className="scroll-mt-20 bg-[var(--surface)]">
      <div className="grid lg:grid-cols-[1.15fr_1fr]">
        <div className="px-5 py-16 md:px-10 lg:py-28 lg:pl-[max(2.5rem,calc(50vw-41.5rem))] lg:pr-16">
          <Reveal>
            <h2 className={`${heading} ${h2}`}>{(profile.visit?.title || [presentation.area ? `Serving ${presentation.area.name} from` : 'Find us in', presentation.location]).map((part) => tx(part)).join(' ')}</h2>
            <p className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xl font-semibold md:text-2xl">
              {[...(presentation.area ? [{ slug: '', name: config.business.city }] : []), ...presentation.areas].map((area) => <a key={area.slug} href={area.slug ? `${base}/${area.slug}` : base} aria-current={presentation.area?.slug === area.slug ? 'page' : undefined} className="text-white underline decoration-white/25 decoration-2 underline-offset-[6px] transition hover:decoration-[var(--mark)]">{area.name}</a>)}
            </p>
          </Reveal>
          <div className="mt-10 grid gap-8 sm:grid-cols-2">
            <div className="space-y-3 text-[17px] font-semibold text-white">
              <p>{config.business.address && !profile.visit?.hideAddress ? config.business.address : profile.visit?.note || presentation.location}</p>
              {config.business.phone && <p><a href={`tel:${formatPhoneLink(config.business.phone)}`} className="underline decoration-2 underline-offset-4">{formatPhoneDisplay(config.business.phone)}</a></p>}
              {config.business.email && <p><a href={`mailto:${config.business.email}`} className="break-all underline decoration-2 underline-offset-4">{config.business.email}</a></p>}
              {!profile.visit?.hideDirections && config.business.address && <p><a href={presentation.directionsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2"><Navigation className="h-4 w-4" />{tx('Get directions')}</a></p>}
            </div>
            {presentation.hours ? (
              <table className="w-full text-base">
                <tbody>{presentation.hours.map((row) => <tr key={row.day} className={today?.day === row.day ? 'font-bold text-white' : 'text-white/75'}><td className="py-1">{tx(row.label)}</td><td className="py-1 text-right">{tx(row.hours)}</td></tr>)}</tbody>
              </table>
            ) : config.hours ? <p className="text-[17px] text-white/85">{config.hours}</p> : null}
          </div>
        </div>
        <iframe title={`Service area map for ${config.business.name}`} src={`https://www.google.com/maps?q=${presentation.mapEmbedQuery}&output=embed`} loading="lazy" className={`block h-[24rem] w-full lg:h-full lg:min-h-[36rem] ${profile.theme.light ? '' : 'grayscale invert-[0.9] hue-rotate-180'}`} />
      </div>
    </section>
  )
}

/** The last question and the form that answers it. */
export function DayClose() {
  const { config, profile } = useSpecialty()
  const heading = useHeading()
  const phone = config.business.phone
  return (
    <section className="on-block bg-[var(--block)] py-20 md:py-28">
      <div className={`${wide} grid items-start gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20`}>
        <Reveal className="lg:sticky lg:top-36">
          <h2 className={`${heading} text-[2.9rem] !leading-[0.98] text-white text-balance sm:text-6xl lg:text-[5.25rem]`}>{profile.copy.finalTitle}</h2>
          {phone && <a href={`tel:${formatPhoneLink(phone)}`} className={`${heading} mt-8 inline-block text-[1.9rem] text-white underline decoration-2 underline-offset-8 transition hover:decoration-4 md:text-4xl`}>{formatPhoneDisplay(phone)}</a>}
        </Reveal>
        <div className="on-page"><QuoteForm /></div>
      </div>
    </section>
  )
}
