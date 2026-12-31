'use client'

/* eslint-disable @next/next/no-img-element */
import { useState } from 'react'
import { ArrowRight, MapPin, Menu, Phone, Plus, X } from 'lucide-react'
import { lookProblem, type FenceBusiness } from '@/lib/fence/business'
import { FAMILIES, STYLES, familiesOf, stylesOf, type FamilyId, type StyleId } from '@/lib/fence/catalog'
import { designImage, fencePhrase, heroImage, offeredStyle, plainDesign, swatchImage, type Look } from '@/lib/fence/design'
import { YARD_LINE } from '@/lib/fence/yard'
import { BeforeAfter } from './BeforeAfter'
import { Brand } from './brand'
import s from './fence.module.css'
import h from './home.module.css'

/** The fence in the before and after pictures. */
const PAIR: Look = { design: plainDesign('vinyl-lattice', { finish: 'sand' }), gates: [{ kind: 'walk', widthFt: 4 }] }
/** Every material has one picture from arm's length, in this style. */
const NEAR: Record<FamilyId, StyleId> = { vinyl: 'vinyl-privacy', wood: 'horizontal-wood', aluminum: 'flat-top-aluminum', 'chain-link': 'chain-link', composite: 'composite-horizontal' }

/** The one evening picture shows walnut with post lights. Everything else comes from the set of all styles. */
function galleryImage(look: Look) {
  const { design } = look
  if (design.light === 'solar' && design.style === 'horizontal-wood' && design.finish === 'walnut') return { src: '/fence/gates/evening.webp', small: undefined, exact: true, height: design.height }
  return { ...designImage(look), small: designImage(look, 'small').src }
}

export interface HomeActions {
  /** Opens the designer, with a look when one was picked. */
  onDesign: (look?: Look, towards?: 'gates') => void
  onPlan?: () => void
  onFind?: () => void
  onQuick: () => void
}

