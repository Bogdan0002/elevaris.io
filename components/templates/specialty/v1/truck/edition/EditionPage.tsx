'use client'

/* eslint-disable @next/next/no-img-element */
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { ArrowDown, ArrowRight, ArrowUpRight, Menu, Phone, X } from 'lucide-react'
import { formatPhoneLink } from '@/lib/previews/helpers'
import { Reveal, useSpecialty } from '../../shared'
import { useNear } from '../../studio'
import { restore, signature, type Concept } from './options'
import Inquiry from './Inquiry'
import s from './edition.module.css'

const Configurator = dynamic(() => import('./Configurator'))
const links = [['edition','The edition'], ['builder','Configurator'], ['dealers','Dealerships'], ['visit','Contact']]
const focusSteps = [1,2,3,0]

function Header() {
  const { config } = useSpecialty()
  const brand = config.site!.edition!
  const [menu, setMenu] = useState(false)
  return <header className={s.header} onKeyDown={e => { if(e.key === 'Escape') setMenu(false) }}>
    <div className={s.wrap}>
      <a href="#top" className={s.logos} onClick={() => setMenu(false)}>
        <img src={config.branding.logoUrl} alt={brand.company}/>
        <img src={brand.wordmark} alt="Black Mountain Edition concept wordmark"/>
      </a>
      <nav id="edition-links" data-open={menu}>
        {links.map(([key,label]) => <a key={key} href={'#'+key} onClick={() => setMenu(false)}>{label}</a>)}
      </nav>
      <a className={s.call} href={'tel:'+formatPhoneLink(config.business.phone)} aria-label={'Call '+config.business.phone}><Phone size={16}/> <span>{config.business.phone}</span></a>
      <button type="button" className={s.menu} aria-label="Menu" aria-expanded={menu} aria-controls="edition-links" onClick={() => setMenu(!menu)}>{menu ? <X/> : <Menu/>}</button>
    </div>
  </header>
}

function Hero() {
  const { config, presentation } = useSpecialty()
  const site = config.site!
  const hero = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target:hero, offset:['start start','end start'] })
  const y = useTransform(scrollYProgress,[0,1],['0%', '8%'])
  return <section className={s.hero} ref={hero}>
    <motion.div className={s.landscape} style={{y: reduced ? 0 : y}}>
      <img src={presentation.heroImage} fetchPriority="high" width="1672" height="941" alt="Concept RAM 1500 with black paint and bronze wheels on a mountain pass"/>
    </motion.div>
    <div className={s.intro}>
      <p className={s.eyebrow}>{site.edition!.company}</p>
      <h1>{site.hero.lines[0]} <span>{site.hero.lines[1].replace(/\*/g,'')}</span></h1>
      <p className={s.lead}>{presentation.subheadline}</p>
    </div>
    <div className={s.actions}>
      <a className={s.primary} href="#builder">{site.hero.button} <ArrowRight/></a>
      <a className={s.secondary} href="#edition">Explore the edition <ArrowDown/></a>
    </div>
    <span className={s.credit}>Concept vehicle</span>
    <div className={s.facts}>{site.facts.slice(0,3).map(fact => <span key={fact}>{fact}</span>)}</div>
  </section>
}

function Edition({ open }: { open: (step:number) => void }) {
  const { presentation, profile } = useSpecialty()
  return <section id="edition" className={s.edition}>
    <div id="gallery" className={s.spread}>
      {presentation.services.map(({ key, name, description },i) => {
        const image = presentation.gallery.items[i]
        const path = profile.quickMatch.items[i]
        return <article key={key}>
          {image && <img loading="lazy" src={image.image} alt={'Concept detail. ' + image.title}/>}
          <Reveal>
            <p className={s.eyebrow}>0{i+1} / Black Mountain</p>
            <h2>{name}</h2>
            <p>{description}</p>
            <button type="button" data-problem={path.id} className={s.secondary} onClick={() => open(focusSteps[i])}>{path.problem} <ArrowUpRight/></button>
          </Reveal>
        </article>
      })}
    </div>
  </section>
}

export default function EditionPage() {
  const { config, presentation, profile } = useSpecialty()
  const site = config.site!
  const edition = site.edition!
  const { business } = config
  const key = 'truck-concept:v1:' + config.slug
  const [build, setBuild] = useState(signature)
  const [step, setStep] = useState(0)
  const [dealer, setDealer] = useState(false)
  const builder = useRef<HTMLElement>(null)
  const [near, activate] = useNear(builder)
  useEffect(() => {
    try { setBuild(restore(localStorage.getItem(key))) } catch { /* Private browsing. */ }
  }, [key])
  function update(value: Concept) {
    setBuild(value)
    try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* Keep in memory. */ }
  }
  function scroll(id: string) {
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    }))
  }
  function inquire(asDealer: boolean) {
    setDealer(asDealer)
    scroll('inquiry')
  }

  return <div id="top" className={s.page}>
    <Header/>
    <Hero/>
    <section ref={builder} id="builder" className={s.builder}>
      <div className={s.wrap}>
        <div className={s.title}>
          <h2>Build your <span>Black Mountain.</span></h2>
          <p>Concept configurator <span>/</span> 0{step+1} of 05</p>
        </div>
        {near && <Configurator build={build} update={update} step={step} choose={setStep} inquire={() => inquire(false)}/>}
      </div>
    </section>
    <Edition open={i => { activate(); setStep(i); scroll('builder') }}/>
    <section className={s.dealer} id="dealers">
      <div className={s.wrap}>
        <Reveal>
          <p className={s.eyebrow}>For dealerships</p>
          <h2>{profile.copy.whyTitle[0]} <span>{profile.copy.whyTitle[1]}</span></h2>
        </Reveal>
        <div>
          <p>{presentation.about[0]}</p>
          <button type="button" className={s.primary} onClick={() => inquire(true)}>Dealer inquiry <ArrowUpRight/></button>
        </div>
      </div>
    </section>
    <Inquiry build={build} dealer={dealer} change={setDealer}/>
    <footer id="visit">
      <div className={s.wrap}>
        <div>
          <img src={edition.wordmark} width="240" alt="Black Mountain Edition"/>
          <p>{presentation.slogan}</p>
          <a href={edition.product} target="_blank" rel="noopener noreferrer">Official product page <ArrowUpRight size={16}/></a>
        </div>
        <div>
          <h3>{edition.company}</h3>
          <a href={'tel:'+formatPhoneLink(business.phone)}>{business.phone}</a>
          <a href={'mailto:'+business.email}>{business.email}</a>
          <a href={edition.website}>Tecstar website <ArrowUpRight size={16}/></a>
        </div>
        <div>
          <h3>Corporate office</h3>
          <p>{edition.corporate}</p>
          <h3>Google listing</h3>
          <a href={presentation.profileUrl} target="_blank" rel="noopener noreferrer">{business.address} <ArrowUpRight size={16}/></a>
          <p>Contact Tecstar to find a participating dealer before visiting.</p>
        </div>
        <small>Concept wordmark and illustrative vehicle imagery. All configurations are for visualization only. A production configurator, dealer integrations and inventory sync are outside the standard Smart Website offer.</small>
      </div>
    </footer>
  </div>
}
