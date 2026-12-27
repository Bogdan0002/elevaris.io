'use client'

import { useState } from 'react'
import { ArrowDownRight, ArrowRight, BatteryCharging, Car, Check, ChevronDown, CircleDot, Container, MapPin, Phone, Truck } from 'lucide-react'
import { formatPhoneLink } from '@/lib/previews/helpers'
import { pexels } from '@/lib/previews/specialty/presentation'
import { explainTirePart, parseTireSize, type TireSizePart } from '@/lib/previews/specialty/tire-size'
import { GeoField } from '../GeoField'
import { TireSidewall } from '../TireSidewall'
import { useSpecialty } from '../shared'
import { needs, positions, presets, vehicles, type Vehicle } from './wheels'
import s from './rescue.module.css'

const icons = [Car, Truck, Truck, Container]
function go(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  }))
}

function SizeGuide({ size }: { size: string }) {
  const [part, setPart] = useState<TireSizePart>('width')
  const tire = parseTireSize(size) || parseTireSize('225/65R17')!
  const info = explainTirePart(part, tire)
  return <details className={s.guide}>
    <summary>Where do I find my tire size? <ChevronDown size={16}/></summary>
    <p>Look for a code like 225/65R17 on the sidewall. Tap a number to read it. Leave this blank if you’re unsure.</p>
    <TireSidewall size={tire} active={part} onSelect={setPart} className="mx-auto w-52" />
    <p><b>{info.label}</b> {info.value}</p>
  </details>
}