export function Home({ business, onDesign, onPlan, onFind, onQuick }: { business: FenceBusiness } & HomeActions) {
  const [menu, setMenu] = useState(false)
  const [hero, setHero] = useState(0)
  /** Pictures that were asked for. The others are not loaded, and none is taken away again. */
  const [seen, setSeen] = useState([0])
  const [touched, setTouched] = useState(false)
  const [family, setFamily] = useState<FamilyId | null>(null)
  const phone = business.mode === 'live' ? business.phone : undefined
  const families = familiesOf(business.styles)
  const shown = business.heroLooks[hero]
  const galleryFamilies = families.filter((id) => business.gallery.some((item) => STYLES[item.look.design.style].family === id))
  const gallery = business.gallery.filter((item) => !family || STYLES[item.look.design.style].family === family)
  const doors = business.gates.includes('walk') || business.gates.includes('double')
  const start = () => onDesign(touched ? shown.look : undefined)

  function show(index: number) {
    setHero(index)
    setTouched(true)
    setSeen((now) => (now.includes(index) ? now : [...now, index]))
  }
  const links: [string, string][] = [
    ['#styles', 'Styles'],
    ...(doors ? [['#gates', 'Gates'] as [string, string]] : []),
    business.projects?.length ? ['#projects', 'Projects'] : ['#examples', 'Examples'],
    ...(business.faq.length ? [['#faq', 'FAQ'] as [string, string]] : []),
  ]

  return (
    <>
      <header className={h.header}>
        <div className={h.wrap}>
          <a href="#top" className={h.home} aria-label={business.name}><Brand business={business} /></a>
          <nav id="fence-menu" className={h.links} data-open={menu || undefined} aria-label="Main">
            {links.map(([to, text]) => <a key={to} href={to} onClick={() => setMenu(false)}>{text}</a>)}
            {phone && <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className={h.menuPhone}><Phone size={17} aria-hidden /> {phone}</a>}
          </nav>
          {phone && <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className={h.phone}><Phone size={17} aria-hidden /> {phone}</a>}
          <button type="button" className={`${s.button} ${h.headerButton}`} data-small onClick={start} aria-label="Design my fence"><b>Design<span> my fence</span></b></button>
          <button type="button" className={h.menuButton} aria-expanded={menu} aria-controls="fence-menu" aria-label={menu ? 'Close menu' : 'Menu'} onClick={() => setMenu(!menu)}>{menu ? <X size={24} aria-hidden /> : <Menu size={24} aria-hidden />}</button>
        </div>
      </header>

      <main id="top">
        <section className={h.hero}>
          <div className={`${h.wrap} ${h.heroText}`}>
            <div>
              <p className={h.place}>{business.hero.eyebrow}</p>
              <h1>{business.hero.title}</h1>
            </div>
            <p className={h.lead}>{business.hero.text}</p>
            <div className={h.heroSide}>
              <div className={h.actions}>
                <button type="button" className={s.button} onClick={start}>Design my fence</button>
                <button type="button" className={s.buttonLine} onClick={onQuick}>Request a free estimate</button>
              </div>
              {onFind && <button type="button" className={`${s.link} ${h.find}`} onClick={onFind}><MapPin size={18} aria-hidden /> Find my yard</button>}
            </div>
          </div>
          <div className={h.panorama}>
            {seen.map((index) => {
              const { wide, small } = heroImage(business.heroLooks[index].look)
              return (
                <picture key={index} data-shown={index === hero || undefined}>
                  <source media="(max-width: 700px)" srcSet={small} />
                  <img src={wide} width={2400} height={1000} alt={index === hero ? `${fencePhrase(business.heroLooks[index].look.design)} behind a one-story house, with a gate at the garden path` : ''} fetchPriority={index ? undefined : 'high'} />
                </picture>
              )
            })}
            <div className={h.wrap}>
              <div className={h.rail} role="group" aria-label="Change the fence in the picture" data-count={business.heroLooks.length}>
                {business.heroLooks.map((item, index) => (
                  <button type="button" key={item.label} aria-pressed={index === hero} onClick={() => show(index)}>
                    <img src={swatchImage(item.look.design)} width={300} height={200} alt="" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {!lookProblem(business, PAIR) && (
          <section className={h.change}>
            <div className={h.wrap}>
              <BeforeAfter alt="The yard with a tan vinyl fence, a lattice top and a walk gate" />
              <div className={h.changeText}>
                <h2>From open lawn to a yard of your own.</h2>
                <p>Same yard, same spot. The fence is six feet of tan vinyl with a foot of lattice at the top, so light still gets in.</p>
                <button type="button" className={s.buttonLine} onClick={() => onDesign(PAIR)}>Try this design</button>
              </div>
            </div>
          </section>
        )}

        <section id="styles" className={h.materials}>
          <div className={`${h.wrap} ${h.head}`}>
            <h2>Up close, the material decides.</h2>
            <p>How much it hides, how it ages and what you do about it.</p>
          </div>
          <ul className={h.board} data-count={families.length}>
            {families.map((id) => {
              const styles = stylesOf(id, business.styles)
              const lead = styles.includes(NEAR[id]) ? NEAR[id] : styles[0]
              const { finishes } = offeredStyle(business, lead)
              return (
                <li key={id}>
                  <img src={`/fence/near/${NEAR[id]}.webp`} width={1000} height={1200} loading="lazy" alt={`${FAMILIES[id].label} fence from close up`} />
                  <h3>{FAMILIES[id].label}</h3>
                  <p>{FAMILIES[id].privacy}</p>
                  <p>{FAMILIES[id].care}</p>
                  <div className={h.finishes}>
                    <span className={h.dots} aria-hidden>{finishes.map((finish) => <i key={finish.id} style={{ background: finish.swatch }} />)}</span>
                    <span>{finishes.map((finish) => finish.short ?? finish.label).join(', ')}</span>
                  </div>
                  <button type="button" className={s.link} onClick={() => onDesign({ design: { ...plainDesign(lead), ...(finishes[0] ? { finish: finishes[0].id } : {}), height: offeredStyle(business, lead).defaultHeight }, gates: [] })}>
                    {styles.length > 1 ? `See ${styles.length} ${FAMILIES[id].label.toLowerCase()} styles` : `Try ${FAMILIES[id].label.toLowerCase()}`}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        {doors && (
          <section id="gates" className={h.gates}>
            <div className={h.wrap}>
              <div className={h.gatesText}>
                <h2>Four feet for you. Twelve for the truck.</h2>
                <p>A gate is easier to plan now than to add later. Think about bins, the mower and whatever has to get into the yard one day.</p>
                <button type="button" className={s.buttonLine} onClick={() => onDesign(undefined, 'gates')}>Try a gate</button>
              </div>
              {business.gates.includes('double') && (
                <figure className={h.gateWide}>
                  <img src="/fence/gates/double.webp" width={1400} height={1000} loading="lazy" alt="An open double gate in dark walnut across a driveway" />
                  <figcaption><Measure text="12 ft" /><span><strong>Double gate.</strong> A car, a trailer or a riding mower.</span></figcaption>
                </figure>
              )}
              {business.gates.includes('walk') && (
                <figure className={h.gateNarrow}>
                  <img src="/fence/gates/walk.webp" width={1400} height={1000} loading="lazy" alt="An open walk gate with a stone path leading to the patio" />
                  <figcaption><Measure text="4 ft" /><span><strong>Walk gate.</strong> People, bikes and trash bins.</span></figcaption>
                </figure>
              )}
            </div>
          </section>
        )}

        {business.projects?.length ? (
          <section id="projects" className={h.section}>
            <div className={h.wrap}>
              <div className={h.head}><h2>Work we have finished</h2></div>
              <ul className={h.gallery}>{business.projects.map((item) => <li key={item.photo.src}><img src={item.photo.src} alt={item.photo.alt} loading="lazy" /><h3>{item.title}</h3><p>{item.place}</p></li>)}</ul>
            </div>
          </section>
        ) : null}

        {business.gallery.length > 0 && (
          <section id="examples" className={h.section}>
            <div className={h.wrap}>
              <div className={h.head}>
                <h2>Start from one of these.</h2>
                <p>Examples made with the designer, not finished jobs. Open one and change whatever you like.</p>
              </div>
              {galleryFamilies.length > 1 && (
                <div className={h.filters} role="group" aria-label="Material">
                  <button type="button" aria-pressed={!family} onClick={() => setFamily(null)}>All</button>
                  {galleryFamilies.map((id) => <button type="button" key={id} aria-pressed={family === id} onClick={() => setFamily(id)}>{FAMILIES[id].label}</button>)}
                </div>
              )}
              <ul className={h.gallery} data-count={gallery.length}>
                {gallery.map((item) => {
                  const image = galleryImage(item.look)
                  return (
                    <li key={item.title}>
                      <button type="button" onClick={() => onDesign(item.look)}>
                        <img src={image.src} srcSet={image.small && `${image.small} 420w, ${image.src} 1200w`} sizes="(max-width: 700px) 78vw, 640px" width={1200} height={800} loading="lazy" alt="" />
                        <span className={h.galleryTitle}>{item.title}</span>
                        <span className={h.galleryText}>{item.text}{image.exact ? '' : `. Shown at ${image.height} ft`}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          </section>
        )}

        {onPlan && (
          <section className={h.plan}>
            <img src={YARD_LINE} srcSet={`${YARD_LINE.replace('.webp', '-s.webp')} 900w, ${YARD_LINE} 1800w`} sizes="(max-width: 900px) 100vw, 62vw" width={1600} height={1000} loading="lazy" alt="A sample yard from above with a cedar fence around the back and both sides" />
            <div>
              <h2>Draw it where it goes.</h2>
              <p>Tap the corners on a yard from above. You get the length of every side, a place for each gate, and the same line in 3D.</p>
              <div className={h.actions}>
                <button type="button" className={s.button} onClick={onFind ?? onPlan}>{onFind ? 'Find my yard' : 'Plan it on a yard'}</button>
                {onFind && <button type="button" className={s.buttonLine} onClick={onPlan}>Use the sample yard</button>}
              </div>
            </div>
          </section>
        )}

        <section className={h.work}>
          <div className={h.wrap}>
            {business.process.length > 0 && (
              <div className={h.process}>
                <h2>How the job goes</h2>
                <ol>{business.process.map((item) => <li key={item.title}><h3>{item.title}</h3><p>{item.text}</p></li>)}</ol>
              </div>
            )}
            {business.services.length > 0 && (
              <div className={h.services}>
                <h2>What we do</h2>
                <dl>{[...business.services, ...(business.commercial ? [business.commercial] : [])].map((item) => <div key={item.title}><dt>{item.title}</dt><dd>{item.text}</dd></div>)}</dl>
                {business.serviceAreas?.length ? <p className={h.areas}><strong>Where we work.</strong> {business.serviceAreas.join(', ')}</p> : null}
              </div>
            )}
          </div>
        </section>

        {business.story && (
          <section className={h.story} data-photo={Boolean(business.story.photo) || undefined}>
            <div className={h.wrap}>
              {business.story.photo && <img src={business.story.photo.src} alt={business.story.photo.alt} loading="lazy" />}
              <div><h2>{business.story.title}</h2><p>{business.story.text}</p></div>
            </div>
          </section>
        )}
        {business.reviews?.length ? (
          <section className={h.section}>
            <div className={h.wrap}>
              <div className={h.head}><h2>What customers say</h2></div>
              <ul className={h.reviews}>{business.reviews.map((item) => <li key={item.quote}><blockquote>{item.quote}</blockquote><p>{item.name}, {item.url ? <a href={item.url} rel="noopener noreferrer" target="_blank">{item.source}</a> : item.source}</p></li>)}</ul>
            </div>
          </section>
        ) : null}

        {business.faq.length > 0 && (
          <section id="faq" className={h.faq}>
            <div className={h.wrap}>
              <h2>Good to know</h2>
              <div>{business.faq.map((item) => <details key={item.question}><summary>{item.question}<Plus size={22} aria-hidden /></summary><p>{item.answer}</p></details>)}</div>
            </div>
          </section>
        )}

        <section className={h.closing}>
          <div className={h.wrap}>
            <h2>No idea yet? That’s fine too.</h2>
            <div>
              <p>Tell us roughly what you need. We come by, look at the yard and write you an estimate.</p>
              <div className={h.actions}>
                <button type="button" className={s.button} onClick={onQuick}>Request a free estimate</button>
                <button type="button" className={s.link} onClick={start}>Design my fence <ArrowRight size={18} aria-hidden /></button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className={h.footer}>
        <div className={h.wrap}>
          <Brand business={business} reversed />
          <div className={h.footerFacts}>
            <p>{business.area}</p>
            {business.mode === 'live' && business.address && <p>{business.address}</p>}
            {phone && <p><a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a></p>}
            {business.mode === 'live' && business.email && <p><a href={`mailto:${business.email}`}>{business.email}</a></p>}
            {[business.license, business.insurance, business.financing].filter(Boolean).map((text) => <p key={text}>{text}</p>)}
          </div>
          <p className={h.small}>{business.mode === 'demo' ? `${business.name} is a fictional company. Its fences, yard and pictures come from a 3D model. Requests stay in your browser.` : 'Pictures in the designer come from a 3D model. Measurements and boundaries are confirmed on site.'}</p>
        </div>
      </footer>
    </>
  )
}

/** A dimension line like on a drawing. */
function Measure({ text }: { text: string }) {
  return <span className={h.measure} aria-hidden><i /><b>{text}</b><i /></span>
}
