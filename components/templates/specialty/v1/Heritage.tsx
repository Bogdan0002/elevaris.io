'use client'

import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Menu, Phone, X } from 'lucide-react'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { QuoteForm } from './Hero'
import { scrollToQuote, useHeading, useSpecialty } from './shared'
import './heritage.css'

const wide = 'mx-auto w-full max-w-[76rem] px-5 md:px-10'

function useHeritage() {
  const heritage = useSpecialty().config.site?.heritage
  if (!heritage) throw new Error('Heritage page is missing its story')
  return heritage
}

export function HeritageHeader() {
  const { config } = useSpecialty()
  const [open, setOpen] = useState(false)
  const phone = config.business.phone
  const links = [
    { href: '#story', label: 'Our Story' },
    { href: '#services', label: 'Services' },
    { href: '#recognition', label: 'Recognition' },
    { href: '#areas', label: 'Service Areas' },
    { href: '#quote', label: 'Get a Free Estimate' },
  ]
  return (
    <header className="heritage-header fixed inset-x-0 top-[var(--preview-bar,0px)] z-40">
      <div className={`${wide} flex h-[4.6rem] items-center justify-between gap-3 md:h-[5.4rem]`}>
        <a href="#top" className="heritage-wordmark min-w-0">
          <span>I’m Maid for you</span>
          <small>Housekeeping · Est. 2000</small>
        </a>
        <nav className="hidden items-center gap-7 lg:flex">
          {links.map((link) => <a key={link.href} href={link.href} className="heritage-nav">{link.label}</a>)}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          {phone && (
            <a href={`tel:${formatPhoneLink(phone)}`} className="heritage-call">
              <Phone className="h-4 w-4" strokeWidth={2} />
              <span className="hidden sm:inline">{formatPhoneDisplay(phone)}</span>
              <span className="sm:hidden">Call</span>
            </a>
          )}
          <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="flex h-11 w-10 items-center justify-center lg:hidden">{open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}</button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-[var(--heritage-line)] px-5 py-3 lg:hidden">
          {links.map((link) => <a key={link.href} href={link.href} onClick={() => setOpen(false)} className="block py-3 text-lg">{link.label}</a>)}
        </nav>
      )}
    </header>
  )
}

export function HeritageHero() {
  const { config, presentation, profile } = useSpecialty()
  const heritage = useHeritage()
  const heading = useHeading()
  const still = Boolean(useReducedMotion())
  const phone = config.business.phone
  const lines = profile.hero.lines || [presentation.headline]
  const rise = (delay: number) => ({ initial: still ? false as const : { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const } })
  return (
    <section id="top" className="heritage-hero pt-[4.6rem] md:pt-[5.4rem]">
      <div className={`${wide} grid items-center gap-10 py-10 md:grid-cols-[minmax(0,1.05fr)_minmax(20rem,0.95fr)] md:gap-14 md:py-16`}>
        <div>
          <motion.p {...rise(0)} className="heritage-kicker">{heritage.kicker}</motion.p>
          <motion.h1 {...rise(0.06)} className={`${heading} heritage-title`}>
            {lines.map((line) => <span key={line} className="block">{line.split('*').map((part, index) => index % 2 ? <em key={index}>{part}</em> : <span key={index}>{part}</span>)}</span>)}
          </motion.h1>
          <motion.p {...rise(0.12)} className="heritage-lead">{heritage.lead}</motion.p>
          <motion.div {...rise(0.18)} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button type="button" onClick={() => scrollToQuote()} className="heritage-button">{profile.hero.primaryCta}<ArrowRight className="h-4 w-4" /></button>
            <a href="#story" className="heritage-textlink">Discover Our Story</a>
          </motion.div>
          <motion.ul {...rise(0.24)} className="heritage-hero-facts">
            {profile.copy.facts.map((fact) => <li key={fact}>{fact}</li>)}
          </motion.ul>
        </div>
        <motion.figure {...rise(0.1)} className="heritage-hero-photo order-first md:order-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={heritage.photos.hero} alt="A bright residential living room with linen seating and tall windows" />
          <figcaption>Editorial photograph. Not a client home.</figcaption>
        </motion.figure>
      </div>
      {phone && <a href={`tel:${formatPhoneLink(phone)}`} className="sr-only">{formatPhoneDisplay(phone)}</a>}
    </section>
  )
}

