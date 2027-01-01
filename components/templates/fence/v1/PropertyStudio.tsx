'use client'

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Crosshair, DoorClosed, DoorOpen, Minus, Plus, RotateCcw, RotateCw } from 'lucide-react'
import { mangroveLine, type FenceBusiness } from '@/lib/fence/business'
import { designImage, designPhrase, lookLabel } from '@/lib/fence/design'
import { gateLabel } from '@/lib/fence/gates'
import type { GeoPoint } from '@/lib/fence/geo'
import { draftReducer, startDraft, type DraftAction } from '@/lib/fence/map/draft'
import type { CameraId, MapProvider, MapTrouble, UsageMeter } from '@/lib/fence/map/types'
import { createMeter, DAILY } from '@/lib/fence/map/usage'
import { facing, HOME_POSE, nudged, placeSketch, SHAPE_IDS, shapeOf, shapePoints, SHAPES, sizeOf, turned, type Pose, type ShapeId } from '@/lib/fence/placement'
import { lookOf, type Project } from '@/lib/fence/project'
import { emptyProperty, SAMPLE_PROPERTY } from '@/lib/fence/property'
import { feet, readRoute, type XY } from '@/lib/fence/route'
import type { PlanView } from '@/lib/fence/view'
import Link from 'next/link'
import { Brand, rootOf } from '@/components/templates/fence/v1/brand'
import { FencePanel, Parts, type Part } from '@/components/templates/fence/v1/FencePanel'
import { AddGate, FeetInput, GateEditor, GateSign } from '@/components/templates/fence/v1/GateEditor'
import { googleMaps } from '@/components/templates/fence/v1/googleMaps'
import { PlanMap, type Selection } from '@/components/templates/fence/v1/PlanMap'
import { AddressBox, GroundMap, TROUBLE, WorldMap } from '@/components/templates/fence/v1/PropertyView'
import type { SceneStatus } from '@/components/templates/fence/v1/Scene'
import { Sheet, type Snap } from '@/components/templates/fence/v1/Sheet'
import { StageView, type Aim } from '@/components/templates/fence/v1/StageView'
import { UndoRedo } from '@/components/templates/fence/v1/YardPanel'
import { YardView } from '@/components/templates/fence/v1/YardView'
import type { Stage } from '@/components/templates/fence/v1/scene/stage'
import type { YardStage } from '@/components/templates/fence/v1/scene/yardStage'
import s from '@/components/templates/fence/v1/fence.module.css'
import t from '@/components/templates/fence/v1/studio.module.css'
import g from '@/components/templates/fence/v1/property.module.css'

/** Nothing is sent from here: no links, no requests, no analytics. */
const business: FenceBusiness = { ...mangroveLine, features: { ...mangroveLine.features, sharing: false } }
const reduce = draftReducer(business)
const track = () => {}

type Tab = 'fence' | '3d' | 'satellite' | 'layout'
const TABS: [Tab, string][] = [['fence', 'Fence'], ['3d', '3D'], ['satellite', 'Satellite'], ['layout', 'Layout']]
const CAMERAS: [CameraId, string][] = [['aerial', 'Aerial'], ['angled', 'Angled'], ['detail', 'Fence detail'], ['yard', 'In the yard'], ['satellite', 'From above']]
/** Where the layout stands on the invented yard: the back of its house. */
const SAMPLE_POSE: Pose = { eastFt: 40, northFt: 0, turn: 0 }

