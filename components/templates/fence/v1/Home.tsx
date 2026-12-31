/* eslint-disable @next/next/no-img-element */
import { useState } from 'react'
import { ArrowRight, Menu, Plus, X } from 'lucide-react'
import type { FenceBusiness } from '@/lib/fence/business'
import { STYLES, type StyleId } from '@/lib/fence/catalog'
import { fencePhrase, styleDefaults, type FenceDesign } from '@/lib/fence/design'
import { Brand } from './brand'
import s from './fence.module.css'

const LINKS = [['#styles', 'Fence styles'], ['#how', 'How it works'], ['#faqs', 'FAQs']] as const

const STEPS = [
  ['Choose a look', 'Pick a style, a color and a height. Add a gate if you need one.'],
  ['Tell us about your yard', 'Give us a rough length, or ask us to measure. Say if an old fence has to come out.'],
  ['Confirm it on site', 'We walk the line with you, check the ground and put the estimate in writing.'],
]

const FAQS = [
  ["What if I don't know how long my fence is?", 'Send the request anyway and choose “I need help measuring”. A rough number helps us plan the visit, but we measure on site either way.'],
  ['Can I add a gate?', 'Yes. The designer shows a 4 ft walk gate that matches the fence. If you need a wider opening, tell us when we talk.'],
  ['Can you take out my old fence?', 'Tell us in the request if there is one. We look at it during the visit and include it in the estimate.'],
  ['When do I get a price?', 'After we have seen the yard. The ground, the corners and the way in all change the cost, so we don’t show a price online.'],
]

const CARD_IMAGES: Record<StyleId, { src: string; alt: string }> = {
  'vinyl-privacy': { src: '/fence/card-vinyl.webp', alt: 'Design example of a 6 ft white vinyl privacy fence on a lawn' },
  'horizontal-wood': { src: '/fence/card-cedar.webp', alt: 'Design example of a 6 ft horizontal cedar fence with visible grain' },
  'flat-top-aluminum': { src: '/fence/card-aluminum.webp', alt: 'Design example of a 4 ft black aluminum fence with the garden visible behind it' },
}

export function Home({ business, onDesign, onQuick }: {
  business: FenceBusiness
  onDesign: (preset?: FenceDesign, focus?: 'gate') => void
  onQuick: () => void
}) {
  const [menu, setMenu] = useState(false)
  // The hero picture only exists for the example this company opens with; others use the matching design render.
  const heroIsExample = business.example.style === 'vinyl-privacy'

  return (
    <>
      <header className={s.header}>
        <div className={s.wrap}>
          <a href="#top" className={s.brandLink} aria-label={`${business.name}, top of page`}><Brand business={business} /></a>
          <nav id="fence-links" aria-label="Page" className={s.links} data-open={menu || undefined}>
            {LINKS.map(([href, label]) => <a key={href} href={href} onClick={() => setMenu(false)}>{label}</a>)}
            <button type="button" className={`${s.button} ${s.menuDesign}`} onClick={() => onDesign()}>Design my fence</button>
          </nav>
          <button type="button" className={`${s.button} ${s.headerButton}`} onClick={() => onDesign()}>Design my fence</button>
          <button type="button" className={s.menuButton} aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} aria-controls="fence-links" onClick={() => setMenu(!menu)}>
            {menu ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
          </button>
        </div>
      </header>

      <div className={s.hero} id="top">
        <div className={s.heroText}>
          <p className={s.place}>Residential fencing · {business.area}</p>
          <h1>{business.hero.title}</h1>
          <p className={s.lead}>{business.hero.text}</p>
          <div className={s.actions}>
            <button type="button" className={s.button} onClick={() => onDesign()}>Design my fence <ArrowRight size={18} aria-hidden /></button>
            <button type="button" className={s.buttonQuiet} onClick={onQuick}>Just get an estimate</button>
          </div>
          <p className={s.note}>No measurements needed to start.</p>
        </div>
        <figure className={s.heroPicture}>
          {heroIsExample
            ? <img src="/fence/hero.webp" srcSet="/fence/hero-s.webp 960w, /fence/hero.webp 1920w" sizes="(max-width: 900px) 100vw, 60vw" width={1920} height={1280} alt="A 6 ft white vinyl privacy fence along a green lawn, with a stucco house and palms behind it" fetchPriority="high" />
            : <img src={`/fence/designs/${business.example.finish}-${business.example.height}.webp`} width={1200} height={800} alt={`Design example: ${fencePhrase(business.example)}`} fetchPriority="high" />}
          <figcaption>Design example: {fencePhrase(business.example)}</figcaption>
        </figure>
      </div>

      <section className={s.section} id="styles">
        <div className={s.wrap}>
          <h2>Start with what the fence is for.</h2>
          <ul className={s.cards} data-count={business.styles.length}>
            {business.styles.map((id) => {
              const preset: FenceDesign = { style: id, ...styleDefaults(id), gate: 'none' }
              const card = business.cards[id]!
              return (
                <li key={id}>
                  <img src={CARD_IMAGES[id].src} width={900} height={720} loading="lazy" alt={CARD_IMAGES[id].alt} />
                  <h3>{card.title}</h3>
                  <p>{card.text}</p>
                  <button type="button" className={s.textButton} onClick={() => onDesign(preset)} aria-label={`Try this style: ${STYLES[id].label}`}>Try this style <ArrowRight size={18} aria-hidden /></button>
                </li>
              )
            })}
          </ul>
          <p className={s.credit}>Pictures are design examples made with our fence designer, not photos of finished jobs.</p>
        </div>
      </section>

      <section className={s.gate}>
        <div className={s.wrap}>
          <img src="/fence/gate.webp" width={1920} height={880} loading="lazy" alt="Design example of an open cedar walk gate with a path leading to a bench by the house" />
          <div className={s.gateText}>
            <h2>Room for the mower?</h2>
            <div>
              <p>A 4 ft walk gate matches the fence and swings into the yard. Open and close it in the designer to see how it sits.</p>
              <button type="button" className={s.buttonLine} onClick={() => onDesign(business.gateExample, 'gate')}>Try a walk gate</button>
            </div>
          </div>
        </div>
      </section>

      <section className={s.section} id="how">
        <div className={s.wrap}>
          <h2>From a look you like to a line in the ground.</h2>
          <ol className={s.steps}>
            {STEPS.map(([title, text], i) => <li key={title}><span aria-hidden>{i + 1}</span><h3>{title}</h3><p>{text}</p></li>)}
          </ol>
        </div>
      </section>

      <section className={`${s.section} ${s.faqs}`} id="faqs">
        <div className={s.wrap}>
          <h2>Before you ask</h2>
          <div>
            {FAQS.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}<Plus size={20} aria-hidden /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className={s.closing}>
        <div className={s.wrap}>
          <h2>Have a yard in mind?</h2>
          <div className={s.actions}>
            <button type="button" className={s.buttonWarm} onClick={() => onDesign()}>Design my fence</button>
            <button type="button" className={s.buttonQuiet} onClick={onQuick}>Just get an estimate</button>
          </div>
        </div>
      </section>

      <footer className={s.footer}>
        <div className={s.wrap}>
          <Brand business={business} reversed />
          <p>{business.name} is a fictional contractor, made for an interactive demo. Requests sent from this page stay in your browser.</p>
        </div>
      </footer>
    </>
  )
}
