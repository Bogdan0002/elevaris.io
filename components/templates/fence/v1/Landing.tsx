'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { ArrowLeft, ArrowRight, Maximize2, Phone, Plus } from 'lucide-react'
import type { Campaign, FenceBusiness } from '@/lib/fence/business'
import { FAMILIES, STYLES, familiesOf, stylesOf, type FamilyId, type StyleId } from '@/lib/fence/catalog'
import { designImage, designPhrase, offeredStyle, plainDesign, swatchImage, type Look } from '@/lib/fence/design'
import type { Track } from '@/lib/fence/events'
import { layoutOf, lookOf, type Project, type ProjectAction } from '@/lib/fence/project'
import { feet, readRoute } from '@/lib/fence/route'
import { YARD_LINE } from '@/lib/fence/yard'
import { Brand } from './brand'
import { FencePanel, Parts, type Part } from './FencePanel'
import type { SceneStatus } from './Scene'
import { StageView, type Aim } from './StageView'
import type { Stage } from './scene/stage'
import s from './fence.module.css'
import l from './landing.module.css'

const NEAR: Record<FamilyId, StyleId> = { vinyl: 'vinyl-privacy', wood: 'horizontal-wood', aluminum: 'flat-top-aluminum', 'chain-link': 'chain-link', composite: 'composite-horizontal' }
/** What a homeowner wants to know before sending anything, when the company has not written its own. */
const NEXT = [
  { title: 'You send your design', text: 'The style, the gates and any notes. A drawing of the line is welcome, not required.' },
  { title: 'We go through it', text: 'We see the same fence you see, so the first talk starts with your yard and not with a catalog.' },
  { title: 'The yard gets measured', text: 'Lengths, slopes and gate positions are checked on site. An estimate is based on that, not on this page.' },
]
const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

/** A design that was under way before someone came in through another link. Nothing of it is lost, they decide. */
export function EarlierDesign({ look, here, onResume, onDrop }: { look: Look; here: Look; onResume: () => void; onDrop: () => void }) {
  return (
    <div className={l.earlier} role="region" aria-label="Your earlier design">
      <p><strong>You already have a design here.</strong> {designPhrase(look)}</p>
      <div>
        <button type="button" className={s.button} data-small onClick={onResume}>Continue with it</button>
        <button type="button" className={s.buttonLine} data-small onClick={onDrop}><span className={l.long}>Start with {STYLES[here.design.style].phrase(offeredWord(here))}</span><span className={l.short}>Start new</span></button>
      </div>
    </div>
  )
}
const offeredWord = ({ design }: Look) => STYLES[design.style].finishes.find((item) => item.id === design.finish)?.word ?? ''

/**
 * One page with the designer in front, for a company that keeps its own website and links here. Same fence, same
 * catalog and same request as everywhere else: this file only arranges them.
 */
