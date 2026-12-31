'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Redo2, Trash2, Undo2, X } from 'lucide-react'
import type { FenceBusiness } from '@/lib/fence/business'
import { gateLabel } from '@/lib/fence/gates'
import { layoutOf, type Project, type ProjectAction } from '@/lib/fence/project'
import { boxOfHouse, houseFromBox, type LotAnswer, type Property } from '@/lib/fence/property'
import { MIN_RUN_FT, alongRun, feet, freeSpot, isExample, readRoute, type Run, type XY } from '@/lib/fence/route'
import { lotStretches, type LotStretch, type SuggestChoice } from '@/lib/fence/suggest'
import { AddGate, FeetInput, GateEditor, GateSign, Pick } from './GateEditor'
import type { Selection } from './PlanMap'
import type { PropertyControl } from './useProperty'
import s from './fence.module.css'
import t from './studio.module.css'

/** Where someone is in the yard. `check` and `looking` come from the address, the rest is up to them. */
export type Step = 'looking' | 'check' | 'pin' | 'street' | 'start' | 'depth' | 'house' | 'sides' | 'suggested' | 'draw' | 'edit'

/** Everything the plan has to remember that isn't part of the project. Lives in Studio, so the map can read it too. */
export interface YardState {
  step: Step
  setStep: (step: Step) => void
  selected: Selection
  select: (selected: Selection) => void
  placing: string | null
  setPlacing: (gate: string | null) => void
  straight: boolean
  setStraight: (on: boolean) => void
  picked: number[]
  setPicked: (sides: number[]) => void
  returns: boolean
  /** Why there is no suggestion, in plain words. */
  trouble: string | null
  notes: string[]
  suggest: (choice: SuggestChoice, more?: { returns?: boolean; startFt?: number; sides?: number[] }) => void
  confirmStreet: () => void
}

const LOT: Record<Exclude<LotAnswer['status'], 'found'>, { title: string; text: string }> = {
  several: { title: 'More than one lot here', text: 'The county has several records at this spot, like at a shared or stacked property. Pick yours, or draw the line yourself.' },
  none: { title: 'No lot outline here', text: 'The county map shows no lot at this spot. Move the pin onto the house, or draw the line yourself.' },
  road: { title: 'The pin is on the street', text: 'Move it onto the house and we look again.' },
  outside: { title: 'Outside our map area', text: 'We only have lot outlines for Hillsborough County so far. You can still draw your fence on a plain grid.' },
  unavailable: { title: 'No lot outline right now', text: 'The lot search isn’t answering. You can draw your fence on a plain grid, or try again later.' },
  limited: { title: 'Too many searches just now', text: 'Please wait a minute and try again. You can draw your fence on a plain grid in the meantime.' },
  unusual: { title: 'This lot needs a closer look', text: 'Its outline is too unusual for an automatic suggestion. Draw the line yourself, or leave it to the visit.' },
}

const sideName = (side: LotStretch) => side.name.replace(/^Side /, '')

