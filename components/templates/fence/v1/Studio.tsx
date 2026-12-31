'use client'

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react'
import { ArrowLeft, Globe2, Loader2, MapPin } from 'lucide-react'
import type { FenceBusiness } from '@/lib/fence/business'
import { designPhrase, lookLabel } from '@/lib/fence/design'
import type { Track } from '@/lib/fence/events'
import { gateLabel } from '@/lib/fence/gates'
import { layoutOf, lookOf, type Project, type ProjectAction } from '@/lib/fence/project'
import { feet, readRoute } from '@/lib/fence/route'
import { lotProblem, lotStretches, streetGuess, suggestRoute, type SuggestChoice } from '@/lib/fence/suggest'
import type { PlanView } from '@/lib/fence/view'
import { AddressField } from './AddressField'
import { Brand } from './brand'
import { GoogleAround } from './GoogleAround'
import { GoogleGround } from './GoogleGround'
import { FencePanel, Parts, type Part } from './FencePanel'
import { boxOfHouse, houseFromBox } from '@/lib/fence/property'
import { PlanMap, type Selection } from './PlanMap'
import { canShow3d, type SceneStatus } from './Scene'
import { Sheet, type Snap } from './Sheet'
import { StageView, type Aim } from './StageView'
import { YardView } from './YardView'
import { Sources, UndoRedo, YardBody, yardHead, type Step, type YardState } from './YardPanel'
import type { Stage } from './scene/stage'
import type { YardStage } from './scene/yardStage'
import type { PropertyControl } from './useProperty'
import s from './fence.module.css'
import t from './studio.module.css'

export type Tab = 'fence' | 'yard' | '3d'