export function HeritageStory() {
  const heritage = useHeritage()
  const heading = useHeading()
  return (
    <section id="story" className="heritage-story scroll-mt-28">
      <div className={`${wide} grid gap-12 py-20 md:grid-cols-[0.9fr_1.1fr] md:py-28`}>
        <div>
          <p className="heritage-kicker">From New York to Florida</p>
          <h2 className={`${heading} heritage-h2`}>{heritage.storyTitle}</h2>
          <figure className="heritage-story-photo mt-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heritage.photos.bronx} alt="A Bronx residential street, used as historical context" />
            <figcaption>New York context. This is not a photograph of Margie, her parents, or their workplaces.</figcaption>
          </figure>
        </div>
        <ol className="heritage-chapters">
          {heritage.story.map((chapter) => (
            <li key={chapter.title}>
              <p className="heritage-year">{chapter.year}</p>
              <h3 className={`${heading} heritage-h3`}>{chapter.title}</h3>
              <p>{chapter.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function HeritageRecognition() {
  const heritage = useHeritage()
  const heading = useHeading()
  const clipping = heritage.archive[0]
  return (
    <section id="recognition" className="heritage-recognition scroll-mt-28">
      <div className={`${wide} py-20 md:py-28`}>
        <p className="heritage-kicker">A legacy of recognition</p>
        <h2 className={`${heading} heritage-h2`}>{heritage.awardsTitle}</h2>
        <p className="heritage-lead mt-5 max-w-3xl">{heritage.awardsLead}</p>
        <div className="mt-12 grid gap-10">
          {clipping && <ArchiveCard item={clipping} large />}
          <ul className="heritage-awards md:grid md:grid-cols-2 md:gap-x-10">
            {heritage.awards.map((award) => (
              <li key={award.title}>
                <h3 className={`${heading} heritage-h3`}>{award.title}</h3>
                <p>{award.detail}</p>
                {award.href && <a href={award.href} target="_blank" rel="noopener noreferrer">{award.source || 'Source'}</a>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

export function HeritageArchive() {
  const heritage = useHeritage()
  const heading = useHeading()
  return (
    <section id="archive" className="heritage-archive scroll-mt-28">
      <div className={`${wide} py-20 md:py-28`}>
        <p className="heritage-kicker">The original I&apos;m Maid for you</p>
        <h2 className={`${heading} heritage-h2`}>{heritage.archiveTitle}</h2>
        <p className="heritage-lead mt-5 max-w-3xl">{heritage.archiveLead}</p>
        <div className="mt-12 grid gap-8 md:grid-cols-2">
          {heritage.archive.map((item) => <ArchiveCard key={item.title} item={item} />)}
        </div>
        {heritage.note && <p className="heritage-note mt-8">{heritage.note}</p>}
      </div>
    </section>
  )
}

function ArchiveCard({ item, large = false }: { item: { image: string; title: string; caption: string; href?: string }; large?: boolean }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [open])
  return (
    <figure className={`heritage-archive-card ${large ? 'heritage-archive-large' : ''}`}>
      <button type="button" onClick={() => setOpen(true)} className="heritage-archive-open">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.image} alt={item.title} />
        <span>Open the original</span>
      </button>
      <figcaption>
        <strong>{item.title}</strong>
        <span>{item.caption}</span>
        {item.href && <a href={item.href} target="_blank" rel="noopener noreferrer">View the public source</a>}
      </figcaption>
      {open && (
        <div className="heritage-lightbox" role="dialog" aria-modal="true" aria-label={item.title} onClick={() => setOpen(false)}>
          <div onClick={(event) => event.stopPropagation()}>
            <button type="button" className="heritage-lightbox-close" onClick={() => setOpen(false)} aria-label="Close"><X className="h-5 w-5" /></button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.image} alt={item.title} />
            <p>{item.caption}</p>
          </div>
        </div>
      )}
    </figure>
  )
}

export function HeritageServices() {
  const { presentation } = useSpecialty()
  const heritage = useHeritage()
  const heading = useHeading()
  const photos = [heritage.photos.detail, heritage.photos.window, heritage.photos.hero, heritage.photos.window, heritage.photos.detail, heritage.photos.home]
  return (
    <section id="services" className="heritage-services scroll-mt-28">
      <div className={`${wide} py-20 md:py-28`}>
        <p className="heritage-kicker">Housekeeping</p>
        <h2 className={`${heading} heritage-h2`}>The same kind of care, week after week</h2>
        <div className="mt-12 grid gap-10">
          {presentation.services.map((service, index) => (
            <article key={service.name} className="heritage-service">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photos[index % photos.length]} alt="" />
              <div>
                <h3 className={`${heading} heritage-h3`}>{service.name}</h3>
                <p>{service.description}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export function HeritageWhy() {
  const heritage = useHeritage()
  const heading = useHeading()
  return (
    <section id="why" className="heritage-why scroll-mt-28">
      <div className={`${wide} py-20 md:py-28`}>
        <p className="heritage-kicker">Why families stay</p>
        <h2 className={`${heading} heritage-h2`}>{heritage.whyTitle}</h2>
        <ul className="mt-12 grid gap-8 md:grid-cols-2">
          {heritage.why.map((item) => (
            <li key={item.title}>
              <h3 className={`${heading} heritage-h3`}>{item.title}</h3>
              <p>{item.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function HeritageAreas() {
  const { config, presentation } = useSpecialty()
  const heritage = useHeritage()
  const heading = useHeading()
  const base = `/p/${config.slug}`
  return (
    <section id="areas" className="heritage-areas scroll-mt-28">
      <div className="grid lg:grid-cols-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={heritage.photos.home} alt="A residential home with palms and a white fence, used as local context" className="h-[18rem] w-full object-cover lg:h-full lg:min-h-[32rem]" />
        <div className="px-5 py-16 md:px-12 md:py-24">
          <p className="heritage-kicker">Service areas</p>
          <h2 className={`${heading} heritage-h2`}>Wellington, Royal Palm Beach, and the towns around them</h2>
          <p className="heritage-lead mt-5">Homes in these communities, from family houses to the larger properties around the equestrian towns. Tell us where you are when you ask for an estimate.</p>
          <p className="mt-8 flex flex-wrap gap-x-5 gap-y-3 text-lg">
            {[config.business.city, ...presentation.areas.map((area) => area.name).filter((name) => name !== config.business.city)].map((name) => {
              const area = presentation.areas.find((item) => item.name === name)
              return area ? <a key={name} href={`${base}/${area.slug}`} className="heritage-textlink">{name}</a> : <span key={name} className="heritage-textlink">{name}</span>
            })}
          </p>
          <p className="heritage-note mt-8">The photograph is local context, not a client property.</p>
        </div>
      </div>
    </section>
  )
}

export function HeritageClose() {
  const { config, profile } = useSpecialty()
  const heading = useHeading()
  const phone = config.business.phone
  return (
    <section className="heritage-close">
      <div className={`${wide} grid items-start gap-12 py-20 lg:grid-cols-[0.9fr_1.1fr] lg:py-28`}>
        <div>
          <p className="heritage-kicker">Get a free estimate</p>
          <h2 className={`${heading} heritage-h2`}>{profile.copy.finalTitle}</h2>
          <p className="heritage-lead mt-5">Tell us how often you want help, how many bedrooms and bathrooms, and anything else the house needs. There is no price on this page. Margie answers with one.</p>
          {phone && <a href={`tel:${formatPhoneLink(phone)}`} className="heritage-phone mt-8 inline-block">{formatPhoneDisplay(phone)}</a>}
        </div>
        <div className="on-page heritage-form"><QuoteForm /></div>
      </div>
    </section>
  )
}