export function yardHead({ yard, project, control }: { yard: YardState; project: Project; control: PropertyControl }): ReactNode {
  const { step, picked } = yard
  const { place, property } = control
  const route = readRoute(project.sketch)
  const count = project.sketch.points.length
  const title = (heading: ReactNode, text?: ReactNode) => <><h2>{heading}</h2>{text && <p>{text}</p>}</>
  if (step === 'looking') return title('Looking up the lot', place.is === 'looking' ? place.address : undefined)
  if (step === 'pin') return title('Where is the house?', 'Tap its roof or the middle of the yard.')
  if (step === 'check' && place.is === 'check' && place.google) return title('Is this the right place?', 'We have no lot outline for this search. You can draw your fence on a plain grid.')
  if (step === 'check' && place.is === 'check') return place.answer.status === 'found' ? title('Is this the right house?', place.address) : title(LOT[place.answer.status].title, LOT[place.answer.status].text)
  if (step === 'street') return title('Which side faces the street?', 'Tap the side with the front door. On a corner lot, tap both streets.')
  if (step === 'sides') return title('Which sides need a fence?', picked.length ? `${picked.length} chosen` : 'Tap them in the drawing or below.')
  if (step === 'house') return title(property.house ? 'Your house' : 'Where is the house?', property.house ? 'Tap where its middle is, then set the size.' : 'Tap the middle of it. A simple shape is enough.')
  if (step === 'depth') return title('Where do the sides begin?', yard.trouble)
  if (step === 'start') return title('Where should the fence go?', yard.trouble ?? 'Start with one of these. You can move everything afterwards.')
  if (yard.placing) return title('Tap the fence where the gate goes', gateLabel(project.sketch.gates.find((gate) => gate.id === yard.placing) ?? { kind: 'walk', widthFt: 4 }))
  if (step === 'draw') return title(!count ? 'Tap where the fence starts' : count === 1 ? 'Tap the next corner' : <>{feet(route.totalFt)} so far</>, count > 1 ? 'Tap the next corner, or continue.' : undefined)
  if (route.issues.length) return title(<>{feet(route.totalFt)}</>, <span className={s.error}>{route.issues[0].text}</span>)
  const net = route.gates.length ? `${feet(route.netFt)} of panels, ${feet(route.totalFt - route.netFt)} of gates. ` : ''
  if (step === 'suggested') return title(<>Suggested line, {feet(route.totalFt)}</>, `${net}Just a proposal. You decide where it goes.`)
  if (layoutOf(project) === 'confirmed') return title(<>{feet(route.totalFt)} of fence</>, `${net}${isExample(project.sketch) ? 'It goes along as an example, not as your measurements.' : 'This goes into your request.'}`)
  return title(<>{feet(route.totalFt)}</>, `${net}Drag a corner, or tap a line or a gate to change it.`)
}