/** One workspace for the whole project. The three tabs show the same draft: how it looks, where it goes, and both together. */
export function Studio({ business, project, act, control, tab, onTab, onClose, onRequest, note, earlier, find, start, addressSearch, examples, mapKey, mapDraw, map3d, stage, yardStage, track, embed }: {
  business: FenceBusiness
  project: Project
  act: (action: ProjectAction) => void
  control: PropertyControl
  tab: Tab
  onTab: (tab: Tab) => void
  /** Missing in an embedded designer, where there is nothing behind it. */
  onClose?: () => void
  onRequest: (quick?: boolean) => void
  note?: string
  /** Brings back a design that was under way before a link opened this one. */
  earlier?: (() => void) | null
  /** Someone asked for their own yard on the homepage. */
  find?: boolean
  start?: Part
  addressSearch: boolean
  examples: boolean
  /** Google's satellite map, for a real address. */
  mapKey?: string | null
  /** Google has agreed in writing that a line may be drawn on top of it. Until then it is only for looking. */
  mapDraw?: boolean
  /** Google's 3D picture of the neighborhood may be offered. */
  map3d?: boolean
  stage: MutableRefObject<Stage | null>
  yardStage: MutableRefObject<YardStage | null>
  track: Track
  embed?: boolean
}) {
  const { place, property } = control
  const { sketch, design } = project
  const route = readRoute(sketch)
  const root = useRef<HTMLDivElement>(null)
  const [part, setPart] = useState<Part>(start ?? 'style')
  const [snap, setSnap] = useState<Snap>('half')
  const [gate, setGate] = useState<string | null>(null)
  const [aim, setAim] = useState<Aim | null>(null)
  const [status, setStatus] = useState<SceneStatus>('loading')
  const [yardStatus, setYardStatus] = useState<SceneStatus>('loading')
  const [said, setSaid] = useState('')
  const [asking, setAsking] = useState(true)
  // Once someone starts designing, the question makes room for the fence and stays as a small button.
  const busy = project.past.length > 0
  const [searching, setSearching] = useState(Boolean(find))
  const [able, setAble] = useState(true)
  useEffect(() => setAble(canShow3d()), [])
  const no3d = !able || yardStatus === 'simple'

  // ---- The plan ----
  const [step, setOwnStep] = useState<Step>(sketch.points.length > 1 ? 'edit' : 'start')
  const [selected, select] = useState<Selection>(null)
  const [placing, setPlacing] = useState<string | null>(null)
  const [straight, setStraight] = useState(true)
  const [picked, setPicked] = useState<number[]>([])
  const [returns, setReturns] = useState(false)
  const [choice, setChoice] = useState<SuggestChoice>('backyard')
  const [asked, setAsked] = useState<{ startFt?: number; sides?: number[] }>({})
  const [streets, setStreets] = useState<number[] | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  const [notes, setNotes] = useState<string[]>([])
  const [view, setView] = useState<PlanView | null>(null)
  const [fitKey, setFitKey] = useState(0)

  const setStep = useCallback((next: Step) => {
    setOwnStep(next)
    setTrouble(null)
    select(null)
    setPlacing(null)
    if (next === 'draw') { setSnap('low'); track('drawing_started') }
    else setSnap('half')
  }, [track])

  // ---- Satellite ----
  const [sky, setSky] = useState(true)
  const [noSky, setNoSky] = useState(false)
  const spot = place.is === 'check' || place.is === 'mine' ? place.at : null
  const canSky = Boolean(mapKey && spot && !noSky) && step !== 'pin' && step !== 'house' && step !== 'looking' && step !== 'street' && step !== 'sides'
  const showSky = canSky && sky
  useEffect(() => setNoSky(false), [spot])
  // Changing the line happens on the plan, so that is what opens.
  useEffect(() => { if (!mapDraw && step !== 'check') setSky(false); if (step === 'check') setSky(true) }, [step, mapDraw])

  // ---- The real neighborhood ----
  const [around, setAround] = useState(false)
  const [noAround, setNoAround] = useState(false)
  // Google wants heights above the sea. We know them from the ground data, and around Tampa a guess is close enough.
  const seaM = property.terrain?.lowestM ?? (place.is === 'mine' && !place.google ? 10 : null)
  const canAround = Boolean(map3d && mapKey && place.is === 'mine' && route.ok && seaM !== null && !noAround)
  useEffect(() => setNoAround(false), [spot])
  useEffect(() => { if (tab !== '3d') setAround(false) }, [tab])

  // Everything goes through here, so what changed can be said out loud and looked at.
  const change = useCallback((action: ProjectAction) => {
    act(action)
    track('first_change')
    if (action.type === 'gate-add') { track('gate_added', { gate: action.kind }); setAim({ at: 'gate', key: Date.now() }); setGate(null); select(null) }
    if (action.type === 'design' && action.action.type === 'light' && action.action.light === 'solar') setAim({ at: 'evening', key: Date.now() })
    if (project.proposal && (action.type === 'move' || action.type === 'move-run' || action.type === 'remove-run' || action.type === 'split')) track('suggestion_edited')
    if (action.type === 'gate-place') { setPlacing(null); select({ kind: 'gate', id: action.id }) }
    if (action.type === 'add') select(null)
  }, [act, project.proposal, track])

  // The newest gate is the one being edited.
  const newest = sketch.gates[sketch.gates.length - 1]?.id ?? null
  const focus = sketch.gates.some((item) => item.id === gate) ? gate : newest

  const phrase = designPhrase(lookOf(project))
  const total = route.runs.length ? `${feet(route.totalFt)} of fence line` : ''
  useEffect(() => { const timer = window.setTimeout(() => setSaid([phrase, total, route.issues[0]?.text].filter(Boolean).join('. ')), 500); return () => clearTimeout(timer) }, [phrase, total, route.issues[0]?.text]) // eslint-disable-line react-hooks/exhaustive-deps

  // An address was picked, confirmed or given up.
  const was = useRef(place.is)
  useEffect(() => {
    if (was.current === place.is) return
    const before = was.current
    was.current = place.is
    setView(null)
    setFitKey((key) => key + 1)
    if (place.is === 'looking') { setStep('looking'); onTab('yard') }
    else if (place.is === 'check') setStep('check')
    else if (place.is === 'mine') {
      // Only now the old line goes. Until the house was confirmed, nothing was lost.
      act({ type: 'new-place', source: 'live-map', invented: examples })
      setStreets(null)
      const lot = property.lot
      // On an empty grid the house is the only thing to go by.
      if (!lot || lotProblem(lot)) setStep(property.house ? 'draw' : 'house')
      else { const guess = streetGuess(lot, property.house); setPicked(guess === null ? [] : [guess]); setStep('street') }
    } else if (before === 'mine') { act({ type: 'new-place', source: 'sample' }); setStep('start') }
    else setStep(sketch.points.length > 1 ? 'edit' : 'start')
    // Follows the place alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place.is])
  // Undo may take away the last corner while someone is editing.
  useEffect(() => { if (step === 'edit' && sketch.points.length < 2) setStep(sketch.points.length ? 'draw' : 'start'); if ((step === 'start' || step === 'suggested') && sketch.points.length > 1 && !project.proposal) setStep('edit') }, [sketch.points.length, step, project.proposal, setStep])

  function suggest(next: SuggestChoice, more: { returns?: boolean; startFt?: number; sides?: number[] } = {}) {
    if (!property.lot) return setStep('draw')
    // Asking for the returns keeps the kind of line that is on the screen.
    const kind = more.returns === undefined ? next : choice
    const wish = { ...(more.returns === undefined ? {} : asked), ...more }
    const answer = suggestRoute({ lot: property.lot, house: property.house, others: property.others, street: property.street, choice: kind, sides: wish.sides, startFt: wish.startFt, returns: more.returns ?? returns, ...(streets ? { otherStreets: streets.slice(1) } : {}) })
    if (!answer.ok) {
      if (answer.reason === 'needs-street') { setPicked([]); setStep('street') }
      else setStep(answer.reason === 'needs-depth' ? 'depth' : 'start')
      return setTrouble(answer.text)
    }
    setChoice(kind)
    setAsked({ startFt: wish.startFt, sides: wish.sides })
    if (more.returns !== undefined) setReturns(more.returns)
    act({ type: 'propose', points: answer.points, closed: answer.closed, skipped: answer.skipped })
    setStep('suggested')
    setNotes(answer.notes)
    setFitKey((key) => key + 1)
  }
  const yard: YardState = {
    step, setStep, selected, select, placing, setPlacing, straight, setStraight, picked, setPicked, returns, trouble, notes, suggest,
    confirmStreet() { control.setStreet(picked[0]); setStreets(picked); setStep('start') },
  }

  // Also after a number was confirmed, when nothing has the focus. An open form keeps Escape for itself.
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('[role=dialog]')) { select(null); setPlacing(null) } }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [])

  // A phone's keyboard covers the page instead of shrinking it.
  useEffect(() => {
    const port = window.visualViewport
    if (!port || embed) return
    const fit = () => {
      const covered = window.innerHeight - port.height
      const element = root.current!
      if (covered > 120 && port.scale < 1.05) { element.style.height = `${port.height}px`; element.style.top = `${port.offsetTop}px` }
      else { element.style.height = ''; element.style.top = '' }
    }
    port.addEventListener('resize', fit)
    port.addEventListener('scroll', fit)
    return () => { port.removeEventListener('resize', fit); port.removeEventListener('scroll', fit) }
  }, [embed])

  const request = (small = false) => <button type="button" className={s.button} data-small={small || undefined} onClick={() => onRequest()}>{project.chosen || route.runs.length ? 'Send my design' : 'Request a free estimate'}</button>
  const layout = no3d ? 'Review layout' : 'See it in 3D'
  const house = property.house?.ring ?? null

  function yardFoot() {
    if (step === 'looking') return <button type="button" className={s.buttonLine} onClick={control.sample}>Stop</button>
    if (step === 'check' && place.is === 'check') return <><button type="button" className={s.button} onClick={control.confirm}>{place.answer.status === 'found' ? 'Yes, this is it' : 'Draw it myself'}</button></>
    if (step === 'house') return <button type="button" className={s.button} onClick={() => setStep(sketch.points.length > 1 ? 'edit' : property.lot ? 'start' : 'draw')}>{property.house ? 'Continue' : 'Skip the house'}</button>
    if (step === 'street') return <button type="button" className={s.button} disabled={!picked.length} onClick={yard.confirmStreet}>{picked.length > 1 ? 'These sides face a street' : 'This side faces the street'}</button>
    if (step === 'sides') return <><button type="button" className={s.buttonLine} onClick={() => setStep('start')}>Back</button><button type="button" className={s.button} disabled={!picked.length} onClick={() => suggest('sides', { sides: picked })}>Show the line</button></>
    if (step === 'suggested') return <><UndoRedo project={project} onAct={change} /><button type="button" className={s.button} onClick={() => { track('suggestion_accepted', { choice }); setStep('edit') }}>Adjust and use this route</button></>
    if (step === 'draw') return <><UndoRedo project={project} onAct={change} /><button type="button" className={s.button} disabled={!route.runs.length} onClick={() => { change({ type: 'finish' }); setStep('edit'); setFitKey(fitKey + 1) }}>Continue</button></>
    if (step === 'edit' && layoutOf(project) !== 'confirmed') return <><UndoRedo project={project} onAct={change} /><button type="button" className={s.button} disabled={!route.ok} onClick={() => { change({ type: 'accept' }); select(null); track('drawing_completed') }}>Use this plan</button></>
    if (step === 'edit') return <><button type="button" className={s.buttonLine} onClick={() => onTab('3d')}>{layout}</button>{request()}</>
    return request()
  }

  const tabs: [Tab, string][] = [['fence', 'Fence'], ...(business.features.planner ? [['yard', 'Yard'] as [Tab, string]] : []), ...(business.features.planner && route.ok ? [['3d', no3d ? 'Layout' : '3D'] as [Tab, string]] : [])]
  const mine = place.is === 'mine'
  const head = tab === 'fence' ? <Parts part={part} project={project} onPart={(next) => { setPart(next); if (snap === 'low') setSnap('half'); if (next === 'gates' && sketch.gates.length) setAim({ at: 'gate', key: Date.now() }) }} />
    : tab === 'yard' ? yardHead({ yard, project, control })
    : <><h2>{lookLabel(design)}</h2><p>{[feet(route.totalFt), ...sketch.gates.map((item) => gateLabel(item))].join(', ')}</p></>
  const foot = tab === 'fence'
    ? <>{business.features.planner && <button type="button" className={s.buttonLine} onClick={() => { track('map_skipped'); onTab('yard') }}>{route.runs.length ? 'My line' : 'Plan the line'}</button>}{request()}</>
    : tab === 'yard' ? yardFoot() : <><button type="button" className={s.buttonLine} onClick={() => onTab('yard')}>Edit the line</button>{request()}</>

  return (
    <div ref={root} className={t.studio} data-embed={embed || undefined} data-tab={tab}>
      {business.notice && <p className={`${s.notice} ${t.notice}`}>{business.notice}</p>}
      <header className={t.top}>
        {onClose && <button type="button" className={t.icon} aria-label="Back" onClick={onClose}><ArrowLeft size={22} aria-hidden /></button>}
        <span className={t.topBrand}><Brand business={business} small /></span>
        {tabs.length > 1 && (
          <div className={t.tabs} role="tablist" aria-label="Show">
            {tabs.map(([id, name]) => <button type="button" role="tab" key={id} aria-selected={tab === id} onClick={() => { if (tab !== id) onTab(id) }}>{name}</button>)}
          </div>
        )}
        <UndoRedo project={project} onAct={change} />
        <span className={t.topAction}>{request(true)}</span>
        {tab !== 'fence' && <button type="button" className={t.topSend} onClick={() => onRequest()}>Send</button>}
      </header>

      <div className={t.work}>
        <div className={t.scene}>
          {tab === 'fence' && <StageView design={design} gates={sketch.gates} focus={focus} aim={aim} holder={stage} status={status} onStatus={setStatus} track={track} />}
          {tab === '3d' && canAround && around && <GoogleAround mapKey={mapKey!} origin={spot!} seaM={seaM!} route={route} design={design} onClose={() => setAround(false)} onFail={() => { setAround(false); setNoAround(true); setSaid('The real surroundings aren’t available here. You see your own 3D view instead.') }} track={track} />}
          {tab === '3d' && canAround && !around && <button type="button" className={`${t.chip} ${t.whereChip}`} onClick={() => setAround(true)}><Globe2 size={16} aria-hidden /> See the real surroundings</button>}
          {tab === '3d' && route.ok && !(canAround && around) && <YardView design={design} sketch={sketch} property={property} from={view} holder={yardStage} status={yardStatus} onStatus={setYardStatus} track={track} />}
          {tab === 'yard' && (
            <PlanMap
              sketch={step === 'check' || step === 'looking' || step === 'pin' ? { ...sketch, points: [] } : sketch} property={property} view={view} onView={setView} fitKey={fitKey}
              background={showSky ? (at) => <GoogleGround mapKey={mapKey!} origin={spot!} view={at} track={track} onLimit={(scale) => setView({ ...at, scale })} onFail={() => { setNoSky(true); setSaid('The satellite picture isn’t available. You see the plan instead.') }} /> : undefined}
              mode={showSky && (step === 'check' || !mapDraw) ? 'look' : step === 'pin' || step === 'house' ? 'pin' : step === 'street' || step === 'sides' ? 'sides' : step === 'draw' ? 'draw' : 'move'} placing={placing} selected={selected} straight={straight}
              onSelect={(next) => { select(next); if (next && snap === 'low' && step === 'edit') setSnap('half') }} onAct={change} onSay={setSaid}
              onSpot={(at) => { if (step === 'house') control.setHouse(houseFromBox({ ...boxOfHouse(property), at })); else { control.movePin(at); setStep('looking') } }}
              sides={step === 'street' || step === 'sides' ? { all: lotStretches(property.lot!), picked, onPick: (index) => setPicked(picked.includes(index) ? picked.filter((item) => item !== index) : [...picked, index]) } : undefined}
            />
          )}
          {tab === 'yard' && canSky && !searching && (
            <div className={t.skyChip} role="group" aria-label="Background">
              {([[true, 'Satellite'], [false, 'Plan']] as const).map(([on, name]) => <button type="button" key={name} aria-pressed={sky === on} onClick={() => setSky(on)}>{name}</button>)}
            </div>
          )}
          {tab === 'yard' && step === 'looking' && <p className={t.loading}><Loader2 size={18} className={s.spin} aria-hidden /> Looking up the lot</p>}

          {tab !== '3d' && addressSearch && (place.is === 'sample' && ((asking && !busy) || searching) && (tab === 'fence' || searching || step === 'start') || searching) ? (
            <div className={t.where}>
              <div className={t.whereTitle}>
                <strong>{examples ? 'See how it works with an address' : 'Want to see it on your property?'}</strong>
                <button type="button" onClick={() => { setAsking(false); setSearching(false); track('map_skipped') }}>Keep designing in the sample yard</button>
              </div>
              <AddressField slug={business.slug} examples={examples} autoFocus={searching} track={track} mapKey={mapKey} onPlain={(at) => { setSearching(false); setAsking(false); setSnap('half'); control.pickPlain(at); onTab('yard') }} onPick={(match) => { setSearching(false); setAsking(false); setSnap('half'); control.pick(match) }} />
            </div>
          ) : tab !== '3d' && (addressSearch || mine) && !(tab === 'yard' && place.is !== 'sample' && !mine) ? (
            <button type="button" className={`${t.chip} ${t.whereChip}`} onClick={() => setSearching(true)}><MapPin size={16} aria-hidden /> {!mine ? 'Sample yard' : examples ? 'Invented property' : 'Your yard'} <u>Change</u></button>
          ) : null}
          {(note || earlier) && tab === 'fence' && <p className={t.linkNote} role="status">{note}{earlier && <> Your own design from before is still here. <button type="button" onClick={earlier}>Go back to it</button></>}</p>}
        </div>

        <Sheet key={tab} snap={snap} onSnap={setSnap} label={tab === 'fence' ? 'Your fence' : tab === 'yard' ? 'Your yard' : 'Your layout'} head={head} foot={foot}>
          {tab === 'fence' && <FencePanel {...{ business, project, part, house, track }} gate={focus} onGate={(id) => { setGate(id); setAim({ at: 'gate', key: Date.now() }) }} onAct={change} onQuick={() => onRequest(true)} onSaid={setSaid} />}
          {tab === 'yard' && <YardBody {...{ business, project, control, yard, house }} onAct={change} onSearch={addressSearch ? () => setSearching(true) : undefined} />}
          {tab === '3d' && <Sources property={property} open />}
        </Sheet>
      </div>
      <p className={s.hiddenText} role="status" aria-live="polite">{said}</p>
    </div>
  )
}
