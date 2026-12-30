'use client'

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { pexels } from '@/lib/previews/specialty/presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { openTarget, openTool } from './concerns-store'
import { useLocale } from './locale'
import { Reveal, useHeading, useSpecialty } from './shared'

// look.layout "splash": the loud, playful page for a cleaner with a sense of humor. Three full colors,
// soap bubbles that pop, stickers and waves. It only draws what differs, the rest comes from Day.tsx.

const wide = 'mx-auto w-full max-w-[88rem] px-5 md:px-10'
const h2 = 'text-[2.6rem] sm:text-6xl lg:text-[4.5rem] !leading-[0.98] text-white text-balance'
/** Turquoise, yellow, coral, in turn. */
const FIELDS = ['on-block bg-[var(--block)]', 'on-pop bg-[var(--pop)]', 'on-coral bg-[var(--page-brand)]']

/** The edge between two colors. It takes the color of the section it belongs to. */
function Wave({ color, flip = false }: { color: string; flip?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 1440 80" preserveAspectRatio="none" className={`pointer-events-none absolute inset-x-0 bottom-full z-[1] -mb-px h-8 w-full md:h-16 ${flip ? '-scale-x-100' : ''}`}>
      <path d="M0 48C160 4 330 0 520 34S900 84 1100 46 1370 14 1440 30V80H0Z" fill={color} />
    </svg>
  )
}

const BUBBLES = [
  { left: '3%', size: 58, time: 15, wait: -2 }, { left: '15%', size: 30, time: 12, wait: -8 }, { left: '29%', size: 44, time: 17, wait: -12 },
  { left: '43%', size: 74, time: 19, wait: -5 }, { left: '55%', size: 34, time: 13, wait: -10 }, { left: '70%', size: 52, time: 16, wait: -14 },
  { left: '84%', size: 38, time: 14, wait: -4 }, { left: '94%', size: 64, time: 18, wait: -9 },
]

/** Soap bubbles that rise through a section. A tap pops one, and a new one follows. */
function Bubbles({ count = BUBBLES.length }: { count?: number }) {
  const [popped, setPopped] = useState<Record<number, boolean>>({})
  const pop = (index: number) => {
    if (popped[index]) return
    setPopped((value) => ({ ...value, [index]: true }))
    window.setTimeout(() => setPopped((value) => ({ ...value, [index]: false })), 2600)
  }
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {BUBBLES.slice(0, count).map((item, index) => (
        <span key={item.left} className="splash-rise" style={{ left: item.left, width: item.size, height: item.size, animationDuration: `${item.time}s`, animationDelay: `${item.wait}s` }}>
          <span data-bubble onPointerDown={() => pop(index)} className={`splash-bubble ${popped[index] ? 'splash-popped' : ''}`} />
        </span>
      ))}
    </div>
  )
}