export function YardBody({ business, project, control, yard, house, onAct, onSearch }: { business: FenceBusiness; project: Project; control: PropertyControl; yard: YardState; house: readonly XY[] | null; onAct: (action: ProjectAction) => void; onSearch?: () => void }) {
  const { step, setStep, picked, setPicked } = yard
  const { place, property } = control
  const { sketch } = project
  const route = readRoute(sketch)
  const [depth, setDepth] = useState(30)
  const real = property.kind === 'real'
  const stretches = property.lot ? lotStretches(property.lot, property.street) : []
  const toggle = (index: number) => setPicked(picked.includes(index) ? picked.filter((item) => item !== index) : [...picked, index])

  const houseLink = place.is === 'mine' && <button type="button" className={s.link} onClick={() => setStep('house')}>{property.house ? 'Correct the house' : 'Add a simple house'}</button>

  if (step === 'looking') return null
  if (step === 'pin') return <button type="button" className={s.link} onClick={() => setStep('check')}>Leave the pin where it was</button>
  if (step === 'check' && place.is === 'check') {
    const { answer } = place
    return (
      <>
        {answer.status === 'several' && answer.lots.length > 0 && (
          <div className={s.choices}>{answer.lots.slice(0, 8).map((lot, i) => <button type="button" key={i} className={s.choice} onClick={() => control.choose(lot)}>{answer.lots.length === 1 ? 'Use the outline of the whole property' : `Lot ${i + 1}, ${Math.round(lotStretches(lot).reduce((sum, side) => sum + side.lengthFt, 0))} ft around`}</button>)}</div>
        )}
        {answer.status === 'found' && <p className={t.outline}>Approximate parcel outline. Confirm the proposed fence with your installer.</p>}
        <div className={t.links}>
          {!place.google && <button type="button" className={s.link} onClick={() => setStep('pin')}>Move the pin</button>}
          {onSearch && <button type="button" className={s.link} onClick={onSearch}>Search again</button>}
          <button type="button" className={s.link} onClick={control.sample}>Back to the sample yard</button>
        </div>
        <Sources property={property} />
      </>
    )
  }
  if (step === 'street' || step === 'sides') return (
    <>
      <div className={s.choices} role="group" aria-label="Sides of the lot">
        {lotStretches(property.lot!).map((side) => <button type="button" key={side.index} className={s.choice} aria-pressed={picked.includes(side.index)} onClick={() => toggle(side.index)}>Side {sideName(side)}, {Math.round(side.lengthFt)} ft</button>)}
      </div>
      <button type="button" className={s.link} onClick={() => setStep('draw')}>Draw it myself instead</button>
    </>
  )
  if (step === 'house') return <HouseEditor control={control} />
  if (step === 'depth') return (
    <>
      <div className={s.field}>
        <p className={s.label}>Distance from the street</p>
        <div className={t.inline}><FeetInput label="Feet from the street" value={depth} onChange={setDepth} /><button type="button" className={s.button} data-small onClick={() => yard.suggest('backyard', { startFt: depth })}>Show the line</button></div>
        <p className={s.help}>Often that’s where the front wall of the house is.</p>
      </div>
      <button type="button" className={s.link} onClick={() => setStep('draw')}>Draw it myself instead</button>
    </>
  )
  if (step === 'start') return (
    <>
      <div className={t.starts}>
        {property.lot && (
          <>
            <Start art="backyard" title="Backyard" text="The back and both sides, up to the house" onClick={() => yard.suggest('backyard')} />
            <Start art="back" title="Back only" text="One line along the rear" onClick={() => yard.suggest('back')} />
            <Start art="sides" title="Choose sides" text="Tap the ones you want" onClick={() => { setPicked([]); setStep('sides') }} />
          </>
        )}
        <Start art="own" title="Draw my own" text="Tap from corner to corner" onClick={() => setStep('draw')} />
      </div>
      <div className={t.links}>
        {real && property.lot && <button type="button" className={s.link} onClick={() => { setPicked(property.street === null ? [] : [property.street]); setStep('street') }}>Change the street side</button>}
        {houseLink}
        <button type="button" className={s.link} onClick={() => onAct({ type: 'yard', yard: { ...project.yard, needsMeasuring: true, length: '' } })}>I need help measuring</button>
      </div>
      {project.yard.needsMeasuring && <p className={t.note} role="status">Noted. We measure on site, and you can send your request without a line.</p>}
      {real && <Sources property={property} />}
    </>
  )

  // ---- A line is there or being drawn ----
  const point = yard.selected?.kind === 'point' ? route.points.find((item) => item.point.id === yard.selected!.id) : undefined
  const run = yard.selected?.kind === 'run' ? route.runs.find((item) => item.id === yard.selected!.id) : undefined
  const gate = yard.selected?.kind === 'gate' ? sketch.gates.find((item) => item.id === yard.selected!.id) : undefined
  const place1 = (id: string) => {
    const spot = freeSpot(sketch, id, run ? { run: run.id, centerFt: run.lengthFt / 2 } : undefined)
    if (spot) onAct({ type: 'gate-place', id, ...spot })
    yard.select({ kind: 'gate', id })
  }

  if (step === 'suggested') return (
    <>
      {yard.notes.map((note) => <p key={note} className={t.note}>{note}</p>)}
      <label className={s.tick}><input type="checkbox" checked={yard.returns} onChange={(event) => yard.suggest('backyard', { returns: event.target.checked })} /><span aria-hidden>{yard.returns && '✓'}</span><span>Close the gap to the house on both sides</span></label>
      <div className={t.links}>
        <button type="button" className={s.link} onClick={() => { onAct({ type: 'clear' }); setStep('start') }}>Try another one</button>
        <button type="button" className={s.link} onClick={() => { onAct({ type: 'clear' }); setStep('draw') }}>Discard and draw my own</button>
      </div>
      {real && <Sources property={property} />}
    </>
  )
  return (
    <>
      {point && (
        <div className={t.pickedItem}>
          <Picked name={`Corner ${point.name}`} onDone={() => yard.select(null)} />
          <details className={t.precise}>
            <summary>Precision edit</summary>
            <Nudge onMove={(by) => onAct({ type: 'move', id: point.point.id, to: { eastFt: point.point.eastFt + by.eastFt, northFt: point.point.northFt + by.northFt } })} />
          </details>
          <button type="button" className={s.link} onClick={() => { onAct({ type: 'remove', id: point.point.id }); yard.select(null) }}><Trash2 size={17} aria-hidden /> Remove this corner</button>
        </div>
      )}
      {run && <RunEditor key={run.id} {...{ run, project, onAct }} onDone={() => yard.select(null)} />}
      {gate && <div className={t.pickedItem}><Picked name={gateLabel(gate)} onDone={() => yard.select(null)} /><GateEditor key={gate.id} {...{ business, project, gate, house, onAct }} position /></div>}

      {step === 'edit' && !point && !run && !gate && route.runs.length > 0 && (
        <>
          {route.unplaced.map((item) => (
            <div key={item.id} className={t.waiting}>
              <GateSign kind={item.kind} />
              <p><strong>{gateLabel(item)}</strong><br />{item.check === 'lost' ? 'No longer fits where it was.' : item.onSite ? 'Position decided on site.' : 'Not on the line yet, so it takes nothing off the length.'}</p>
              <div className={s.choices}>
                <button type="button" className={s.choice} onClick={() => place1(item.id)}>Put it in</button>
                <button type="button" className={s.choice} aria-pressed={yard.placing === item.id} onClick={() => yard.setPlacing(yard.placing === item.id ? null : item.id)}>Tap a spot</button>
                {!item.onSite && <button type="button" className={s.choice} onClick={() => onAct({ type: 'gate-on-site', id: item.id })}>Decide on site</button>}
              </div>
            </div>
          ))}
          <ul className={t.runs}>
            {route.runs.map((item) => <li key={item.id}><button type="button" onClick={() => yard.select({ kind: 'run', id: item.id })}><span>{item.name}</span><strong>{feet(item.lengthFt)}</strong></button></li>)}
            {route.gates.map((item) => <li key={item.gate.id}><button type="button" onClick={() => yard.select({ kind: 'gate', id: item.gate.id })}><span>{gateLabel(item.gate)}</span><strong>{feet(item.centerFt)} from {item.run.fromName}</strong></button></li>)}
          </ul>
          <details className={t.precise}><summary>Add a gate</summary><AddGate {...{ business, project, onAct }} /></details>
          {route.open.length > 0 && <div className={s.choices}>{route.open.map((item) => <button type="button" key={item.id} className={s.choice} onClick={() => onAct({ type: 'restore-run', run: item.id })}>Fence {item.name} again</button>)}</div>}
        </>
      )}
      {!point && !run && !gate && (
        <>
          <Pick label="Lines snap straight" options={[['on', 'On'], ['off', 'Off']]} value={yard.straight ? 'on' : 'off'} onChange={(value) => yard.setStraight(value === 'on')} />
          <div className={t.links}>
            {step === 'edit' && !sketch.closed && route.runs.length > 0 && <button type="button" className={s.link} onClick={() => { onAct({ type: 'draw-more' }); setStep('draw') }}>Add more corners</button>}
            {sketch.points.length > 2 && <button type="button" className={s.link} onClick={() => { onAct({ type: 'close', closed: !sketch.closed }); setStep('edit') }}>{sketch.closed ? 'Open the loop' : 'Close the loop'}</button>}
            {project.proposal && sketch.points !== project.proposal && <button type="button" className={s.link} onClick={() => onAct({ type: 'restore-proposal' })}>Bring back the suggestion</button>}
            {houseLink}
            {!real && !sketch.points.length && <button type="button" className={s.link} onClick={() => { onAct({ type: 'load-sample' }); setStep('edit') }}>Show me an example</button>}
            {sketch.points.length > 0
              ? <button type="button" className={s.link} onClick={() => { onAct({ type: 'clear' }); yard.select(null); setStep('start') }}>Start over</button>
              : <button type="button" className={s.link} onClick={() => setStep('start')}>Back</button>}
          </div>
        </>
      )}
      {real && <Sources property={property} />}
    </>
  )
}