export function Landing({ business, campaign, mainSite, project, act, stage, earlier, search, examples, onRequest, onStudio, onPlan, onFind, onAds, track }: {
  business: FenceBusiness
  campaign: Campaign | null
  mainSite?: string
  project: Project
  act: (action: ProjectAction) => void
  stage: MutableRefObject<Stage | null>
  earlier: { look: Look; resume: () => void; drop: () => void } | null
  search: boolean
  examples: boolean
  onRequest: (quick?: boolean) => void
  onStudio: (part: Part) => void
  onPlan?: () => void
  onFind?: () => void
  /** Asks about ad measurement. Missing when nothing is measured or the answer is known. */
  onAds?: (yes: boolean) => void
  track: Track
}) {
  const { design, sketch } = project
  const [part, setPart] = useState<Part>(campaign ? 'finish' : 'style')
  const [gate, setGate] = useState<string | null>(null)
  const [aim, setAim] = useState<Aim | null>(null)
  const [status, setStatus] = useState<SceneStatus>('loading')
  const [said, setSaid] = useState('')
  const live3d = useCalm()
  // Someone who carries on with a cedar design on the aluminum page should not read about aluminum.
  const [other, setOther] = useState(false)
  const words = (other ? null : campaign) ?? business.landing ?? { title: business.hero.title, text: business.hero.text }
  const phone = business.mode === 'live' ? business.phone : undefined
  const email = business.mode === 'live' ? business.email : undefined
  const route = readRoute(sketch)
  const line = layoutOf(project)
  const newest = sketch.gates[sketch.gates.length - 1]?.id ?? null
  const focus = sketch.gates.some((item) => item.id === gate) ? gate : newest

  function change(action: ProjectAction) {
    act(action)
    track('first_change')
    if (action.type === 'gate-add') { track('gate_added', { gate: action.kind }); setAim({ at: 'gate', key: Date.now() }); setGate(null) }
    if (action.type === 'design' && action.action.type === 'light' && action.action.light === 'solar') setAim({ at: 'evening', key: Date.now() })
  }
  const call = () => track('phone_clicked')
  const leaving = () => track('main_site_clicked')
  const ask = () => onRequest()
  const touched = project.chosen || line !== 'absent'
  const send = touched ? 'Send my design' : campaign?.action ?? 'Request a free estimate'

  // Real finished jobs first. Without any, examples from the designer, and they say what they are.
  const jobs = (business.projects ?? []).slice(0, 3)
  const wanted = STYLES[design.style].family
  const familyFirst = STYLES[(campaign?.look.design ?? business.example).style].family
  const ideas = jobs.length ? [] : (campaign?.gallery ?? [...business.gallery].sort((a, b) => Number(STYLES[b.look.design.style].family === familyFirst) - Number(STYLES[a.look.design.style].family === familyFirst))).slice(0, 3)
  const families = familiesOf(business.styles)
  const steps = business.process.length ? business.process.slice(0, 3) : NEXT
  const faq = business.faq.slice(0, 3)

  return (
    <>
      <header className={l.header}>
        {mainSite ? <a href={mainSite} className={l.logo} onClick={leaving} aria-label={`${business.name}, main website`}><Brand business={business} /></a> : <span className={l.logo}><Brand business={business} /></span>}
        {mainSite && <a href={mainSite} className={l.back} onClick={leaving}><ArrowLeft size={17} aria-hidden /> <span>Back to {business.wordmark.main}</span></a>}
        <span className={l.headerEnd}>
          {phone && <a href={tel(phone)} className={l.phone} onClick={call} aria-label={`Call ${phone}`}><Phone size={18} aria-hidden /> <span>{phone}</span></a>}
          <button type="button" className={s.button} data-small aria-label="Request an estimate" onClick={() => onRequest(!touched)}><span className={l.long}>Request an estimate</span><span className={l.short}>Estimate</span></button>
        </span>
      </header>

      <main>
        {earlier && <EarlierDesign look={earlier.look} here={lookOf(project)} onResume={() => { setOther(Boolean(campaign) && STYLES[earlier.look.design.style].family !== STYLES[campaign!.look.design.style].family); earlier.resume() }} onDrop={earlier.drop} />}
        {onAds && (
          <div className={l.earlier} role="region" aria-label="Ad measurement">
            <p>May we tell the ad service that a request came from its ad? Your name, contact details and design are not shared.</p>
            <div><button type="button" className={s.buttonLine} data-small onClick={() => onAds(true)}>Yes, that’s fine</button><button type="button" className={s.buttonLine} data-small onClick={() => onAds(false)}>No, thanks</button></div>
          </div>
        )}
        <section className={l.tool} aria-label="Fence designer">
          <div className={l.intro}>
            <h1>{words.title}</h1>
            <p>{words.text}</p>
          </div>
          <div className={l.scene}>
            <StageView inline wait={!live3d.on} onStart={live3d.start} design={design} gates={sketch.gates} focus={focus} aim={aim} holder={stage} status={status} onStatus={setStatus} track={track} />
            <button type="button" className={l.expand} onClick={() => onStudio(part)} aria-label="Open the full designer"><Maximize2 size={18} aria-hidden /> <span>Full designer</span></button>
          </div>
          <div className={l.panel}>
            <Parts part={part} project={project} onPart={(next) => { setPart(next); if (next === 'gates' && sketch.gates.length) setAim({ at: 'gate', key: Date.now() }) }} />
            <FencePanel {...{ business, project, part, track }} tiles house={null} gate={focus} onGate={(id) => { setGate(id); setAim({ at: 'gate', key: Date.now() }) }} onAct={change} onQuick={() => onRequest(true)} onSaid={setSaid} />
          </div>
          <div className={l.end}>
            <p className={l.sum}><span>{project.chosen ? 'Your fence' : 'Shown'}</span> <strong>{designPhrase(lookOf(project))}</strong>{line === 'confirmed' && route.ok ? `, line of ${feet(route.totalFt)}` : ''}</p>
            <div>
              <button type="button" className={s.button} onClick={ask}>{send}</button>
              {onPlan && <button type="button" className={s.buttonLine} onClick={onPlan}>{route.runs.length ? 'My yard plan' : examples ? <><span className={l.long}>Try a sample yard</span><span className={l.short}>Sample yard</span></> : 'Plan the line'}</button>}
            </div>
          </div>
        </section>

        <section className={l.yard} data-plain={!onPlan || undefined}>
          {onPlan && <img src={YARD_LINE} srcSet={`${YARD_LINE.replace('.webp', '-s.webp')} 900w, ${YARD_LINE} 1800w`} sizes="(max-width: 900px) 100vw, 58vw" width={1600} height={1000} loading="lazy" alt="A sample yard from above with a cedar fence around the back and both sides" />}
          <div>
            <h2>{onFind && !examples ? 'Draw it on your own lot.' : examples ? 'Try it on a sample yard.' : 'Length? A guess is fine.'}</h2>
            {onFind && !examples
              ? <p>Search your address, tap the corners and see how much fence that is. Lot outlines are approximate. We measure before anything is ordered.</p>
              : examples
                ? <p>Draw a line on a made-up yard and see how the length and the gates add up. It is an example, not your property.</p>
                : <p>Tell us roughly, or leave it to us. We measure on site before anything is ordered.</p>}
            {onFind || examples ? (
              <div className={l.actions}>
                {onFind && !examples && <button type="button" className={s.button} onClick={onFind}>Find my property</button>}
                {examples && onPlan && <button type="button" className={s.button} onClick={onPlan}>Try a sample yard</button>}
                {examples && onFind && search && <button type="button" className={s.buttonLine} onClick={onFind}>Try 100 Sample Fern Way</button>}
                <button type="button" className={s.link} onClick={() => { act({ type: 'yard', yard: { ...project.yard, needsMeasuring: true, length: '' } }); onRequest(!touched) }}>I need help measuring</button>
              </div>
            ) : <Length project={project} act={act} onNext={() => onRequest(!touched)} />}
          </div>
        </section>

        <section className={l.next}>
          <div className={l.wrap}>
            <h2>What happens after you send it</h2>
            <ol>{steps.map((item) => <li key={item.title}><h3>{item.title}</h3><p>{item.text}</p></li>)}</ol>
            {business.nextStep && <p className={l.promise}>{business.nextStep}</p>}
          </div>
        </section>

        {jobs.length > 0 && (
          <section className={l.section}>
            <div className={l.wrap}>
              <h2>Fences we have built</h2>
              <ul className={l.pictures} data-count={jobs.length}>{jobs.map((item) => <li key={item.photo.src}><img src={item.photo.src} alt={item.photo.alt} loading="lazy" /><h3>{item.title}</h3><p>{item.place}</p></li>)}</ul>
            </div>
          </section>
        )}
        {ideas.length > 0 && (
          <section className={l.section}>
            <div className={l.wrap}>
              <h2>Or start from one of these</h2>
              <p className={l.aside}>Made with this designer. They are examples, not finished jobs.</p>
              <ul className={l.pictures} data-count={ideas.length}>
                {ideas.map((item) => (
                  <li key={item.title}>
                    <button type="button" onClick={() => { change({ type: 'look', look: item.look }); window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }) }}>
                      <img src={designImage(item.look).src} srcSet={`${designImage(item.look, 'small').src} 420w, ${designImage(item.look).src} 1200w`} sizes="(max-width: 700px) 78vw, 400px" width={1200} height={800} loading="lazy" alt="" />
                      <strong>{item.title}</strong><span>{item.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {families.length > 1 && (
          <section className={l.section} data-tint>
            <div className={l.wrap}>
              <h2>Which material fits?</h2>
              <table className={l.compare}>
                <thead><tr><th scope="col">Material</th><th scope="col">Privacy</th><th scope="col">Upkeep</th><td /></tr></thead>
                <tbody>
                  {families.map((id) => {
                    const styles = stylesOf(id, business.styles), lead = styles.includes(NEAR[id]) ? NEAR[id] : styles[0]
                    const offered = offeredStyle(business, lead)
                    return (
                      <tr key={id} aria-current={id === wanted || undefined}>
                        <th scope="row"><img src={swatchImage({ style: lead, finish: offered.finishes[0].id })} width={160} height={160} loading="lazy" alt="" /><span>{FAMILIES[id].label}</span></th>
                        <td><b>Privacy</b>{FAMILIES[id].privacy}</td>
                        <td><b>Upkeep</b>{FAMILIES[id].care}</td>
                        <td>{id === wanted ? <span className={l.shown}>In the picture</span> : <button type="button" className={s.link} onClick={() => { change({ type: 'look', look: { design: { ...plainDesign(lead), finish: offered.finishes[0].id, height: offered.defaultHeight }, gates: [] } }); setPart('style'); window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }) }}>See it <ArrowRight size={16} aria-hidden /></button>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className={l.closing}>
          <div className={l.wrap}>
            {faq.length > 0 && <div className={l.faq}><h2>Good to know</h2>{faq.map((item) => <details key={item.question}><summary>{item.question}<Plus size={20} aria-hidden /></summary><p>{item.answer}</p></details>)}</div>}
            <div className={l.talk}>
              <h2>Rather just talk to us?</h2>
              <p>{phone || email ? 'No design needed. Tell us what you have in mind.' : 'Send a short request without a design. You can sort out the details when they visit.'}</p>
              <div className={l.actions}>
                {phone && <a className={s.button} href={tel(phone)} onClick={call}><Phone size={18} aria-hidden /> {phone}</a>}
                <button type="button" className={phone ? s.buttonLine : s.button} onClick={() => onRequest(true)}>Request a visit</button>
                {email && <a className={s.link} href={`mailto:${email}`}>{email}</a>}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className={l.footer}>
        <div className={l.wrap}>
          <div><p><strong>{business.name}</strong>, {business.area}</p>{[business.license, business.insurance].filter(Boolean).map((text) => <p key={text}>{text}</p>)}</div>
          {mainSite && <a href={mainSite} onClick={leaving}>Back to the main website</a>}
          <p className={l.small}>{business.mode === 'demo' ? `${business.name} is a fictional company. The fences and yards come from a 3D model. Nothing you do here is sent.` : 'Pictures come from a 3D model. Colors can differ a little from the real material. Measurements are confirmed on site.'}</p>
        </div>
      </footer>
      <p className={s.hiddenText} role="status" aria-live="polite">{said}</p>
    </>
  )
}

/**
 * The 3D code waits until the page has been painted and has gone quiet, so the first tap is never held up by it. On a
 * slow or metered connection it waits to be asked.
 */
function useCalm() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const connection = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection
    if (connection?.saveData || /2g/.test(connection?.effectiveType ?? '')) return
    let timer = 0
    const later = () => { timer = window.setTimeout(() => { if ('requestIdleCallback' in window) requestIdleCallback(() => setOn(true), { timeout: 2500 }); else setOn(true) }, 900) }
    if (document.readyState === 'complete') later()
    else window.addEventListener('load', later, { once: true })
    return () => { clearTimeout(timer); window.removeEventListener('load', later) }
  }, [])
  return { on, start: () => setOn(true) }
}

/** For companies without an address search: a rough number, or a request for help. */
function Length({ project, act, onNext }: { project: Project; act: (action: ProjectAction) => void; onNext: () => void }) {
  const form = project.yard
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className={l.length}>
      <label className={s.label} htmlFor="landing-length">Approximate length in feet <small>Optional</small></label>
      <div>
        <input ref={input} id="landing-length" className={s.input} inputMode="decimal" autoComplete="off" placeholder="120" value={form.length} onChange={(event) => act({ type: 'yard', yard: { ...form, needsMeasuring: false, length: event.target.value } })} />
        <button type="button" className={s.button} onClick={onNext}>Continue</button>
      </div>
      <button type="button" className={s.link} onClick={() => { act({ type: 'yard', yard: { ...form, needsMeasuring: true, length: '' } }); onNext() }}>I need help measuring</button>
    </div>
  )
}
