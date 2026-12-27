'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { ArrowRight, ArrowUpRight, Clock3, MapPin, Menu, Phone, Star, Wrench, X } from 'lucide-react'
import { formatPhoneLink } from '@/lib/previews/helpers'
import type { SymptomTarget } from '@/lib/previews/specialty/symptom-map'
import { dieselRegions } from '@/lib/previews/specialty/diesel-regions'
import { QuoteForm } from '../Hero'
import { Gallery } from '../Modules'
import { Visit } from '../Sections'
import { onSymptomExplorer } from '../concerns-store'
import { useNear } from '../studio'
import { Reveal, useSpecialty } from '../shared'
import { featured } from './build'
import s from './truck.module.css'

const TruckBuilder = dynamic(() => import('./TruckBuilder'))
const Repair = dynamic(() => import('../SymptomExplorer').then(m => m.SymptomExplorer))

const servicePhotos: Record<string, string> = {
  engine: '/truck-studio/workshop.webp', lift: '/truck-studio/lift.webp', fuel: '/truck-studio/pump.webp',
  electrical: '/parts-explorer/engine-bay.webp', turbo: '/truck-studio/turbo.webp', fleet: '/truck-studio/hero.webp',
}
const links = [['studio','Truck builder'], ['services','Services'], ['about','Our shop'], ['gallery','Gallery'], ['visit','Visit us']]

function ShopHeader({ openBuilder }: { openBuilder: () => void }) {
  const { config } = useSpecialty()
  const [menu, setMenu] = useState(false)
  const { business, branding } = config
  return (
    <header className={s.header} onKeyDown={e => { if (e.key === 'Escape') setMenu(false) }}>
      <div className={s.wrap}>
        <a href="#top" onClick={() => setMenu(false)}>
          <picture>
            <source media="(max-width: 640px)" srcSet={config.site?.truckStudio?.emblem}/>
            <img className={s.logo} src={branding.logoUrl} alt={business.name}/>
          </picture>
        </a>
        <nav id="truck-nav" data-open={menu}>
          {links.map(([id,label]) => <a key={id} href={'#'+id} onClick={e => {
            setMenu(false)
            if (id === 'studio') { e.preventDefault(); openBuilder() }
          }}>{label}</a>)}
        </nav>
        <a className={s.call} href={'tel:'+formatPhoneLink(business.phone)}><Phone size={16}/> <span>Call</span> {business.phone}</a>
        <button type="button" aria-controls="truck-nav" aria-expanded={menu} aria-label="Menu" className={s.menu} onClick={() => setMenu(!menu)}>{menu ? <X/> : <Menu/>}</button>
      </div>
    </header>
  )
}

function Hero({ open }: { open: (repair: boolean) => void }) {
  const { config, presentation } = useSpecialty()
  const { heroImage, subheadline, location, profileUrl, rating, reviewCount } = presentation
  return (
    <>
      <section className={s.hero}>
        <div className={s.photo}>
          <img src={heroImage} fetchPriority="high" width="1672" height="941" alt="Illustrative lifted Ford F-250 on matte black wheels outside an industrial workshop"/>
          <span>Illustrative build</span>
        </div>
        <div className={s.intro}>
          <p className={s.eyebrow}>Diesel performance • {location}</p>
          <h1>{config.site?.hero.lines.map(line => <span key={line}>{line.split('*').map((part,i) => i % 2 ? <em key={part}>{part}</em> : part)}{' '}</span>)}</h1>
          <p className={s.lead}>{subheadline}</p>
          <div className={s.actions}>
            <button type="button" className={s.primary} onClick={() => open(false)}>{config.site?.hero.button} <ArrowRight size={18}/></button>
            <button type="button" className={s.secondary} onClick={() => open(true)}><Wrench size={16}/> Get repair help</button>
          </div>
        </div>
      </section>
      <div className={s.trust}>
        <div className={s.wrap}>
          <a target="_blank" rel="noopener noreferrer" href={profileUrl}><Star fill="currentColor"/><b>{rating}</b> <span>Google rating</span></a>
          <a target="_blank" rel="noopener noreferrer" href={profileUrl}>{reviewCount} Google reviews <ArrowUpRight/></a>
          <span><Clock3/>{config.site?.facts[2]}</span>
          <a href="#visit"><MapPin/>{config.site?.facts[3]}</a>
        </div>
      </div>
    </>
  )
}