/** The round badge: their Google stars, or the first fact that fits in a circle. */
function useBadge() {
  const { presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const { rating, reviewCount } = presentation
  if (rating) return <><span className="block text-[1.7rem] leading-none md:text-[3rem]">{rating.toFixed(1)}</span><span className="mt-1 block text-[11px] leading-tight md:text-base md:leading-tight">{reviewCount ? `${reviewCount} ${tx(reviewCount === 1 ? 'Google review' : 'Google reviews')}` : tx('on Google')}</span></>
  const fits = profile.copy.facts.map((item) => tx(item)).find((item) => item.length <= 28 && item.split(' ').every((word) => word.length <= 10))
  return fits ? <span>{fits}</span> : null
}

/** The part between *stars* sits on a strip of color. */
function Line({ text }: { text: string }) {
  return <>{text.split('*').map((part, index) => (index % 2 ? <span key={index} className="splash-mark">{part}</span> : <span key={index}>{part}</span>))}</>
}

export function SplashHero() {
  const { config, presentation, profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const still = Boolean(useReducedMotion())
  const phone = config.business.phone
  const raw = profile.hero.lines
  const lines = raw && raw.join(' ').replace(/\*/g, '').toLowerCase() === presentation.headline.toLowerCase() ? raw : [presentation.headline]
  const longest = Math.max(9, ...lines.map((line) => line.replace(/\*/g, '').length)) * 0.52
  const size = { ['--h' as string]: `min(5.6rem, ${(46 / longest).toFixed(2)}vw, ${lines.length > 2 ? 13 : 17}svh)`, ['--h-phone' as string]: `min(4.6rem, ${(86 / longest).toFixed(2)}vw)` }
  const rise = (delay: number) => ({ initial: still ? false as const : { opacity: 0, y: 30 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] as const } })
  const stick = (delay: number, turn: number) => ({ initial: still ? false as const : { opacity: 0, scale: 0.4, rotate: turn * 4 }, animate: { opacity: 1, scale: 1, rotate: turn }, transition: { type: 'spring' as const, stiffness: 240, damping: 14, delay } })
  const start = () => (profile.hero.primaryHref ? openTool(profile.hero.primaryHref) : requestQuote(profile.hero.primaryOption))
  const badge = useBadge()
  const { melts } = profile.hero
  return (
    <section id="top" className="on-block relative overflow-hidden bg-[var(--block)] pt-[4.5rem] md:pt-[5.5rem]">
      <div className="relative md:min-h-[clamp(34rem,calc(100svh-8.5rem),52rem)]">
        <div className={melts ? 'relative md:absolute md:inset-y-0 md:right-0 md:w-[60%]' : 'relative mx-6 pt-6 md:absolute md:bottom-24 md:right-[max(2.5rem,calc(50vw-41.5rem))] md:top-9 md:mx-0 md:w-[43%] md:pt-0'}>
          {!melts && <span aria-hidden className="splash-blob absolute -bottom-2 -left-3 right-3 top-8 -rotate-6 bg-[var(--pop)] md:-bottom-5 md:-left-6 md:right-4 md:top-4" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={presentation.heroImage} alt="" style={{ objectPosition: profile.hero.focus || '50% 50%' }} className={melts ? 'splash-photo h-[56vw] w-full object-cover md:h-full' : 'splash-blob relative h-[58vw] w-full object-cover md:h-full'} />
          {badge && <motion.div {...stick(0.55, -9)} className={`splash-sticker on-coral absolute z-[1] ${melts ? 'bottom-[9%] right-[4%] md:bottom-[13%] md:right-[7%]' : 'bottom-0 left-0 md:bottom-[3%] md:left-[3%]'} flex h-24 w-24 items-center justify-center rounded-full bg-[var(--page-brand)] p-2.5 text-center text-[13px] font-extrabold leading-[1.1] text-white md:h-40 md:w-40 md:p-5 md:text-[1.3rem]`}><div>{badge}</div></motion.div>}
        </div>
        <Bubbles />
        <div className={`${wide} pointer-events-none relative flex flex-col justify-center pb-16 md:min-h-[clamp(34rem,calc(100svh-8.5rem),52rem)] md:pb-24 md:pt-6 ${melts ? '' : 'pt-5'}`}>
          <div className="pointer-events-auto grid gap-4 md:max-w-[50vw] md:gap-7">
            <motion.h1 {...rise(0)} style={size} className={`${heading} text-[length:var(--h-phone)] !leading-[1.02] text-white md:text-[length:var(--h)]`}>
              {lines.map((line) => <span key={line} className="block"><Line text={line} /></span>)}
            </motion.h1>
            <motion.p {...rise(0.08)} className="max-w-[31rem] text-[17px] font-semibold leading-relaxed text-white md:text-xl md:leading-relaxed">{presentation.subheadline}</motion.p>
            <motion.div {...rise(0.16)} className="flex flex-col gap-x-7 gap-y-3 sm:flex-row sm:items-center">
              <button type="button" onClick={start} className="splash-button group">{tx(profile.hero.primaryCta)}<ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" strokeWidth={3} /></button>
              {phone && <a href={`tel:${formatPhoneLink(phone)}`} className="hidden text-xl font-extrabold text-white underline decoration-[3px] underline-offset-[6px] sm:inline-block">{formatPhoneDisplay(phone)}</a>}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Everything they do, running past on a coral band. */
export function SplashBand() {
  const { presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const items = [...presentation.services.map((item) => item.name), ...profile.copy.facts.map((item) => tx(item))]
  return (
    <div className="on-coral relative z-[2] bg-[var(--page-brand)]">
      <Wave color="var(--page-brand)" />
      <div className="overflow-hidden pb-4 pt-2 md:pb-6 md:pt-3">
        <div className="splash-run flex w-max">
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1} className={`${heading} flex shrink-0 text-xl text-white md:text-3xl`}>
              {items.map((item) => <li key={item} className="flex items-center gap-6 whitespace-nowrap pr-6 md:gap-9 md:pr-9">{item}<span aria-hidden className="h-3 w-3 rounded-full bg-[var(--pop)] md:h-4 md:w-4" /></li>)}
            </ul>
          ))}
        </div>
      </div>
    </div>
  )
}

export function SplashProblems() {
  const { profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const { quickMatch } = profile
  const looks = ['on-block bg-[var(--block)] text-[var(--block)]', 'on-coral bg-[var(--page-brand)] text-[var(--page-brand)]', 'on-pop bg-[var(--pop)] text-[var(--pop)]', 'on-block bg-[var(--block)] text-[var(--block)]']
  const turns = ['md:-rotate-2', 'md:rotate-[1.5deg]', 'md:rotate-1', 'md:-rotate-[1.5deg]']
  return (
    <section id="problems" className="splash-wavy relative scroll-mt-20 bg-[var(--bg)] pb-20 pt-14 md:pb-28 md:pt-20">
      <Wave color="var(--bg)" flip />
      <div className={wide}>
        <Reveal><h2 className={`${heading} ${h2} md:text-center`}>{tx(quickMatch.title[0])} {tx(quickMatch.title[1])}</h2></Reveal>
        <div className="mt-10 grid gap-x-8 gap-y-9 sm:grid-cols-2 md:mt-14 lg:grid-cols-4 lg:gap-x-6">
          {quickMatch.items.map((item, index) => (
            <Reveal key={item.id} delay={index * 0.07} className={index % 2 ? 'ml-8 sm:ml-0 lg:translate-y-8' : 'mr-8 sm:mr-0'}>
              <button type="button" data-problem={item.id} onClick={() => openTarget(item) || requestQuote(item.option, item.problem)} className={`day-bubble ${index % 2 ? 'day-bubble-right' : ''} ${looks[index % 4]} ${turns[index % 4]} group flex min-h-[10.5rem] w-full flex-col justify-between gap-6 p-6 text-left transition-transform duration-300 hover:-translate-y-2 hover:rotate-0 md:min-h-[15rem] md:p-7`}>
                <span className={`${heading} text-[1.75rem] !leading-[1.06] text-white lg:text-[2rem]`}>{tx(item.problem)}</span>
                <span className="flex items-center gap-2 text-[15px] font-extrabold text-white">{tx(item.cta || item.detail)}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" strokeWidth={3} /></span>
              </button>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Big photo cards in the three colors. */
export function SplashServices() {
  const { presentation, profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const open = (service: (typeof presentation.services)[number]) => openTarget(profile.services.find((item) => item.key === service.key)) || requestQuote(service.option, service.name)
  const cards = presentation.services.slice(0, 6), more = presentation.services.slice(6)
  /** Four and five cards fill their rows too. */
  const big = (index: number) => cards.length === 4 || (cards.length === 5 && index > 2)
  return (
    <section id="services" className="scroll-mt-20 bg-[var(--bg)] pb-28 pt-10 md:pb-44 md:pt-16">
      <div className={wide}>
        <Reveal><h2 className={`${heading} ${h2} max-w-4xl`}>{tx(profile.copy.servicesTitle[0])} {tx(profile.copy.servicesTitle[1])}</h2></Reveal>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 md:mt-14 md:gap-7 lg:grid-cols-6">
          {cards.map((service, index) => (
            <li key={service.name} className={`flex ${big(index) ? 'lg:col-span-3' : 'lg:col-span-2'}`}>
              <Reveal delay={(index % 3) * 0.08} className="flex w-full">
                <button type="button" data-service={service.key} onClick={() => open(service)} className={`${FIELDS[(index + Math.floor(index / 3)) % 3]} group flex w-full flex-col overflow-hidden rounded-[2rem] text-left transition-transform duration-300 hover:-translate-y-2 ${index % 2 ? 'hover:rotate-1' : 'hover:-rotate-1'}`}>
                  <span className={`splash-dip block aspect-[4/3] w-full overflow-hidden ${big(index) ? 'lg:aspect-[2/1]' : ''}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={service.image} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  </span>
                  <span className="flex grow flex-col p-6 pt-4 md:p-7 md:pt-5">
                    <span className="flex items-center justify-between gap-4">
                      <span className={`${heading} text-[1.9rem] !leading-[1.04] text-white md:text-[2.2rem]`}>{service.name}</span>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--white-rgb))] text-[var(--chip)] transition-transform duration-300 group-hover:-rotate-45"><ArrowRight className="h-5 w-5" strokeWidth={3} /></span>
                    </span>
                    <span className="mt-3 text-[17px] font-medium leading-relaxed text-white">{service.description}</span>
                  </span>
                </button>
              </Reveal>
            </li>
          ))}
        </ul>
        {more.length > 0 && (
          <ul className="mt-7 flex flex-wrap gap-3">
            {more.map((service, index) => <li key={service.name}><button type="button" data-service={service.key} onClick={() => open(service)} className={`${FIELDS[index % 3]} group inline-flex items-center gap-2.5 rounded-full px-6 py-3.5 text-[17px] font-extrabold text-white transition-transform hover:-translate-y-1`}>{service.name}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" strokeWidth={3} /></button></li>)}
          </ul>
        )}
      </div>
    </section>
  )
}

export function SplashSteps() {
  const { profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const data = profile.paint
  if (!data) return null
  return (
    <section className="splash-wavy on-block relative bg-[var(--block)] pb-24 pt-10 md:pb-40 md:pt-14">
      <Wave color="var(--block)" />
      <Bubbles count={6} />
      <div className={`${wide} pointer-events-none relative`}>
        <Reveal><h2 className={`${heading} ${h2} md:text-center`}>{tx(data.title[0])} {tx(data.title[1])}</h2></Reveal>
        <ol className="mt-10 grid gap-9 md:mt-16 md:grid-cols-3 md:gap-10">
          {data.steps.map((step, index) => (
            <li key={step.title}>
              <Reveal delay={index * 0.1} className="flex gap-5 md:flex-col md:items-center md:text-center">
                <span aria-hidden className={`${heading} ${index % 2 ? 'on-coral rotate-6 bg-[var(--page-brand)]' : 'on-pop -rotate-6 bg-[var(--pop)]'} splash-sticker flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-4xl text-white md:h-28 md:w-28 md:text-6xl`}>{index + 1}</span>
                <span>
                  <span className={`${heading} block text-[1.7rem] !leading-[1.08] text-white md:mt-3 md:text-[2.1rem]`}>{tx(step.title)}</span>
                  <span className="mt-2 block max-w-sm text-[17px] font-medium leading-relaxed text-white">{tx(step.text)}</span>
                </span>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function SplashAbout() {
  const { presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const [first, ...more] = presentation.about
  return (
    <section id="about" className="splash-wavy relative scroll-mt-20 bg-[var(--bg)] pb-20 pt-12 md:pb-28 md:pt-16">
      <Wave color="var(--bg)" flip />
      <div className={`${wide} grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-20`}>
        <Reveal className="relative">
          <span aria-hidden className="absolute -bottom-4 -left-4 right-8 top-10 -rotate-3 rounded-[2.5rem] bg-[var(--pop)] md:-bottom-6 md:-left-6" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pexels(profile.images.about, 1400)} alt="" loading="lazy" className="relative aspect-[4/3] w-full rotate-1 rounded-[2.5rem] object-cover" />
        </Reveal>
        <Reveal>
          <h2 className={`${heading} text-[2.6rem] !leading-[0.98] text-white text-balance sm:text-6xl`}>{profile.copy.whyTitle.join(' ')}</h2>
          {first && <p className="mt-6 text-xl font-medium leading-relaxed text-white md:text-[1.4rem] md:leading-[1.5]">{first}</p>}
          {more.map((paragraph) => <p key={paragraph.slice(0, 32)} className="mt-4 text-[17px] leading-relaxed text-white/85">{paragraph}</p>)}
          <ul className="mt-8 flex flex-wrap gap-3">
            {profile.copy.facts.map((fact, index) => <li key={fact} className={`${FIELDS[index % 3]} ${index % 2 ? 'rotate-1' : '-rotate-1'} rounded-full px-5 py-3 text-base font-extrabold text-white md:text-[17px]`}>{tx(fact)}</li>)}
          </ul>
        </Reveal>
      </div>
    </section>
  )
}