/* eslint-disable @next/next/no-img-element */
export default function RescuePage() {
  const { config, presentation: p, profile } = useSpecialty()
  const { business, site } = config
  const tel = 'tel:' + formatPhoneLink(business.phone)
  const [vehicle, setVehicle] = useState<Vehicle>('Car / SUV')
  const [count, setCount] = useState(2)
  const [dual, setDual] = useState(false)
  const [wheels, setWheels] = useState<string[]>([])
  const [need, setNeed] = useState('Flat tire')
  const [size, setSize] = useState('')
  const [location, setLocation] = useState('')
  const [notes, setNotes] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const battery = need === 'Jump-start' || need === 'Battery help'
  const select = (next: Vehicle) => {
    if (next === vehicle) return
    setVehicle(next)
    setWheels([])
    setSize('')
    setDual(next === 'Semi')
    setCount(next === 'Semi' ? 3 : 2)
  }
  const start = (topic?: string, problem?: string) => {
    if (topic) {
      const [type, assistance] = presets[topic] || [null, 'Not sure']
      if (type) select(type)
      else if (problem && topic === 'jump') select('Pickup')
      setNeed(!problem && (topic === 'semi' || topic === 'heavy') ? 'Not sure' : assistance)
      setNotes(problem || '')
    }
    setDone(false)
    go('rescue')
  }
  const request = [
    ['Location', location], ['Vehicle', vehicle], ['Help needed', need],
    ...battery ? [] : [['Wheel position', wheels.join(', ') || 'To confirm'], ['Tire size', size || 'To confirm']],
    ['Details', notes], ['Name', name], ['Callback', phone],
  ].filter(([, value]) => value)
  const logo = <img className={s.logo} src={config.branding?.logoUrl} alt={business.name} />
  const rating = <a className={s.rating} href={p.profileUrl} target="_blank" rel="noreferrer"><strong>{p.rating?.toFixed(1)}</strong><span>★★★★★</span> Google · {p.reviewCount} reviews</a>
  const call = <a href={tel} className={s.call}><Phone size={18}/> Call now · {business.phone}</a>

  return <div id="top" className={s.page}>
    <header><div className={s.wrap}>
      <a href="#top">{logo}</a>
      <nav><a href="#rescue">Request help</a><a href="#services">Services</a><a href="#about">Coverage</a></nav>
      <a href={tel} className={s.number}><Phone size={19} fill="currentColor"/><span>Call 24/7</span>{business.phone}</a>
    </div></header>
    <section className={s.hero}>
      <img src={p.heroImage} alt="Illustrative roadside tire change on a semi at dusk" fetchPriority="high"/>
      <div className={s.wrap}>
        <div className={s.kicker}>Mobile tire rescue · {business.city}, OK</div>
        <h1>{site?.hero.lines.map(line => <span key={line}>{line.replace(/\*/g, '')} </span>)}</h1>
        <p>{p.subheadline}</p>
        <div className={s.actions}>
          <button className={s.primary} onClick={() => start()}>{profile.hero.primaryCta}<ArrowDownRight/></button>
          <a className={s.call} href={tel}><Phone size={17}/> Call now <small>Available 24/7</small></a>
        </div>
        {rating}
      </div>
    </section>
    <div className={s.route}><div className={s.wrap}><MapPin size={19}/><b>New Cordell</b><i/> Washita County <i/> US-183 <i/> I-40 corridor</div></div>
    <section className={s.wrap} id="rescue">
      <div className={s.kicker}>Emergency roadside assistance</div>
      <h2>Request tire <em>rescue.</em></h2>
      <div className={s.grid}>
        <div className={s.panel}>
          <h3><span>01</span> What are you driving?</h3>
          <div className={s.types}>{vehicles.map((type, i) => {
            const Icon = icons[i]
            return <button key={type} onClick={() => select(type)} aria-pressed={vehicle === type}><Icon/>{type}</button>
          })}</div>
          <div className={s.options}>
            {(vehicle === 'Semi' || vehicle === 'Trailer') && <select aria-label="Axles" value={count} onChange={event => { setWheels([]); setCount(Number(event.target.value)) }}>
              {(vehicle === 'Semi' ? [2,3] : [1,2,3]).map(n => <option key={n} value={n}>{n} {n === 1 ? 'axle' : 'axles'}</option>)}
            </select>}
            {vehicle !== 'Car / SUV' && <label><input type="checkbox" checked={dual} onChange={() => { setWheels([]); setDual(!dual) }}/> Dual wheels</label>}
          </div>
          {battery ? <div className={s.battery}><BatteryCharging size={86}/><strong>{need}</strong> No tire details needed.</div> : <>
            <div className={s.map}>
              <div className={s.legend}><span>Driver</span><b>↑ Front</b><span>Passenger</span></div>
              <div className={s.axles} data-type={vehicle}>
                <div className={s.chassis}><i/><i/></div>
                {positions(vehicle,count,dual).map(({axle,sides}) => <div key={axle} className={s.axle}>
                  <strong>{axle}</strong>
                  {sides.map((side, i) => <div key={i}>{side.map(wheel => <button key={wheel} data-wheel={wheel} aria-label={wheel} aria-pressed={wheels.includes(wheel)}
                    onClick={() => setWheels(wheels.includes(wheel) ? wheels.filter(item => item !== wheel) : [...wheels,wheel])}>
                    {wheels.includes(wheel) && <Check size={18} strokeWidth={4}/>}
                    {side.length > 1 && <small>{wheel.endsWith('Inner') ? 'IN' : 'OUT'}</small>}
                  </button>)}</div>)}
                </div>)}
              </div>
              <p aria-live="polite">{wheels.join(' / ') || 'Tap the affected tires, or skip if unsure.'}</p>
            </div>
            <label htmlFor="size">Tire size <small>Optional</small></label>
            <input id="size" value={size} onChange={e => setSize(e.target.value)} placeholder="225/65R17 or 295/75R22.5" maxLength={45}/>
            <SizeGuide size={size}/>
          </>}
        </div>
        <div className={s.panel}>
          <h3><span>02</span> Where are you stopped?</h3>
          <GeoField id="location" value={location} onChange={setLocation} placeholder="Road, exit or mile marker" inputClassName={s.location}/>
          {error && !location.trim() && <p className="mt-2 text-orange-300" role="alert">Add your location to continue.</p>}
          <h3><span>03</span> What do you need?</h3>
          <div className={s.needs}>{needs.map(item => <button key={item} aria-pressed={need === item} onClick={() => setNeed(item)}>{item}</button>)}</div>
          <label htmlFor="details">Anything else? <small>Optional</small></label>
          <textarea id="details" value={notes} onChange={event => setNotes(event.target.value)} placeholder="Direction of travel, landmark, spare tire or unit number"/>
          <button data-studio-send className={s.primary} onClick={() => { setDone(false); go('quote') }}>Continue to contact <ArrowRight/></button>
          <a className={s.inline} href={tel}>Need help now? Call {business.phone}</a>
        </div>
      </div>
      <form id="quote" className={s.ticket} onSubmit={event => {
        event.preventDefault()
        if (!location.trim()) { setError('Enter your location or use GPS.'); go('location'); document.getElementById('location')?.focus({preventScroll:true}); return }
        if (!name.trim() || !/^(1)?[0-9]{10}$/.test(phone.replace(/\D/g,''))) { setError('Add your name and a 10-digit callback number.'); return }
        setError(''); setDone(true); go('quote')
      }}>
        <div data-concerns-field>
          <h3>{done ? 'Your rescue summary' : 'Your roadside request'}</h3>
          <dl>{request.map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
          <button type="button" onClick={() => start()}>Edit rescue details ↑</button>
        </div>
        <div>
          {done ? <><h3>Call to confirm help</h3><p>This is a preview. No request was sent and no truck has been dispatched. Use the details here when you call.</p>{call}
            <button type="button" onClick={() => setDone(false)}>Edit contact details</button></> :
          <><h3><span>04</span> How can we reach you?</h3>
            <label htmlFor="name">Name</label><input id="name" autoComplete="name" required value={name} onChange={e => setName(e.target.value)}/>
            <label htmlFor="callback">Callback number</label><input type="tel" id="callback" autoComplete="tel" required value={phone} onChange={e => setPhone(e.target.value)}/>
            {error && location.trim() && !error.includes('GPS') && <p role="alert">{error}</p>}
            <button className={s.primary}>Review rescue request <ArrowRight/></button>
            <p>Preview only. Call for actual roadside assistance.</p></>}
        </div>
      </form>
    </section>
    <section className={s.dark}>
      <div className={s.wrap}>
        <div className={s.kicker}>Flat tire rescue</div>
        <h2>What happened?</h2>
        <div className={s.problems}>{site?.problems.map(({topic,says},i) => <button key={topic} data-problem={topic} onClick={() => start(topic,says)}>
          <small>0{i+1}</small>{says}<ArrowRight/></button>)}</div>
      </div>
    </section>
    <section className={s.wrap} id="services">
      <div className={s.kicker}>Emergency tire assistance</div>
      <h2>24-hour mobile <em>tire repair.</em></h2>
      <div className={s.services}>{p.services.map(({name,description},i) => {
        const topic = site!.topics[i].topic
        return <article key={topic}><h3>{name}</h3><p>{description}</p><button onClick={() => start(topic)}>Request help <ArrowRight size={16}/></button></article>
      })}</div>
    </section>
    <section className={s.dark} id="about"><div className={s.wrap}>
      <div className={s.about}>
        <img src={pexels(profile.images.about,1100)} alt="Semi on the open highway" loading="lazy"/>
        <div><div className={s.kicker}>Western Oklahoma</div>
          <h2>{site?.about.title[0]} <em>{site?.about.title[1]}</em></h2>
          {p.about.map(line => <p key={line}>{line}</p>)}
          <p>Trucker Path lists more than 15 years of tire industry experience. Drivers mention clear updates, fair pricing and help at night and on weekends in their Google reviews.</p>
          {rating}
        </div>
      </div>
    </div></section>
    <footer className={s.wrap} id="visit">
      {logo}<div><b>Mobile service · Open 24/7</b><p>Listed base at {business.address}</p>
      <a href={p.reviewUrl} target="_blank" rel="noreferrer">Leave a Google review ↗</a></div>
      {call}
    </footer>
  </div>
}
