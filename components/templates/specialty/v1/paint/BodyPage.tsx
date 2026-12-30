'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { ArrowRight, ArrowUpRight, Camera, ChevronDown, Menu, Paintbrush, Phone, ScanLine, X } from 'lucide-react'
import { formatPhoneLink } from '@/lib/previews/helpers'
import { viewForPart, type PartsVehicle } from '@/lib/previews/specialty/parts-map'
import { pexels } from '@/lib/previews/specialty/presentation'
import type { StudioTarget } from '@/lib/previews/specialty/types'
import { DamageStudio } from '../DamageStudio'
import { QuoteForm } from '../Hero'
import { Gallery } from '../Modules'
import { Visit } from '../Sections'
import { concernsRequest, onStudio, useConcerns } from '../concerns-store'
import { useSpecialty } from '../shared'
import { Comparison } from '../truck/Comparison'
import { Wordmark } from '../Wordmark'
import { ColorPicker, ColorTruck } from './ColorHero'
import { colors, shades, type PaintColor } from './palette'
import { PaintStudio, rememberVehicle } from './PaintStudio'
import s from './paint.module.css'

type Mode = 'repair' | 'customize'
const actions: Record<string, StudioTarget> = {
  collision: { view: 'rear', pick: 'collision', part: 'rear-bumper' },
  bumper: { view: 'front', pick: 'crack', part: 'front-bumper' },
  dent: { view: 'driver', pick: 'scratch', part: 'door-fl' },
  rust: { view: 'driver', pick: 'rust' },
}
const STATES: Record<string, string> = { OK: 'Oklahoma', IN: 'Indiana' }
const nav = [['project', 'Project studio'], ['services', 'Bodywork'], ['gallery', 'Gallery'], ['visit', 'Visit us']]

function focusProject() {
  requestAnimationFrame(() => document.getElementById('project')?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  }))
}