export function UndoRedo({ project, onAct }: { project: Project; onAct: (action: ProjectAction) => void }) {
  return (
    <span className={t.undo}>
      <button type="button" className={t.icon} aria-label="Undo" disabled={!project.past.length} onClick={() => onAct({ type: 'undo' })}><Undo2 size={20} aria-hidden /></button>
      <button type="button" className={`${t.icon} ${t.redo}`} aria-label="Redo" disabled={!project.future.length} onClick={() => onAct({ type: 'redo' })}><Redo2 size={20} aria-hidden /></button>
    </span>
  )
}

/** What is selected, and the way back to the whole line. */
function Picked({ name, onDone }: { name: string; onDone: () => void }) {
  const close = useRef<HTMLButtonElement>(null)
  // Chosen from the list, the button that had the focus is gone. Hand it on instead of losing it.
  useEffect(() => { if (document.activeElement === document.body) close.current?.focus({ preventScroll: true }) }, [])
  return <div className={t.pickedHead}><h3>{name}</h3><button type="button" ref={close} className={t.icon} aria-label={`Done with ${name}`} onClick={onDone}><X size={20} aria-hidden /></button></div>
}

function RunEditor({ run, project, onAct, onDone }: { run: Run; project: Project; onAct: (action: ProjectAction) => void; onDone: () => void }) {
  const last = project.sketch.points[project.sketch.points.length - 1]
  // The end that hangs free moves. In the middle of a line the named end does, and its neighbor follows.
  const free = !project.sketch.closed && run.from === project.sketch.points[0] && run.to !== last ? 'from' : 'to'
  const setLength = (length: number) => {
    const wanted = Math.min(2000, Math.max(MIN_RUN_FT, length))
    onAct(free === 'to' ? { type: 'move', id: run.to.id, to: alongRun(run, wanted) } : { type: 'move', id: run.from.id, to: alongRun(run, run.lengthFt - wanted) })
  }
  return (
    <div className={t.pickedItem}>
      <Picked name={run.name} onDone={onDone} />
      <div className={s.field}>
        <p className={s.label}>Length <small>Corner {free === 'to' ? run.toName : run.fromName} moves</small></p>
        <FeetInput label={`Length of ${run.name}`} value={run.lengthFt} onChange={setLength} />
      </div>
      <p className={s.help}>Drag the line to move it as a whole. The plus puts a corner on it.</p>
      <details className={t.precise}><summary>Precision edit</summary><Nudge onMove={(by) => onAct({ type: 'move-run', run: run.id, by })} /></details>
      <button type="button" className={s.link} onClick={() => { onAct({ type: 'remove-run', run: run.id }); onDone() }}><Trash2 size={17} aria-hidden /> No fence on {run.name}</button>
    </div>
  )
}