function Story() {
  const { presentation, profile } = useSpecialty()
  return (
    <section id="about" className={s.story}>
      <div className={s.wrap}>
        <img loading="lazy" src="/truck-studio/workshop.webp" alt="Illustrative workshop photo of a mechanic inspecting a diesel engine"/>
        <Reveal>
          <p className={s.eyebrow}>From a customer’s account</p>
          <h2>{profile.copy.whyTitle[0]} <em>{profile.copy.whyTitle[1]}</em></h2>
          {presentation.about.map(p => <p key={p}>{p}</p>)}
          <div id="reviews" className={s.reviews}>
            <a href={presentation.profileUrl} target="_blank" rel="noopener noreferrer"><Star size={16} fill="currentColor"/> {presentation.rating} · {presentation.reviewCount} Google reviews <ArrowUpRight size={15}/></a>
            <a href={presentation.reviewUrl} target="_blank" rel="noopener noreferrer">Leave a review <ArrowUpRight size={15}/></a>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

function Inquiry() {
  const { config, profile } = useSpecialty()
  const phone = config.business.phone
  return (
    <section className={s.inquiry}>
      <div className={s.wrap}>
        <div>
          <p className={s.eyebrow}>{config.business.name}</p>
          <h2>{profile.copy.finalTitle}</h2>
          <p>Looking for a diesel mechanic in {config.business.city}, Oklahoma? Call about truck diagnostics, diesel repair or a lift kit for your pickup.</p>
          <a href={'tel:'+formatPhoneLink(phone)} className={s.phone}><Phone/>{phone}</a>
        </div>
        <QuoteForm/>
      </div>
    </section>
  )
}

export default function TruckPage() {
  const { config, profile, presentation, requestQuote } = useSpecialty()
  const [repair, setRepair] = useState(false)
  const [target, setTarget] = useState<SymptomTarget>()
  const [build, setBuild] = useState(featured)
  const [inspected, setInspected] = useState(false)
  const stage = useRef<HTMLElement>(null)
  const [near, activate] = useNear(stage)
  const open = (fix: boolean, to?: SymptomTarget) => {
    activate()
    setRepair(fix)
    if (fix) setInspected(true)
    if (to) setTarget({ ...to })
    requestAnimationFrame(() => {
      const el = stage.current
      if (!el) return
      const bounds = el.getBoundingClientRect()
      // Keep the truck and the lift control above the fixed offer, even on a short laptop.
      const header = document.querySelector('header')?.getBoundingClientRect().bottom || 0
      const room = window.innerHeight - header - (window.innerWidth < 768 ? 134 : 96)
      const controls = el.querySelector('[data-truck-controls]')?.getBoundingClientRect()
      const offset = fix ? (to ? 110 : 0) : Math.max(0, (controls ? controls.bottom - bounds.top : 630) - room)
      window.scrollTo({ top: window.scrollY + bounds.top - header + Math.min(offset, 280), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    })
  }
  useEffect(() => onSymptomExplorer(() => {
    setInspected(true)
    setRepair(true)
    requestAnimationFrame(() => document.getElementById('symptom-stage')?.scrollIntoView({ behavior: 'smooth' }))
  }), [])
  const choose = (item: { option: string; symptoms?: SymptomTarget }) => {
    if (item.option === 'build') {
      setBuild(current => ({ ...current, lift: featured.lift }))
      open(false)
    } else if (item.symptoms) open(true, item.symptoms)
    else requestQuote(item.option)
  }
  const { business } = config
  return (
    <div className={s.page} id="top">
      <ShopHeader openBuilder={() => open(false)}/>
      <div>
        <Hero open={open}/>
        <section id="studio" ref={stage} className={s.studio}>
          <div className={s.wrap}>
            <div className={s.mode} role="group" aria-label="Truck tools">
              <button type="button" aria-pressed={repair} onClick={() => open(true)}><small>01</small> Fix my truck</button>
              <button type="button" aria-pressed={!repair} onClick={() => open(false)}><small>02</small> Upgrade my truck</button>
            </div>
            {!repair && <>
              <div className={s.title}>
                <h2>Your truck. <em>Your build.</em></h2>
                <p>Explore different looks and show us what you have in mind for your truck.</p>
              </div>
              {near && <TruckBuilder build={build} onChange={setBuild}/>}
            </>}
            {inspected && <div hidden={!repair}><Repair regions={dieselRegions} target={target}/></div>}
          </div>
        </section>

        <section id="problems" className={s.problems}>
          <div className={s.wrap}>
            <p className={s.eyebrow}>Sound familiar?</p>
            <div>{profile.quickMatch.items.map((item, i) =>
              <button key={item.id} type="button" data-problem={item.id} onClick={() => choose(item)}>
                <small>0{i+1}</small><span>{item.problem}</span><ArrowUpRight size={20}/>
              </button>)}</div>
          </div>
        </section>
        <section id="services" className={s.services}>
          <div className={s.wrap}>
            <p className={s.eyebrow}>Diesel repair • {presentation.location}</p>
            <h2>In the <em>shop.</em></h2>
            <div className={s.grid}>
              {presentation.services.map((service, i) => {
                const topic = profile.services.find(item => item.key === service.key)
                return <Reveal key={service.key} delay={(i%3)*.06}>
                  <button type="button" onClick={() => choose(topic || service)}>
                    <div><img loading="lazy" src={servicePhotos[service.key] || service.image} alt=""/><small>0{i+1}</small></div>
                    <h3>{service.name}</h3>
                    <p>{service.description}</p>
                    <span>{service.key === 'lift' ? 'Try a lift' : service.key === 'fleet' ? 'Discuss equipment' : 'Get repair help'} <ArrowRight size={16}/></span>
                  </button>
                </Reveal>
              })}
            </div>
            <p className={s.note}>Photos and renders are illustrative examples.</p>
          </div>
        </section>
        <Story/>
        <Gallery/>
        <Inquiry/>
        <Visit/>
      </div>
      <footer className={s.wrap}>
        <img className={s.logo} src={config.branding.logoUrl} alt={business.name}/>
        <div><b>{business.name}</b><p>{presentation.slogan}</p></div>
        <a href="#top">Back to top ↑</a>
      </footer>
    </div>
  )
}