/* eslint-disable @next/next/no-img-element */
export default function BodyPage() {
  const { config, presentation, profile, isPreview } = useSpecialty()
  const { business, site } = config
  const phone = business.phone
  const [menu, setMenu] = useState(false)
  // The page wears the color that is picked, from the logo to the last button.
  const live = site?.paintStudio?.hero === 'pickup'
  const [color, setColor] = useState<PaintColor>(colors.find(item => item.hex === site?.look.brand) || colors[2])
  const tone = shades(color.hex)
  const paint = live ? { '--brand': tone.solid, '--brand-rgb': tone.rgb, '--on-brand': tone.on, '--mark': tone.light, '--pale': tone.pale } as CSSProperties : undefined
  const [vehicle, setVehicle] = useState<PartsVehicle>(live ? 'truck' : 'car')
  const [mode, setMode] = useState<Mode>('customize')
  const [target, setTarget] = useState<StudioTarget>()
  const [preset, setPreset] = useState<{ restoration: boolean }>()
  const list = useConcerns()
  const damage = list.some(item => item.id.startsWith('damage:'))
  const painted = list.some(item => item.id === 'paint-spec')
  useEffect(() => onStudio(() => {
    setMode(damage || !painted ? 'repair' : 'customize')
    focusProject()
  }), [damage, painted])
  const changeVehicle = (next: PartsVehicle) => {
    const incompatible = list.filter(item => item.id.startsWith('damage:') && !viewForPart(next, item.id.split(':')[1], 'driver'))
    if (incompatible.length) {
      const panels = Array.from(new Set(incompatible.map(item => item.area))).join(', ')
      if (!window.confirm('Switch vehicles and remove marks for panels that do not carry over? ' + panels)) return
      incompatible.forEach(item => concernsRequest.remove(item.id))
    }
    setVehicle(next)
    rememberVehicle(next)
  }
  const go = (next: Mode) => {
    setMode(next)
    focusProject()
  }
  const choose = (topic: string) => {
    if (topic === 'paint' || topic === 'restoration') {
      setPreset({ restoration: topic === 'restoration' })
      go('customize')
    } else {
      setTarget({ ...actions[topic] })
      go('repair')
    }
  }
  const logo = !config.branding?.logoUrl && profile.wordmark ? <Wordmark spec={profile.wordmark} /> : <img className={s.logo} src={config.branding?.logoUrl} alt={business.name} />
  const call = <a className={s.phone} href={'tel:' + formatPhoneLink(phone)}><Phone size={16}/> <span>Call</span> {phone}</a>

  return <div id="top" className={live ? s.page + ' ' + s.live : s.page} style={paint}>
    <header className={s.header} onKeyDown={e => { if (e.key === 'Escape') setMenu(false) }}>
      <div className={s.wrap}>
        <a href="#top" onClick={() => setMenu(false)}>{logo}</a>
        <nav id="shop-menu" className={menu ? s.open : undefined} aria-label="Shop">
          {nav.map(([id, label]) => <a href={'#' + id} key={id} onClick={() => setMenu(false)}>{label}</a>)}
          <a href="#quote" onClick={() => setMenu(false)}>Estimate <ArrowUpRight size={15}/></a>
        </nav>
        {call}
        <button className={s.menu} aria-label="Shop menu" aria-controls="shop-menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X/> : <Menu/>}</button>
      </div>
    </header>
    <main>
      <section className={s.hero}>
        <div className={s.wrap}>
          <div className={s.eyebrow}>Auto body • {business.city}, {STATES[business.state || ''] || business.state}</div>
          <h1>{site?.hero.lines.map(line => <span key={line}>{line.replace(/\*/g, '')} </span>)}</h1>
          {live ? <><ColorTruck color={color} /><ColorPicker color={color} onColor={setColor} /></> : <figure>
            <img src={presentation.heroImage} alt="Metallic purple muscle car under workshop lights" fetchPriority="high" />
            <figcaption>Concept image</figcaption>
          </figure>}
          <p>{presentation.subheadline}</p>
          <div className={s.actions}>
            <button className={s.primary} onClick={() => go('customize')}>{profile.hero.primaryCta}<ArrowRight /></button>
            <button className={s.secondary} onClick={() => go('repair')}>Show your damage <ScanLine /></button>
          </div>
        </div>
      </section>
      <div id="project" className={s.project}>
        <div className={s.modes} role="group" aria-label="Project mode">
          <button data-mode="repair" aria-pressed={mode === 'repair'} onClick={() => setMode('repair')}>
            <span>01</span> {live ? 'Fix the damage' : 'Repair my car'} <ScanLine/>
          </button>
          <button data-mode="customize" aria-pressed={mode === 'customize'} onClick={() => setMode('customize')}>
            <span>02</span> {live ? 'Pick the paint' : 'Customize my car'} <Paintbrush/>
          </button>
        </div>
        <div hidden={mode !== 'customize'}>
          <PaintStudio vehicle={vehicle} onVehicleChange={changeVehicle} color={color} onColor={setColor} preset={preset} />
        </div>
        <div hidden={mode !== 'repair'}>
          <DamageStudio sharedVehicle={vehicle} onVehicleChange={changeVehicle} target={target} />
        </div>
      </div>

      {live && <section className={s.slide} aria-label="Before and after">
        <div className={s.wrap}>
          <div>
            <h2>Slide the dent <em>out.</em></h2>
            <p>Look at the light in the paint. On a straight door it runs in one clean line. On yours, take one photo along the side like this and one up close.</p>
            <button className={s.secondary} onClick={() => go('repair')}>Show your damage <ScanLine /></button>
          </div>
          <figure>
            <Comparison compare labels={['Before', 'After']} styles={s} sliderLabel="Compare the damaged door with the finished one"
              before={<img src="/paint-studio/door-before.webp" alt="Dark car with a crushed fender and long scrapes across the door" loading="lazy" />}>
              <img src="/paint-studio/door-after.webp" alt="The same door and fender, straight and glossy" loading="lazy" />
            </Comparison>
            <figcaption>Illustration, not a customer’s car</figcaption>
          </figure>
        </div>
      </section>}
      <section className={s.problems}>
        <div className={s.wrap}>
          <div className={s.eyebrow}>Start with your car</div>
          <h2>What do you <em>have in mind?</em></h2>
          <div>
            {profile.quickMatch?.items.map((item, index) => <button key={item.id} data-problem={item.id} onClick={() => choose(item.id.split('-')[0])}>
              <span>0{index + 1}</span> <strong>“{item.problem}”</strong> <ArrowUpRight/>
            </button>)}
          </div>
        </div>
      </section>
      <section id="services" className={s.services}>
        <div className={s.wrap}>
          <div>
            <div className={s.eyebrow}>Project inquiries</div>
            <h2>Bodywork <em>&amp; paint.</em></h2>
            <p>Ask {business.name} about your project. The shop can confirm the scope, timing and available options.</p>
          </div>
          <div>
            {presentation.services.map((item, index) => <details key={item.key} open={live && index === 0}>
              <summary>{item.name}<ChevronDown /></summary>
              <p>{item.description}</p>
              <button onClick={() => choose(item.key)}>Start this project <ArrowUpRight size={16}/></button>
            </details>)}
          </div>
        </div>
      </section>
      {(isPreview || !presentation.gallery.isExample) && <Gallery/>}
      <section id="about" className={s.about}>
        <div className={s.wrap}>
          <figure>
            <img src={pexels(profile.images.about, 1000)} alt="A technician working a dent out of a body panel" loading="lazy" />
            <figcaption>Illustrative photography</figcaption>
          </figure>
          <div>
            <div className={s.eyebrow}>{business.name}</div>
            <h2>{site?.about.title[0]} <em>{site?.about.title[1]}</em></h2>
            {presentation.about.map(text => <p key={text}>{text}</p>)}
            {call}
          </div>
        </div>
      </section>
      <section className={s.estimate}>
        <div className={s.wrap}>
          <div>
            <div className={s.eyebrow}>Project estimate</div>
            <h2>{site?.closing}</h2>
            <p><Camera/> Add up to four photos of the damage, the whole vehicle or a finish you like. Include the year, make and model if you know them.</p>
            <button className={s.secondary} onClick={() => go(mode)}>Back to project studio <ArrowUpRight/></button>
          </div>
          <QuoteForm/>
        </div>
      </section>
      <Visit/>
    </main>
    <footer className={s.wrap}>
      <a href="#top">{logo}</a>
      <p>{presentation.slogan}</p>
      <a href={presentation.profileUrl} target="_blank" rel="noopener noreferrer">Google profile <ArrowUpRight size={15}/></a>
      <a href={presentation.reviewUrl} target="_blank" rel="noopener noreferrer">Leave a Google review <ArrowUpRight size={15}/></a>
    </footer>
  </div>
}