/** A rectangle is enough to see how the fence meets the house. Nobody has to know the real footprint. */
function HouseEditor({ control }: { control: PropertyControl }) {
  const { property } = control
  const box = boxOfHouse(property)
  const set = (next: Partial<typeof box>) => control.setHouse(houseFromBox({ ...box, ...next }))
  if (!property.house) return <button type="button" className={s.buttonLine} onClick={() => set({})}>Put it in the middle</button>
  return (
    <>
      <div className={t.houseSize}>
        <div className={s.field}><p className={s.label}>Along the front</p><FeetInput label="House, along the front" value={box.wideFt} onChange={(value) => set({ wideFt: Math.min(200, Math.max(10, value)) })} /></div>
        <div className={s.field}><p className={s.label}>Front to back</p><FeetInput label="House, front to back" value={box.deepFt} onChange={(value) => set({ deepFt: Math.min(200, Math.max(10, value)) })} /></div>
      </div>
      <div className={s.field}>
        <p className={s.label}>Turn it</p>
        <div className={t.turns}>
          {([[-15, '15° right'], [-3, '3° right'], [3, '3° left'], [15, '15° left']] as const).map(([by, name]) => <button type="button" key={by} className={s.choice} onClick={() => set({ turn: box.turn + by })}>{name}</button>)}
        </div>
      </div>
      <details className={t.precise}><summary>Move it exactly</summary><Nudge onMove={(by) => set({ at: { eastFt: box.at.eastFt + by.eastFt, northFt: box.at.northFt + by.northFt } })} /></details>
      <p className={s.help}>Height, roof and colors stay a guess. This changes nothing about your fence line.</p>
      <button type="button" className={s.link} onClick={() => control.setHouse(null)}><Trash2 size={17} aria-hidden /> Show no house</button>
    </>
  )
}