/** Google's surroundings with our fence in them. The address lives in this component and nowhere else. */
export default function PropertyStudio({ mapKey, keyName, back }: { mapKey: string | null; /** Which setting is missing when there is no key. */ keyName?: string; /** The page this was opened from. */ back?: string }) {
  const [project, dispatch] = useReducer(reduce, business, startDraft)
  const { design, sketch } = project
  const route = useMemo(() => readRoute(sketch), [sketch])

  const [tools, setTools] = useState<{ provider: MapProvider | null; meter: UsageMeter } | null>(null)
  const [, setCount] = useState(0)
  useEffect(() => {
    const meter = createMeter(localStorage)
    setTools({ provider: mapKey ? googleMaps(mapKey) : null, meter: { ...meter, spend: (use) => { const fine = meter.spend(use); setCount((n) => n + 1); return fine } } })
  }, [mapKey])

  const [asking, setAsking] = useState(true)
  const [begun, setBegun] = useState(false)
  const [origin, setOrigin] = useState<GeoPoint | null>(null)
  const [pose, setPose] = useState<Pose>(HOME_POSE)
  const [tab, setTab] = useState<Tab>('fence')
  const [snap, setSnap] = useState<Snap>('half')
  const [said, setSaid] = useState('')

  // ---- The fence ----
  const [part, setPart] = useState<Part>('style')
  const [gate, setGate] = useState<string | null>(null)
  const [aim, setAim] = useState<Aim | null>(null)
  const stage = useRef<Stage | null>(null), yardStage = useRef<YardStage | null>(null)
  const [status, setStatus] = useState<SceneStatus>('loading')
  const [yardStatus, setYardStatus] = useState<SceneStatus>('loading')
  const focus = sketch.gates.some((item) => item.id === gate) ? gate : sketch.gates[sketch.gates.length - 1]?.id ?? null
  const change = useCallback((action: DraftAction) => {
    dispatch(action)
    if (action.type === 'gate-add') { setGate(null); setAim({ at: 'gate', key: Date.now() }) }
    if (action.type === 'design' && action.action.type === 'light' && action.action.light === 'solar') setAim({ at: 'evening', key: Date.now() })
  }, [])

  // ---- The plan ----
  const [selected, select] = useState<Selection>(null)
  const [view, setView] = useState<PlanView | null>(null)
  const [fitKey, setFitKey] = useState(0)
  const shape = shapeOf(sketch)
  const reshape = (next: { shape: ShapeId; wideFt: number; deepFt: number }) => {
    change({ type: 'layout', ...next })
    select(null)
    setView(null)
    setFitKey((key) => key + 1)
    setMove((n) => n + 1)
  }

  // ---- The property ----
  /** Once opened, a map stays. Going back and forth between the views costs nothing. */
  const [opened, setOpened] = useState({ '3d': false, satellite: false })
  const [camera, setCamera] = useState<CameraId>('aerial')
  const [spin, setSpin] = useState(0)
  const [move, setMove] = useState(0)
  const [framed, setFramed] = useState(0)
  const [open, setOpen] = useState(false)
  const [clear, setClear] = useState(false)
  const [plain, setPlain] = useState(false)
  /** Two taps put the layout down: where it starts, then which way the yard goes. A place and a direction, never an outline. */
  const [tapping, setTapping] = useState<'spot' | 'back' | null>(null)
  /** Until the first time it is put down, there is no fence to see. */
  const [placed, setPlaced] = useState(false)
  /** The invented yard, asked for by hand while the real one can't be shown. */
  const [invented, setInvented] = useState(false)
  const [trouble, setTrouble] = useState<{ '3d'?: MapTrouble; satellite?: MapTrouble; search?: MapTrouble }>({})
  const [tries, setTries] = useState(0)
  const heading = useRef<() => number>(() => 0)
  const real = Boolean(origin && tools?.provider)

  const endTaps = () => { setTapping(null); if (origin) setPlaced(true) }
  const startTaps = () => { setTapping('spot'); setSnap('low'); if (tab === '3d') aimAt('satellite'); else setFramed((n) => n + 1) }
  const show = (next: Tab) => {
    setTab(next)
    endTaps()
    if (real && (next === '3d' || next === 'satellite')) setOpened((was) => ({ ...was, [next]: true }))
  }
  const begin = (next: Tab) => { setAsking(false); setBegun(true); setTab(next) }
  function pick(at: GeoPoint) {
    setOrigin(at)
    setPose(HOME_POSE)
    setCamera('satellite')
    setSpin(0)
    setTapping('spot')
    setPlaced(false)
    setSnap('low')
    setTrouble({})
    setInvented(false)
    setOpened({ '3d': true, satellite: false })
    begin('3d')
  }
  const fail = (where: '3d' | 'satellite' | 'search') => (why: MapTrouble) => { setTrouble((was) => ({ ...was, [where]: why })); setSaid(TROUBLE[why]) }
  const again = (where: '3d' | 'satellite') => { setTrouble((was) => ({ ...was, [where]: undefined })); setTries((n) => n + 1) }
  const tapped = (at: XY) => {
    if (tapping === 'spot') { setPose((was) => ({ ...was, eastFt: at.eastFt, northFt: at.northFt })); setTapping('back') }
    if (tapping === 'back') { setPose((was) => facing(was, at)); endTaps(); setSnap('half'); if (tab === '3d') aimAt('aerial'); else setFramed((n) => n + 1) }
  }
  const step = (right: number, away: number) => setPose((was) => nudged(was, right, away, tab === '3d' ? heading.current() : 0))
  const aimAt = (id: CameraId) => { setCamera(id); setSpin(0); setMove((n) => n + 1) }

  const phrase = designPhrase(lookOf(project))
  const numbers = [feet(route.totalFt), ...sketch.gates.map((item) => gateLabel(item))].join(', ')
  useEffect(() => { const timer = window.setTimeout(() => setSaid(`${phrase}. ${numbers} of fence line`), 500); return () => clearTimeout(timer) }, [phrase, numbers])

  const used = tools?.meter.today()
  const onMap = real && (tab === '3d' ? !trouble['3d'] : tab === 'satellite' && !trouble.satellite)
  const common = tools?.provider && origin ? { provider: tools.provider, meter: tools.meter, origin, route, pose, design, onTap: tapped, hidden: !placed, mark: tapping === 'back' } : null
  const sampleSketch = useMemo(() => placeSketch(sketch, SAMPLE_POSE), [sketch])
  const madeUp = tab === '3d' && (!real || (Boolean(trouble['3d']) && invented))
  const broken = tab === '3d' ? trouble['3d'] : tab === 'satellite' ? trouble.satellite : undefined

  const layout = <Shapes shape={shape} onChange={reshape} />
  const head = tab === 'fence' ? <Parts part={part} project={project} onPart={(next) => { setPart(next); if (snap === 'low') setSnap('half') }} /> : <><h2>{tab === 'layout' ? 'Your layout' : lookLabel(design)}</h2><p>{numbers}{tab === 'layout' && '. The house is at the bottom.'}</p></>
  const foot = tab === 'fence'
    ? <><button type="button" className={s.buttonLine} onClick={() => show('layout')}>Layout</button><button type="button" className={s.button} onClick={() => show('3d')}>{origin ? 'See it at your home' : 'See it in a yard'}</button></>
    : tab === 'layout'
      ? <><UndoRedo project={project} onAct={change} /><button type="button" className={s.button} onClick={() => show('3d')}>See it in 3D</button></>
      : <><button type="button" className={s.buttonLine} onClick={() => show('layout')}>Layout</button><button type="button" className={s.button} onClick={() => show('fence')}>Change the fence</button></>

  return (
    <main {...rootOf(business, s.page)}>
      {begun && (
        <div className={t.studio} data-tab={tab} inert={asking ? ('' as unknown as boolean) : undefined}>
          <header className={`${t.top} ${g.top}`}>
            {back && <Link className={t.icon} href={back} aria-label="Back to Ops"><ArrowLeft size={22} aria-hidden /></Link>}
            <span className={t.topBrand}><Brand business={business} small /></span>
            <div className={t.tabs} role="tablist" aria-label="Show">
              {TABS.map(([id, name]) => <button type="button" role="tab" key={id} aria-selected={tab === id} onClick={() => { if (tab !== id) show(id) }}>{name}</button>)}
            </div>
            <UndoRedo project={project} onAct={change} />
          </header>
          <div className={t.work}>
            <div className={t.scene}>
              {tab === 'fence' && <StageView design={design} gates={sketch.gates} focus={focus} aim={aim} holder={stage} status={status} onStatus={setStatus} track={track} />}
              {tab === 'layout' && <PlanMap sketch={sketch} property={emptyProperty} loose mode="move" placing={null} selected={selected} straight view={view} onView={setView} fitKey={fitKey} onSelect={(next) => { select(next); if (next?.kind === 'gate') setGate(next.id) }} onAct={change} onSay={setSaid} />}
              {madeUp && <YardView design={design} sketch={sampleSketch} property={SAMPLE_PROPERTY} from={null} holder={yardStage} status={yardStatus} onStatus={setYardStatus} track={track} />}
              {tab === 'satellite' && !real && <div className={g.trouble}><p>The satellite view needs a real address. Your fence stays as it is.</p><button type="button" className={s.button} onClick={() => setAsking(true)}>Enter an address</button></div>}

              {common && opened['3d'] && !trouble['3d'] && (
                <div className={g.layer} data-off={tab !== '3d' || undefined} key={`3d-${tries}`}>
                  <WorldMap {...common} onFail={fail('3d')} camera={camera} spin={spin} move={move} open={open} clear={clear} plain={plain} onHeading={(read) => { heading.current = read }} onSlow={() => { setPlain(true); setSaid('The detailed fence can’t be built here. You see a simple wall in its place.') }} />
                </div>
              )}
              {common && opened.satellite && !trouble.satellite && (
                <div className={g.layer} data-off={tab !== 'satellite' || undefined} key={`2d-${tries}`}><GroundMap {...common} onFail={fail('satellite')} framed={framed} /></div>
              )}
              {onMap && !tapping && (
                <div className={g.cameras} role="group" aria-label="Camera">
                  {tab === '3d' ? CAMERAS.map(([id, name]) => <button type="button" key={id} className={t.chip} aria-pressed={camera === id} onClick={() => aimAt(id)}>{name}</button>) : null}
                  {tab === '3d' && camera !== 'satellite' && <button type="button" className={t.chip} onClick={() => setSpin((n) => n + (camera === 'detail' ? 132 : 90))}><RotateCw size={16} aria-hidden /> Other side</button>}
                  <button type="button" className={t.chip} onClick={() => { if (tab === '3d') aimAt('aerial'); else setFramed((n) => n + 1) }}><RotateCcw size={16} aria-hidden /> Reset</button>
                  {tab === '3d' && sketch.gates.length > 0 && !plain && <button type="button" className={t.chip} aria-pressed={open} onClick={() => setOpen(!open)}>{open ? <DoorOpen size={16} aria-hidden /> : <DoorClosed size={16} aria-hidden />} Gate open</button>}
                </div>
              )}
              {broken && !madeUp && (
                <div className={g.trouble} role="alert">
                  <p>{TROUBLE[broken]}</p>
                  {broken !== 'no-key' && <button type="button" className={s.button} onClick={() => again(tab as '3d' | 'satellite')}>Try again</button>}
                  {tab === '3d' && <button type="button" className={s.buttonLine} onClick={() => setInvented(true)}>Show the invented sample yard</button>}
                  {tab === '3d' && broken === 'no-3d' && <button type="button" className={s.buttonLine} onClick={() => show('satellite')}>Open the satellite map</button>}
                </div>
              )}
              {madeUp && <p className={g.tag} data-made-up>Invented yard, not a real property <button type="button" onClick={() => setAsking(true)}>Use my address</button></p>}
              {onMap && <p className={g.tag}>{tapping ? <>{tapping === 'spot' ? '1. Tap the middle of the back of your house.' : '2. Now tap toward the back of your yard.'} <button type="button" onClick={endTaps}>Skip</button></> : <>Illustrative layout <button type="button" onClick={() => setAsking(true)}>Change address</button></>}</p>}
            </div>

            <Sheet key={tab} snap={snap} onSnap={setSnap} label={TABS.find(([id]) => id === tab)![1]} head={head} foot={foot}>
              {tab === 'fence' && <FencePanel {...{ business, project, part, track }} house={null} gate={focus} onGate={(id) => { setGate(id); setAim({ at: 'gate', key: Date.now() }) }} onAct={change} onQuick={() => show('3d')} onSaid={setSaid} />}
              {tab === 'layout' && <>{layout}<Gates {...{ project, focus }} onGate={(id) => { setGate(id); select({ kind: 'gate', id }) }} onAct={change} /></>}
              {tab !== 'fence' && tab !== 'layout' && (
                <>
                  {onMap && (
                    <div className={s.field}>
                      <p className={s.label}>Where it stands</p>
                      <div className={g.place}>
                        <div className={g.pad} role="group" aria-label="Move the fence by 2 feet">
                          <button type="button" aria-label="Away" onClick={() => step(0, 2)}><ArrowUp size={20} aria-hidden /></button>
                          <button type="button" aria-label="Left" onClick={() => step(-2, 0)}><ArrowLeft size={20} aria-hidden /></button>
                          <button type="button" aria-label="Choose the spot on the map" aria-pressed={tapping !== null} onClick={startTaps}><Crosshair size={20} aria-hidden /></button>
                          <button type="button" aria-label="Right" onClick={() => step(2, 0)}><ArrowRight size={20} aria-hidden /></button>
                          <button type="button" aria-label="Closer" onClick={() => step(0, -2)}><ArrowDown size={20} aria-hidden /></button>
                        </div>
                        <div className={g.turn} role="group" aria-label="Turn the fence">
                          {([[15, 'left'], [-15, 'right'], [1, 'left'], [-1, 'right']] as const).map(([by, side]) => <button type="button" key={by} className={s.choice} aria-label={`Turn ${Math.abs(by)} degrees to the ${side}`} onClick={() => setPose((was) => turned(was, by))}>{side === 'left' ? <RotateCcw size={17} aria-hidden /> : <RotateCw size={17} aria-hidden />} {Math.abs(by)}°</button>)}
                        </div>
                      </div>
                    </div>
                  )}
                  {layout}
                  {onMap && tab === '3d' && (
                    <div className={g.checks}>
                      <label><input type="checkbox" checked={clear} onChange={(event) => setClear(event.target.checked)} /> Flatten old fences along the line (experimental)</label>
                      <label><input type="checkbox" checked={plain} onChange={(event) => setPlain(event.target.checked)} /> Simple wall instead of the detailed fence</label>
                    </div>
                  )}
                  {onMap && <p className={g.small}>The fence is drawn where you put it. It doesn’t show your property line. Have the boundary, easements and permits confirmed before anyone builds.</p>}
                  {used && mapKey && <p className={g.small}>This browser today: {used['map-3d'] + used['map-2d']} of {DAILY.maps} map openings, {used['address-session']} of {DAILY.address} addresses.</p>}
                </>
              )}
            </Sheet>
          </div>
          <p className={s.hiddenText} role="status" aria-live="polite">{said}</p>
        </div>
      )}

      {asking && (
        <div className={g.start} data-over={begun || undefined}>
          <header><Brand business={business} />{back && <Link href={back} className={s.link}>Back to Ops</Link>}</header>
          <section className={g.hero}>
            <div className={g.picture}><img src={designImage(lookOf(project)).src} width={1200} height={800} alt={`Example: ${phrase}`} /></div>
            <div className={g.words}>
              <h1>See your fence around your own home.</h1>
              <p>Enter your address to explore your property and plan your new fence.</p>
              {tools?.provider && !trouble.search && <div><p className={s.label}>Your address</p><AddressBox provider={tools.provider} meter={tools.meter} onPick={pick} onFail={fail('search')} /></div>}
              {tools && (!tools.provider || trouble.search) && <p className={t.note} role="alert">{TROUBLE[trouble.search ?? 'no-key']}{!tools.provider && keyName && <> Set {keyName} in Vercel and deploy again.</>}</p>}
              <div className={g.others}>
                {begun && <button type="button" className={s.link} onClick={() => setAsking(false)}>Back to my fence</button>}
                <button type="button" className={s.link} onClick={() => { setOrigin(null); setOpened({ '3d': false, satellite: false }); begin('3d') }}>Try a sample property</button>
                <button type="button" className={s.link} onClick={() => begin('layout')}>Continue without an address</button>
                <button type="button" className={s.link} onClick={() => begin('fence')}>Design my fence first</button>
              </div>
              <p className={g.small}>{business.notice} The address goes to Google to find the place. We don’t store it.</p>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

function Shapes({ shape, onChange }: { shape: ReturnType<typeof shapeOf>; onChange: (next: { shape: ShapeId; wideFt: number; deepFt: number }) => void }) {
  // A straight run has no depth, but the next shape should get the one from before.
  const last = useRef({ wideFt: 70, deepFt: 45 })
  if (shape) last.current = { wideFt: shape.wideFt, deepFt: shape.deepFt || last.current.deepFt }
  const { wideFt, deepFt } = last.current
  return (
    <>
      <div className={s.field}>
        <p className={s.label}>{shape ? 'Shape' : 'Shape, now your own'}</p>
        <div className={g.shapes} role="group" aria-label="Shape">
          {SHAPE_IDS.map((id) => (
            <button type="button" key={id} aria-pressed={shape?.shape === id} title={SHAPES[id].text} onClick={() => onChange({ shape: id, wideFt, deepFt })}>
              <svg width="44" height="34" viewBox="0 0 44 34" fill="none" aria-hidden>
                <path d="M15 33v-6h14v6" stroke="var(--edge)" strokeWidth="1.8" />
                <path d={`M${shapePoints(id, 34, 20).map((at) => `${22 + at.eastFt} ${(id === 'straight' ? 14 : 25) - at.northFt}`).join('L')}${SHAPES[id].closed ? 'Z' : ''}`} stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {SHAPES[id].label}
            </button>
          ))}
        </div>
      </div>
      {shape && (
        <div className={g.sizes}>
          <Size label={SHAPES[shape.shape].deep ? 'Width' : 'Length'} value={wideFt} onChange={(next) => onChange({ shape: shape.shape, wideFt: next, deepFt })} />
          {SHAPES[shape.shape].deep && <Size label="Depth" value={deepFt} onChange={(next) => onChange({ shape: shape.shape, wideFt, deepFt: next })} />}
        </div>
      )}
    </>
  )
}

function Size({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const set = (next: number): void => { const to = sizeOf(next, value); if (to !== value) onChange(to) }
  const button = (by: number, icon: ReactNode) => <button type="button" className={t.icon} aria-label={`${label}, ${Math.abs(by)} feet ${by < 0 ? 'less' : 'more'}`} onClick={() => set(value + by)}>{icon}</button>
  return <div><p>{label}</p><span className={t.feet}>{button(-5, <Minus size={18} aria-hidden />)}<FeetInput label={label} value={value} onChange={set} />{button(5, <Plus size={18} aria-hidden />)}</span></div>
}

function Gates({ project, focus, onGate, onAct }: { project: Project; focus: string | null; onGate: (id: string) => void; onAct: (action: DraftAction) => void }) {
  const { gates } = project.sketch
  const active = gates.find((item) => item.id === focus)
  return (
    <>
      {gates.length > 0 && <div className={t.gateTabs} role="group" aria-label="Your gates">{gates.map((item, i) => <button type="button" key={item.id} aria-pressed={item.id === focus} onClick={() => onGate(item.id)}><GateSign kind={item.kind} size={32} />{gates.length > 1 && `${i + 1}. `}{gateLabel(item)}</button>)}</div>}
      {active && <GateEditor {...{ business, project, onAct }} key={active.id} gate={active} house={null} position />}
      <div className={s.field}><p className={s.label}>{gates.length ? 'Add another gate' : 'Add a gate'}</p><AddGate {...{ business, project, onAct }} /></div>
    </>
  )
}