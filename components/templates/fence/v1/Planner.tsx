'use client'

import { useEffect, useMemo, useRef, useState, type Dispatch, type MutableRefObject } from 'react'
import { ArrowLeft, ArrowRight, Box, ChevronDown, ChevronUp, PencilLine, Redo2, Undo2 } from 'lucide-react'
import { STYLES, WALK_GATE_FT } from '@/lib/fence/catalog'
import { finishOf } from '@/lib/fence/design'
import type { GeoPoint } from '@/lib/fence/geo'
import { planReducer, type PlanAction, type Project, type ProjectAction } from '@/lib/fence/project'
import { MIN_GATE_RUN_FT, crossesBlock, feet, gateRange, readRoute, type Run } from '@/lib/fence/route'
import type { PlanView } from '@/lib/fence/view'
import { SAMPLE_GATE_FT, YARD } from '@/lib/fence/yard'
import { PlanMap, type Selection } from './PlanMap'
import type { StageStatus } from './StageView'
import { FindHome } from './FindHome'
import { LiveMap } from './LiveMap'
import { YardView } from './YardView'
import type { YardStage } from './scene/yardStage'
import s from './fence.module.css'
import p from './planner.module.css'

type Ask = null | 'load' | 'clear' | 'replace-length' | 'move-home'

/** A real home someone looked up. Only ever in memory. The search result aims the camera and says nothing about the lot. */
export interface Property {
  origin: GeoPoint
  title: string
  confirmed: boolean
  /** The map didn't load or stopped. The line stays, on plain ground. */
  noPicture?: boolean
}