function Nudge({ onMove }: { onMove: (by: XY) => void }) {
  const [step, setStep] = useState(1)
  return (
    <div className={t.nudge}>
      <div role="group" aria-label={`Move by ${step} ft`}>
        <button type="button" className={t.icon} aria-label="North" onClick={() => onMove({ eastFt: 0, northFt: step })}><ArrowUp size={19} aria-hidden /></button>
        <button type="button" className={t.icon} aria-label="West" onClick={() => onMove({ eastFt: -step, northFt: 0 })}><ArrowLeft size={19} aria-hidden /></button>
        <button type="button" className={t.icon} aria-label="East" onClick={() => onMove({ eastFt: step, northFt: 0 })}><ArrowRight size={19} aria-hidden /></button>
        <button type="button" className={t.icon} aria-label="South" onClick={() => onMove({ eastFt: 0, northFt: -step })}><ArrowDown size={19} aria-hidden /></button>
      </div>
      <Pick label="Step" options={[[0.5, '½ ft'], [1, '1 ft'], [5, '5 ft']]} value={step} onChange={setStep} />
    </div>
  )
}

const ART: Record<string, ReactNode> = {
  backyard: <path d="M14 34V8h44v26" />,
  back: <path d="M14 8h44" />,
  sides: <><path d="M58 8v32" /><path d="M14 8h44M14 8v32" strokeDasharray="1 6" strokeWidth="2.2" /></>,
  own: <><path d="m14 32 10-20 20-4 14 18" /><circle cx="14" cy="32" r="3" fill="#fff" /><circle cx="24" cy="12" r="3" fill="#fff" /><circle cx="44" cy="8" r="3" fill="#fff" /><circle cx="58" cy="26" r="3" fill="#fff" /></>,
}
function Start({ art, title, text, onClick }: { art: keyof typeof ART; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}>
      <svg viewBox="0 0 72 50" width="72" height="50" fill="none" stroke="var(--action)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="24" y="24" width="24" height="15" fill="color-mix(in srgb, var(--ink) 22%, var(--paper))" stroke="none" />
        {ART[art]}
      </svg>
      <span><strong>{title}</strong><small>{text}</small></span>
    </button>
  )
}

/** What the picture of the property is made of, and how far each part can be trusted. */
export function Sources({ property, open }: { property: Property; open?: boolean }) {
  const { lot, house, others, terrain } = property
  const from = (source: { name: string; note?: string; url?: string; date?: string }) => <>{source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.name}</a> : source.name}{source.date ? `, ${source.date.slice(0, 10)}` : ''}{source.note ? `. ${source.note.replace(/\.$/, '')}` : ''}</>
  const rows: [string, string, ReactNode][] = property.kind === 'sample'
    ? [['Yard, house and neighbors', 'Invented', 'Made up for this demo. No real address.'], ['Your fence line', 'Yours', 'Drawn by you on the sample yard. Lengths follow from the drawing.']]
    : [
      ['Your fence line', 'Yours', 'Lengths are measured flat on the map, not along a slope.'],
      ['Lot outline', lot ? (lot.source.name.startsWith('Invented') ? 'Invented' : 'County record') : 'Missing', lot ? <>{from(lot.source)}. Approximate, not a survey.</> : 'We have no outline for this spot.'],
      ['House', house ? (house.edited ? 'Placed by you' : 'Outline from a map') : 'Missing', house ? <>{from(house.source)}. {house.ridgeFt === null || house.wallFt === null ? 'Its height, roof and colors are guesses.' : 'Its colors and windows are guesses.'}</> : 'Not shown, because we don’t know where it stands.'],
      ...(others.length ? [['Sheds and garages', 'Outline from a map', from(others[0].source)] as [string, string, ReactNode]] : []),
      ['Ground', terrain ? 'Elevation data' : 'Shown flat', terrain ? from(terrain.source) : 'We have no heights for this spot. A slope may change the panels.'],
      ['Grass, trees and neighbors', 'Illustration', 'Only there to give a sense of scale.'],
    ]
  return (
    <details className={t.sources} open={open}>
      <summary>What’s approximate?</summary>
      <dl>{rows.map(([name, kind, text]) => <div key={name}><dt>{name} <b>{kind}</b></dt><dd>{text}</dd></div>)}</dl>
    </details>
  )
}
