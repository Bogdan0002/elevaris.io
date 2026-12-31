'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useId, useRef, useState, type Dispatch, type MutableRefObject, type ReactNode } from 'react'
import { ArrowRight, Check, DoorClosed, DoorOpen, Eye, Link2, Minus, Plus, RotateCcw, X } from 'lucide-react'
import type { FenceBusiness } from '@/lib/fence/business'
import { HEIGHTS, STYLES, WALK_GATE_FT, type HeightFt } from '@/lib/fence/catalog'
import { designPhrase, designQuery, designReducer, fencePhrase, finishOf, resetNotice, type DesignAction, type DesignState } from '@/lib/fence/design'
import { Brand } from './brand'
import { StageView, type StageStatus } from './StageView'
import type { Stage, ViewId } from './scene/stage'
import s from './fence.module.css'

type Group = 'style' | 'finish' | 'height' | 'gate'
type Notice = { text: string; undo?: DesignState; link?: string }

const HINT_KEY = 'fence-hint-seen'

export function Designer({ business, state, dispatch, stage, focus, note, onClose, onEstimate, onPlan, drawn = false }: {
  business: FenceBusiness
  state: DesignState
  dispatch: Dispatch<DesignAction>
  stage: MutableRefObject<Stage | null>
  /** Where to look first. "gate" walks up to the gate and opens it, "plan" returns the keyboard to the yard planner button. */
  focus?: 'gate' | 'plan'
  /** Something to say on arrival, like a link that had to be adjusted. */
  note?: string
  onClose: () => void
  onEstimate: () => void
  /** Opens the yard planner, where that experiment is on. */
  onPlan?: () => void
  /** There is a drawn line behind this design. */
  drawn?: boolean
}) {
  const { design } = state
  const style = STYLES[design.style]
  const [status, setStatus] = useState<StageStatus>('loading')
  const [group, setGroup] = useState<Group>('style')
  const [view, setView] = useState<Exclude<ViewId, 'privacy'>>('start')
  const [gateOpen, setGateOpen] = useState(false)
  // Only for the comparison. The design keeps its own height.
  const [compare, setCompare] = useState<HeightFt | null>(null)
  const [hint, setHint] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(note ? { text: note } : null)
  const title = useRef<HTMLHeadingElement>(null)
  const planButton = useRef<HTMLButtonElement>(null)
  const live = status === 'live'
  const hasGate = design.gate === 'walk'

  useEffect(() => {
    const target = focus === 'plan' ? planButton.current ?? title.current : title.current
    target?.focus({ preventScroll: true })
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!live) {
      setCompare(null)
      setGateOpen(false)
      setView('start')
      return
    }
    let seen = false
    try { seen = Boolean(sessionStorage.getItem(HINT_KEY)) } catch { /* Show it. */ }
    if (!seen) setHint(true)
    const timers = [window.setTimeout(hideHint, 6000)]
    if (focus === 'gate') {
      show('gate')
      timers.push(window.setTimeout(() => swing(true), 950))
    }
    return () => timers.forEach(clearTimeout)
    // Runs once, when the 3D is there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live])

  useEffect(() => {
    if (!notice || notice.link) return
    const timer = window.setTimeout(() => setNotice(null), notice.undo ? 9000 : 5000)
    return () => clearTimeout(timer)
  }, [notice])

  function hideHint() {
    setHint(false)
    try { sessionStorage.setItem(HINT_KEY, '1') } catch { /* It may show again. */ }
  }
  function show(next: Exclude<ViewId, 'privacy'>) {
    setView(next)
    stage.current?.setView(next)
  }
  function swing(open: boolean) {
    setGateOpen(open)
    stage.current?.setGateOpen(open)
  }
  function change(action: DesignAction) {
    const next = designReducer(state, action).design
    const text = resetNotice(design, next)
    setNotice(text ? { text, undo: state } : null)
    if (next.gate !== design.gate) setGateOpen(false)
    if (next.gate === 'none' && view === 'gate') setView('start')
    if (action.type === 'height' && compare) setCompare(action.height)
    dispatch(action)
  }
  function undo(before: DesignState) {
    dispatch({ type: 'restore', state: before })
    setNotice({ text: `Back to ${fencePhrase(before.design)}.` })
  }
  function privacy(height: HeightFt | null) {
    if (height && !compare) stage.current?.setView('privacy')
    if (!height) stage.current?.setView(view)
    setCompare(height)
    if (height) hideHint()
  }
  async function copyLink() {
    const link = `${location.origin}${location.pathname}?${designQuery(design)}`
    try {
      await navigator.clipboard.writeText(link)
      setNotice({ text: `Link copied. It opens this exact design.${drawn ? ' Your yard drawing isn’t included.' : ''}` })
    } catch {
      setNotice({ text: 'Copy this link:', link })
    }
  }

  const values: Record<Group, string> = { style: style.short, finish: finishOf(design).short ?? finishOf(design).label, height: `${design.height} ft`, gate: hasGate ? 'Walk gate' : 'None' }
  const groups: Group[] = ['style', 'finish', 'height', 'gate']
  const names: Record<Group, string> = { style: 'Style', finish: 'Finish', height: 'Height', gate: 'Gate' }

  return (
    <div className={s.designer}>
      <header className={s.bar}>
        <Brand business={business} />
        <h1 ref={title} tabIndex={-1} className={s.hiddenText}>Fence designer</h1>
        <button type="button" className={s.barButton} onClick={copyLink}><Link2 size={18} aria-hidden /><span>Copy design link</span></button>
        <button type="button" className={s.barButton} onClick={onClose}><X size={20} aria-hidden /><span>Close designer</span></button>
      </header>

      <div className={s.scene}>
        <StageView design={compare ? { ...design, height: compare } : design} stage={stage} status={status} onStatus={setStatus} onMove={hideHint} />

        {live && !compare && (
          <div className={s.sceneTop}>
            <button type="button" className={s.chip} onClick={() => privacy(design.height)}><Eye size={18} aria-hidden /> Check privacy</button>
            {hasGate && <button type="button" className={s.chip} data-strong onClick={() => swing(!gateOpen)}>{gateOpen ? <DoorClosed size={18} aria-hidden /> : <DoorOpen size={18} aria-hidden />} {gateOpen ? 'Close gate' : 'Open gate'}</button>}
          </div>
        )}

        {live && hint && !compare && <p className={s.hint}>Drag to look around</p>}
        {status === 'loading' && <p className={s.loading} role="status">Loading the 3D view. You can already choose.</p>}
        {status === 'simple' && <p className={s.simple} role="status">Simplified view. 3D isn’t available here, but every choice still works{hasGate ? ', and the gate is shown closed' : ''}.</p>}

        {live && !compare && (
          <div className={s.sceneBottom}>
            <div className={s.views} role="group" aria-label="Viewpoint">
              <button type="button" aria-pressed={view === 'front'} onClick={() => show('front')}>Front</button>
              <button type="button" aria-pressed={view === 'back'} onClick={() => show('back')}>Back</button>
              {hasGate && <button type="button" aria-pressed={view === 'gate'} aria-label="Gate detail" onClick={() => show('gate')}>Gate<span className={s.wideOnly}>&nbsp;detail</span></button>}
              <button type="button" onClick={() => show('start')} aria-label="Reset view"><RotateCcw size={17} aria-hidden /><span>Reset view</span></button>
            </div>
            <div className={s.zoom} role="group" aria-label="Zoom">
              <button type="button" aria-label="Zoom out" onClick={() => stage.current?.zoom(-1)}><Minus size={18} aria-hidden /></button>
              <button type="button" aria-label="Zoom in" onClick={() => stage.current?.zoom(1)}><Plus size={18} aria-hidden /></button>
            </div>
          </div>
        )}

        {compare && (
          <div className={s.compare} role="group" aria-label="Privacy comparison">
            <p><strong>Seen from 5 ft 6 in, about eye level.</strong> Illustrative view on level ground. Your design stays at {design.height} ft.</p>
            <div>
              <div className={s.views}>
                {HEIGHTS.map((height) => <button type="button" key={height} aria-pressed={compare === height} onClick={() => privacy(height)}>{compare === height && <Check size={16} aria-hidden />}{height} ft</button>)}
              </div>
              <button type="button" className={s.chip} onClick={() => privacy(null)}>Done</button>
            </div>
          </div>
        )}

        {notice && (
          <div className={s.notice} role="status">
            <p>{notice.text}</p>
            {notice.link && <input readOnly value={notice.link} aria-label="Design link" onFocus={(event) => event.target.select()} />}
            {notice.undo && <button type="button" onClick={() => undo(notice.undo!)}>Undo</button>}
            {notice.link && <button type="button" onClick={() => setNotice(null)}>Close</button>}
          </div>
        )}
      </div>

      <div className={s.panel}>
        <div className={s.tabs} role="group" aria-label="What to change">
          {groups.map((key) => (
            <button type="button" key={key} aria-pressed={group === key} aria-label={`${names[key]}: ${values[key]}`} onClick={() => setGroup(key)}>
              <span>{names[key]}</span><strong>{values[key]}</strong>
            </button>
          ))}
        </div>

        <div className={s.options}>
          <Choices name="Style" value={style.label} active={group === 'style'} kind="style">
            {business.styles.map((id) => (
              <Choice key={id} group="style" checked={design.style === id} onChoose={() => change({ type: 'style', style: id })}>
                <img src={`/fence/style-${id}.webp`} width={240} height={160} alt="" />
                <span><strong><span className={s.longName}>{STYLES[id].label}</span><span className={s.shortName} aria-hidden>{STYLES[id].short}</span></strong><small>{STYLES[id].blurb}</small></span>
              </Choice>
            ))}
          </Choices>
          <Choices name="Finish" value={finishOf(design).label} active={group === 'finish'} kind="pair">
            {style.finishes.map((finish) => (
              <Choice key={finish.id} group="finish" checked={design.finish === finish.id} onChoose={() => change({ type: 'finish', finish: finish.id })}>
                <img src={`/fence/finish-${finish.id}.webp`} width={160} height={160} alt="" />
                <span><strong>{finish.label}</strong></span>
              </Choice>
            ))}
          </Choices>
          <Choices name="Height" value={`${design.height} ft`} active={group === 'height'} kind="pair">
            {style.heights.map((height) => (
              <Choice key={height} group="height" checked={design.height === height} onChoose={() => change({ type: 'height', height })}>
                <HeightPicture height={height} />
                <span><strong>{height} ft</strong></span>
              </Choice>
            ))}
          </Choices>
          <Choices name="Gate" value={hasGate ? `${WALK_GATE_FT} ft walk gate` : 'None'} active={group === 'gate'} kind="pair">
            <Choice group="gate" checked={!hasGate} onChoose={() => change({ type: 'gate', gate: 'none' })}><GatePicture /><span><strong>No gate</strong></span></Choice>
            <Choice group="gate" checked={hasGate} onChoose={() => change({ type: 'gate', gate: 'walk' })}><GatePicture gate /><span><strong>Walk gate</strong><small>{WALK_GATE_FT} ft wide</small></span></Choice>
          </Choices>
        </div>

        <div className={s.finish}>
          <p aria-live="polite"><span>{state.chosen ? 'Your fence' : 'Our example'}</span>{designPhrase(design)}</p>
          <button type="button" className={s.button} onClick={onEstimate}>Get estimate</button>
          {onPlan && <button type="button" ref={planButton} className={s.planButton} onClick={onPlan}><span><strong>{drawn ? 'Back to your yard plan' : 'Plan it on a yard'}</strong><small>Mark where the fence should go. We’ll estimate the length.</small></span><ArrowRight size={18} aria-hidden /></button>}
        </div>
      </div>
    </div>
  )
}

function Choices({ name, value, active, kind, children }: { name: string; value: string; active: boolean; kind: 'style' | 'pair'; children: ReactNode }) {
  return (
    <fieldset className={s.choices} data-active={active || undefined} data-kind={kind}>
      <legend>{name}<span>{value}</span></legend>
      <div>{children}</div>
    </fieldset>
  )
}

function Choice({ group, checked, onChoose, children }: { group: string; checked: boolean; onChoose: () => void; children: ReactNode }) {
  const id = useId()
  return (
    <label className={s.choice} htmlFor={id}>
      <input id={id} type="radio" name={`fence-${group}`} checked={checked} onChange={onChoose} />
      {children}
      <span className={s.check} aria-hidden>{checked && <Check size={14} strokeWidth={3} />}</span>
    </label>
  )
}

/** A person next to the fence says more than a number. */
function HeightPicture({ height }: { height: HeightFt }) {
  const top = 40 - height * 5.6
  return (
    <svg viewBox="0 0 48 44" className={s.sketch} aria-hidden>
      <path d="M2 40.500h44" stroke="currentColor" strokeWidth="1.500" />
      {[14, 21, 28, 35].map((x) => <rect key={x} x={x} y={top} width="6.200" height={40 - top} rx="1" fill="currentColor" opacity=".3" />)}
      <circle cx="7" cy="9.500" r="2.900" fill="currentColor" />
      <path d="M4 15.500c0-1.500 1.300-2.200 3-2.200s3 .7 3 2.200v11h-1.300V40H5.300V26.500H4z" fill="currentColor" />
    </svg>
  )
}

function GatePicture({ gate = false }: { gate?: boolean }) {
  return (
    <svg viewBox="0 0 48 44" className={s.sketch} aria-hidden>
      <path d="M2 40.500h44" stroke="currentColor" strokeWidth="1.500" />
      {(gate ? [3, 9, 33, 39] : [3, 9, 15, 21, 27, 33, 39]).map((x) => <rect key={x} x={x} y="12" width="5.200" height="28" rx="1" fill="currentColor" opacity=".3" />)}
      {gate && <><path d="M16.500 12v28M31.500 12v28" stroke="currentColor" strokeWidth="1.600" /><path d="M17 12.800l9.500 4.500v26.200L17 39.500z" fill="currentColor" /><circle cx="24" cy="29" r="1.200" fill="#fff" /></>}
    </svg>
  )
}