/** Draw the fence line, look at it in 3D, put it in the request. Nothing here is needed to ask for an estimate. */
export function Planner({ project, dispatch, stage, mapToken, property, onProperty, onBack, onEstimate, onReset }: {
  project: Project
  dispatch: Dispatch<ProjectAction>
  stage: MutableRefObject<YardStage | null>
  mapToken?: string
  property: Property | null
  onProperty: (property: Property | null) => void
  onBack: () => void
  onEstimate: () => void
  onReset: () => void
}) {
  const { plan, design: { design } } = project
  const { sketch } = plan
  const route = useMemo(() => readRoute(sketch), [sketch])
  const [tab, setTab] = useState<'draw' | '3d'>('draw')
  const [view, setView] = useState<PlanView | null>(null)
  const [selected, setSelected] = useState<Selection>(null)
  const [placing, setPlacing] = useState(false)
  const [straight, setStraight] = useState(false)
  const [started, setStarted] = useState(false)
  const [more, setMore] = useState(false)
  const [ask, setAsk] = useState<Ask>(null)
  const [said, setSaid] = useState('')
  const [fitKey, setFitKey] = useState(0)
  const [status, setStatus] = useState<StageStatus>('loading')
  const [warm, setWarm] = useState(false)
  const [finding, setFinding] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)

  const count = sketch.points.length
  const live = sketch.source === 'live-map' ? property : null
  const checking = live !== null && !live.confirmed
  const drawing = !plan.finished && !sketch.closed && !checking
  const empty = count === 0
  const hasLine = route.runs.length > 0
  const wantsGate = sketch.gate !== null
  const manual = project.yard.length.trim() && !project.yard.needsMeasuring ? Number(project.yard.length) : null
  const throughHouse = sketch.source === 'sample' ? route.runs.filter((run) => crossesBlock(run.from, run.to, YARD.house)) : []

  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  // The 3D gets ready while the visitor is still drawing.
  useEffect(() => { if (count > 1) setWarm(true) }, [count])
  useEffect(() => {
    if (!said) return
    const timer = window.setTimeout(() => setSaid(''), 5200)
    return () => clearTimeout(timer)
  }, [said])
  // A selection can't outlive what it points at.
  useEffect(() => {
    if (selected?.kind === 'point' && !sketch.points.some((point) => point.id === selected.id)) setSelected(null)
    if (selected?.kind === 'run' && !route.runs.some((run) => run.id === selected.id)) setSelected(null)
    if (selected?.kind === 'gate' && !route.gate) setSelected(null)
    if (placing && (!wantsGate || !hasLine)) setPlacing(false)
  }, [sketch, route, selected, placing, wantsGate, hasLine])

  function act(action: PlanAction) {
    const next = planReducer(plan, action)
    if (next === plan) {
      if (action.type === 'place-gate') {
        const run = route.runs.find((item) => item.id === action.run)
        if (run && !gateRange(run.lengthFt)) setSaid(`${run.name} is ${feet(run.lengthFt)}. A ${WALK_GATE_FT} ft gate needs a run of at least ${MIN_GATE_RUN_FT} ft, with room for a post on each side.`)
      } else if (action.type === 'add') setSaid('That is the most corners this demo can hold.')
      return
    }
    setSaid('')
    setAsk(null)
    dispatch({ type: 'plan', action })
    if (action.type === 'add') { setStarted(true); setSelected(null) }
    // The view holds still while someone draws. Once they are done it frames the line, clear of the labels.
    if (action.type === 'finish') setFitKey(fitKey + 1)
    if (action.type === 'place-gate') { setPlacing(false); setSelected({ kind: 'gate' }) }
    if (action.type === 'split') setSelected({ kind: 'point', id: `p${plan.next}` })
    if (action.type === 'move' && action.id) setSelected({ kind: 'point', id: action.id })
  }
  function loadSample() {
    act({ type: 'load-sample' })
    setStarted(true)
    setSelected(null)
    setPlacing(false)
    setFitKey(fitKey + 1)
  }
  /** Another property starts from nothing. A line drawn around one house never ends up around the next. */
  function moveTo(next: Property | null) {
    dispatch({ type: 'plan', action: { type: 'new-place', source: next ? 'live-map' : 'sample' } })
    onProperty(next)
    setView(null)
    setTab('draw')
    setWarm(false)
    setStarted(false)
    setSelected(null)
    setPlacing(false)
    setAsk(null)
    setFinding(!next)
  }
  function wantGate() {
    if (!wantsGate || sketch.gate?.onSite) act({ type: 'gate', gate: 'wanted' })
    setTab('draw')
    setSelected(null)
    setPlacing(true)
  }
  function takePlan() {
    if (!route.ok) return
    if (manual !== null && ask !== 'replace-length') return setAsk('replace-length')
    setAsk(null)
    dispatch({ type: 'plan', action: { type: 'accept' } })
    onEstimate()
  }
  function needHelp() {
    dispatch({ type: 'yard', yard: { ...project.yard, length: '', needsMeasuring: true } })
    onEstimate()
  }
  function see3d() {
    if (drawing) act({ type: 'finish' })
    setWarm(true)
    setTab('3d')
    setPlacing(false)
  }
  // On the window, because a button that just became disabled takes the focus away with it.
  const step = useRef(act)
  step.current = act
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      const letter = event.key.toLowerCase()
      if (!(event.ctrlKey || event.metaKey) || (letter !== 'z' && letter !== 'y')) return
      if ((event.target as HTMLElement).closest?.('[role=dialog], input[type=text]')) return
      event.preventDefault()
      step.current({ type: letter === 'y' || event.shiftKey ? 'redo' : 'undo' })
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [])

  const issue = route.issues[0]
  const point = selected?.kind === 'point' ? route.points.find((item) => item.point.id === selected.id) : null
  const run = selected?.kind === 'run' ? route.runs.find((item) => item.id === selected.id) : null
  const accepted = plan.status === 'accepted'

  const instruction = placing ? 'Tap the run where the gate should go.'
    : empty ? 'Tap where your fence should start.'
    : drawing ? 'Tap each corner. You can move points later.'
    : sketch.gate?.check === 'lost' ? 'The gate lost its place. Choose a new position.'
    : accepted ? 'This plan is in your request.'
    : plan.status === 'review' ? 'Your line changed. Use the updated plan when it looks right.'
    : 'Drag a corner to adjust the line.'

  const primary = tab === '3d'
    ? <button type="button" className={s.button} disabled={!route.ok} onClick={() => (accepted ? onEstimate() : takePlan())}>{accepted ? 'Continue to estimate' : 'Use this plan'}</button>
    : drawing || !hasLine
      ? <button type="button" className={s.button} disabled={count < 2} onClick={() => act({ type: 'finish' })}>Finish drawing</button>
      : <button type="button" className={s.button} disabled={!route.ok} onClick={see3d}>See in 3D <ArrowRight size={18} aria-hidden /></button>

  const question = ask && (
    <div className={p.ask} role="alertdialog" aria-label="Please confirm">
      <p>{ask === 'load' ? 'Replace your drawing with the sample route? Undo brings yours back.'
        : ask === 'clear' ? 'Clear the whole line? Undo brings it back.'
        : ask === 'move-home' ? 'Your line belongs to this yard. Changing the property clears it for good. Your fence design stays.'
        : `You typed about ${feet(manual!)}. This drawing is about ${feet(route.totalFt)}, ${Math.abs(route.totalFt - manual!) < 0.05 ? 'the same' : `${feet(Math.abs(route.totalFt - manual!))} ${route.totalFt > manual! ? 'more' : 'less'}`}. Which one should the request use?`}</p>
      <div>
        <button type="button" className={s.button} autoFocus onClick={() => (ask === 'load' ? loadSample() : ask === 'clear' ? act({ type: 'clear' }) : ask === 'move-home' ? moveTo(null) : takePlan())}>{ask === 'load' ? 'Replace it' : ask === 'clear' ? 'Clear it' : ask === 'move-home' ? 'Clear route and change property' : 'Use the drawing'}</button>
        <button type="button" className={s.buttonLine} onClick={() => { const typed = ask === 'replace-length'; setAsk(null); if (typed) onEstimate() }}>{ask === 'replace-length' ? `Keep ${feet(manual!)}` : ask === 'move-home' ? 'Cancel' : 'Keep mine'}</button>
      </div>
    </div>
  )

  return (
    <div className={p.planner} data-tab={tab}>
      <header className={p.bar}>
        <button type="button" className={p.back} onClick={onBack}><ArrowLeft size={20} aria-hidden /> Back to design</button>
        <h1 ref={title} tabIndex={-1} className={s.hiddenText}>Plan your fence on a yard</h1>
        <p className={p.summary}>{finishOf(design).short ?? finishOf(design).label}{design.style !== 'horizontal-wood' && <span className={p.wideText}> {STYLES[design.style].short.toLowerCase()}</span>} · {design.height} ft</p>
        <div className={p.tabs} role="tablist" aria-label="Plan or 3D">
          <button type="button" role="tab" aria-selected={tab === 'draw'} onClick={() => setTab('draw')}><PencilLine size={17} aria-hidden /> Draw route</button>
          <button type="button" role="tab" aria-selected={tab === '3d'} disabled={!hasLine} onClick={see3d}><Box size={17} aria-hidden /> View in 3D</button>
        </div>
        <button type="button" className={p.estimate} onClick={onEstimate}>Get estimate</button>
      </header>

      <div className={p.surface}>
        <PlanMap key={live ? `${live.origin.longitude},${live.origin.latitude}` : 'sample'} background={live ? (at) => (live.noPicture ? <div className={p.plain} style={{ backgroundSize: `${at.scale * 10}px ${at.scale * 10}px`, backgroundPosition: `${at.width / 2 - at.eastFt * at.scale}px ${at.height / 2 + at.northFt * at.scale}px` }} /> : tab === 'draw' ? <LiveMap token={mapToken!} origin={live.origin} view={at} onFail={() => onProperty({ ...live, noPicture: true })} /> : null) : undefined} {...{ sketch, drawing, placing, selected, straight, view, fitKey }} onView={setView} onSelect={(next) => { setSelected(next); if (next?.kind === 'gate') dispatch({ type: 'plan', action: { type: 'gate-seen' } }) }} onAct={act} onSay={setSaid} />
        <p className={p.label}>{!live ? 'Sample yard · illustrative plan' : live.noPicture ? 'No map picture · 10 ft grid' : 'Satellite map · your line is approximate'}</p>
        {warm && <YardView key={`3d-${sketch.source}`} design={design} sketch={sketch} shown={tab === '3d'} from={view} active={selected?.kind === 'run' ? selected.id : null} onRun={(id) => setSelected(id ? { kind: 'run', id } : null)} stage={stage} status={status} onStatus={setStatus} />}
        {tab === '3d' && status === 'loading' && <p className={p.building} role="status">Building your fence in 3D</p>}
        {said && <p className={p.said}>{said}</p>}
      </div>
      <p className={s.hiddenText} role="status">{said || (issue ? issue.text : hasLine ? `Total about ${feet(route.totalFt)}, ${route.runs.length} ${route.runs.length === 1 ? 'run' : 'runs'}.` : count ? 'First corner placed.' : '')}</p>

      <section className={p.tray} data-more={more || undefined} aria-label="Your fence line">
        {finding ? (
          <FindHome token={mapToken!} onPlace={(origin, name) => { moveTo({ origin, title: name, confirmed: false }); setFinding(false) }} onCancel={() => setFinding(false)} />
        ) : checking ? (
          <div className={p.intro}>
            <h2>Is this the right house?</h2>
            <p>{live.noPicture ? 'The map picture didn’t load. You can still draw your line on a plain grid.' : live.title}</p>
            <div className={p.introButtons}>
              <button type="button" className={s.button} onClick={() => { onProperty({ ...live, confirmed: true }); setStarted(true) }}>Yes, start drawing</button>
              <button type="button" className={s.buttonLine} onClick={() => moveTo(null)}>Find another</button>
            </div>
          </div>
        ) : empty && !started && mapToken && !live ? (
          <div className={p.intro}>
            <h2>Plan it on a yard</h2>
            <p>Mark where the fence should go. We’ll estimate the length.</p>
            <div className={p.introButtons}>
              <button type="button" className={s.button} onClick={() => setFinding(true)}>Find my home</button>
              <button type="button" className={s.button} onClick={() => setStarted(true)}>Try a sample yard</button>
            </div>
            <p className={s.help}>To find your home, our map provider Mapbox receives the address you type.</p>
          </div>
        ) : empty && !started ? (
          <div className={p.intro}>
            <h2>Explore a sample yard</h2>
            <p>Mark where the fence should go. We’ll estimate the length.</p>
            <div className={p.introButtons}>
              <button type="button" className={s.button} onClick={() => setStarted(true)}>Draw my own</button>
              <button type="button" className={s.buttonLine} onClick={loadSample}>Load sample route</button>
            </div>
            <p className={s.help}>Live address lookup is disabled in this demo.</p>
          </div>
        ) : (
          <>
            <div className={p.now}>
              <p className={p.total}>
                <strong>{feet(route.totalFt)}</strong>
                <span>Approx. total run · includes gates</span>
                {route.gate && <span>Approx. fence excluding openings: <b>{feet(route.netFt)}</b></span>}
              </p>
              <button type="button" className={p.moreButton} aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Less' : 'Details'} {more ? <ChevronDown size={18} aria-hidden /> : <ChevronUp size={18} aria-hidden />}</button>
              {issue ? <p className={p.issue}>{issue.text}</p> : tab === 'draw' && <p className={p.instruction}>{instruction}</p>}
              {live?.noPicture && <p className={p.issue} data-soft>The map picture didn’t load. Your line is kept. <button type="button" className={s.textButton} onClick={() => onProperty({ ...live, noPicture: false })}>Try the map again</button></p>}
              {!issue && throughHouse.length > 0 && <p className={p.issue} data-soft>{throughHouse.map((item) => item.name).join(', ')} {throughHouse.length === 1 ? 'goes' : 'go'} through the sample house.</p>}
            </div>

            {question ?? (
              <div className={p.actions}>
                {tab === 'draw' && <button type="button" className={p.tool} disabled={!plan.past.length} onClick={() => act({ type: 'undo' })}><Undo2 size={18} aria-hidden /> Undo</button>}
                {tab === '3d' && <button type="button" className={p.tool} onClick={() => setTab('draw')}><PencilLine size={17} aria-hidden /> Edit line</button>}
                {primary}
                {placing && <button type="button" className={p.tool} onClick={() => setPlacing(false)}>Cancel</button>}
                {tab === 'draw' && !drawing && !placing && !route.gate && hasLine && <button type="button" className={p.gateButton} onClick={wantGate}>{wantsGate ? 'Choose gate position' : 'Add walk gate'}</button>}
              </div>
            )}

            {tab === 'draw' && point && (
              <div className={p.picked}>
                <p><strong>Corner {point.name}</strong> Drag it, or move it one foot at a time.</p>
                <div className={p.nudge}>
                  {([['North', 0, 1], ['South', 0, -1], ['West', -1, 0], ['East', 1, 0]] as const).map(([name, east, north]) => <button type="button" key={name} aria-label={`Move ${point.name} one foot ${name.toLowerCase()}`} onClick={() => act({ type: 'move', id: point.point.id, to: { eastFt: point.point.eastFt + east, northFt: point.point.northFt + north } })}>{name}</button>)}
                  <button type="button" onClick={() => act({ type: 'remove', id: point.point.id })}>Remove corner</button>
                </div>
              </div>
            )}
            {tab === 'draw' && run && (
              <div className={p.picked}>
                <p><strong>{run.name}</strong> {feet(run.lengthFt)}</p>
                <div className={p.nudge}>
                  <button type="button" onClick={() => act({ type: 'split', run: run.id })}>Add a corner in the middle</button>
                  <button type="button" onClick={() => act({ type: 'place-gate', run: run.id, centerFt: usual(run) })}>{route.gate ? 'Move the gate here' : 'Put a gate here'}</button>
                </div>
              </div>
            )}
            {tab === 'draw' && selected?.kind === 'gate' && route.gate && (
              <div className={p.picked}>
                <p><strong>{WALK_GATE_FT} ft walk gate · {feet(route.gate.centerFt)} from {route.gate.run.fromName}</strong> Drag it along {route.gate.run.name}.</p>
                <div className={p.nudge}>
                  <button type="button" onClick={() => act({ type: 'place-gate', run: route.gate!.run.id, centerFt: route.gate!.centerFt - 1 })}>1 ft toward {route.gate.run.fromName}</button>
                  <button type="button" onClick={() => act({ type: 'place-gate', run: route.gate!.run.id, centerFt: route.gate!.centerFt + 1 })}>1 ft toward {route.gate.run.toName}</button>
                  <button type="button" onClick={() => setPlacing(true)}>Move to another run</button>
                  <button type="button" onClick={() => act({ type: 'gate', gate: 'on-site' })}>Decide on site</button>
                  <button type="button" onClick={() => act({ type: 'gate', gate: 'none' })}>Remove gate</button>
                </div>
              </div>
            )}
            {placing && (
              <div className={p.picked}>
                <p>Or choose from the list:</p>
                <div className={p.nudge}>
                  {route.runs.map((item) => <button type="button" key={item.id} disabled={!gateRange(item.lengthFt)} onClick={() => act({ type: 'place-gate', run: item.id, centerFt: usual(item) })}>{item.name}, {feet(usual(item))} from {item.fromName}</button>)}
                  <button type="button" onClick={() => { act({ type: 'gate', gate: 'on-site' }); setPlacing(false) }}>Installer to recommend</button>
                </div>
              </div>
            )}

            <div className={p.details}>
              {hasLine && (
                <ul className={p.runs} aria-label="Runs">
                  {route.runs.map((item) => (
                    <li key={item.id}>
                      <button type="button" aria-pressed={selected?.kind === 'run' && selected.id === item.id} data-bad={route.issues.some((wrong) => wrong.runs.includes(item.id)) || undefined} onClick={() => setSelected(selected?.kind === 'run' && selected.id === item.id ? null : { kind: 'run', id: item.id })}>
                        <strong>{item.name}</strong>{route.gate?.run === item && <small>gate {feet(route.gate.centerFt)} from {item.fromName}</small>}<span>{feet(item.lengthFt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {wantsGate && !route.gate && !placing && hasLine && <p className={p.gateNote}>{sketch.gate?.onSite ? 'The installer will recommend where the gate goes.' : sketch.gate?.check === 'lost' ? 'There was no room left for the gate on its run. You still want one, so choose a new spot.' : 'You chose a walk gate. It has no position yet.'}</p>}
              {tab === 'draw' && (
                <div className={p.tools}>
                  <button type="button" disabled={!plan.future.length} onClick={() => act({ type: 'redo' })}><Redo2 size={17} aria-hidden /> Redo</button>
                  {!drawing && !sketch.closed && <button type="button" onClick={() => { setSelected(null); act({ type: 'draw-more' }) }}>Add more corners</button>}
                  {count > 2 && <button type="button" onClick={() => act({ type: 'close', closed: !sketch.closed })}>{sketch.closed ? 'Open the loop' : 'Close loop'}</button>}
                  {wantsGate && !route.gate && <button type="button" onClick={() => act({ type: 'gate', gate: 'none' })}>No gate after all</button>}
                  {live ? <button type="button" onClick={() => (count || plan.past.length ? setAsk('move-home') : moveTo(null))}>Change property</button> : <button type="button" onClick={() => (count ? setAsk('load') : loadSample())}>Load sample route</button>}
                  {mapToken && !live && <button type="button" onClick={() => (count || plan.past.length ? setAsk('move-home') : setFinding(true))}>Find my home</button>}
                  {count > 0 && <button type="button" onClick={() => setAsk('clear')}>Clear</button>}
                  <label><input type="checkbox" checked={straight} onChange={(event) => setStraight(event.target.checked)} /> Keep lines straight</label>
                </div>
              )}
              <p className={p.fine}>Draw your proposed fence. The installer will confirm boundaries, measurements and site conditions.</p>
              <div className={p.outs}>
                <button type="button" onClick={needHelp}>I need help measuring</button>
                <button type="button" onClick={onReset}>Reset demo</button>
              </div>
            </div>
          </>
        )}
        {(empty || finding) && <button type="button" className={p.skip} onClick={needHelp}>Skip and get help measuring</button>}
      </section>
    </div>
  )
}

/** A common spot for a side gate: 15 ft in, or the middle of a shorter run. */
const usual = (run: Run) => Math.min(SAMPLE_GATE_FT, run.lengthFt / 2)
