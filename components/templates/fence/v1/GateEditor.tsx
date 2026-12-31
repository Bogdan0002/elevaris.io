'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { FenceBusiness } from '@/lib/fence/business'
import { GATES, type GateKind } from '@/lib/fence/catalog'
import { offeredGates } from '@/lib/fence/design'
import { gateLabel, type FenceGate } from '@/lib/fence/gates'
import type { Project, ProjectAction } from '@/lib/fence/project'
import { feet, gateNotes, readRoute, type XY } from '@/lib/fence/route'
import s from './fence.module.css'
import t from './studio.module.css'

/** A gate from above, the way it is drawn on a plan. */
export function GateSign({ kind, size = 44 }: { kind: GateKind; size?: number }) {
  return (
    <svg width={size} height={(size * 30) / 44} viewBox="0 0 44 30" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
      {kind === 'walk' && <><path d="M2 24h9M33 24h9" /><path d="M11 24V4" stroke="var(--accent)" /><path d="M11 4c11 0 22 9 22 20" stroke="var(--accent)" strokeWidth="1.4" strokeDasharray="3 4" /></>}
      {kind === 'double' && <><path d="M2 24h5M37 24h5" /><path d="M7 24V9M37 24V9" stroke="var(--accent)" /><path d="M7 9c8 0 15 7 15 15M37 9c-8 0-15 7-15 15" stroke="var(--accent)" strokeWidth="1.4" strokeDasharray="3 4" /></>}
      {kind === 'slide' && <><path d="M2 24h7M27 24h15" /><path d="M20 16h18" stroke="var(--accent)" /><path d="m33 11 5 5-5 5" stroke="var(--accent)" strokeWidth="1.8" /></>}
    </svg>
  )
}

export function AddGate({ business, project, onAct }: { business: FenceBusiness; project: Project; onAct: (action: ProjectAction) => void }) {
  return (
    <div className={t.gateAdd}>
      {offeredGates(business, project.design.style).map((kind) => (
        <button type="button" key={kind} onClick={() => onAct({ type: 'gate-add', kind })}>
          <GateSign kind={kind} /><span><strong>{GATES[kind].label}</strong><small>{GATES[kind].text}</small></span>
        </button>
      ))}
    </div>
  )
}

/** Everything about one gate. The position only appears once there is a line to put it on. */
export function GateEditor({ business, project, gate, house, onAct, position = false }: { business: FenceBusiness; project: Project; gate: FenceGate; house: readonly XY[] | null; onAct: (action: ProjectAction) => void; position?: boolean }) {
  const change = (next: Parameters<typeof set>[0]) => set(next)
  function set(next: Extract<ProjectAction, { type: 'gate-change' }>['change']) { onAct({ type: 'gate-change', id: gate.id, change: next }) }
  const route = readRoute(project.sketch)
  const placed = route.gates.find((item) => item.gate.id === gate.id)
  const notes = gateNotes(route, house).filter((note) => note.gate === gate.id)
  const [fromEnd, setFromEnd] = useState(false)
  const width = GATES[gate.kind].widths
  return (
    <div className={t.gate}>
      {position && placed && (
        <div className={s.field}>
          <p className={s.label}>Middle of the gate on {placed.run.name}</p>
          <div className={t.inline}>
            <FeetInput label={`Feet from ${fromEnd ? placed.run.toName : placed.run.fromName}`} value={fromEnd ? placed.run.lengthFt - placed.centerFt : placed.centerFt} onChange={(value) => onAct({ type: 'gate-place', id: gate.id, run: placed.run.id, centerFt: fromEnd ? placed.run.lengthFt - value : value })} />
            <div className={s.choices} role="group" aria-label="Measured from">
              {[false, true].map((end) => <button type="button" key={String(end)} className={s.choice} aria-pressed={fromEnd === end} onClick={() => setFromEnd(end)}>from {end ? placed.run.toName : placed.run.fromName}</button>)}
            </div>
          </div>
        </div>
      )}
      <Pick label="Clear width" options={width.map((ft) => [ft, `${ft} ft`])} value={gate.widthFt} onChange={(widthFt) => change({ widthFt })} />
      {gate.kind === 'walk' && <Pick label="Hinges, seen from outside" options={[['left', 'Left'], ['right', 'Right']]} value={gate.hinge} onChange={(hinge) => change({ hinge })} />}
      {gate.kind !== 'slide' && <Pick label="Opens" options={[['in', 'Into the yard'], ['out', 'Outward']]} value={gate.opens} onChange={(opens) => change({ opens })} />}
      {gate.kind === 'slide' && <Pick label="Slides, seen from outside" options={[['left', 'To the left'], ['right', 'To the right']]} value={gate.slides} onChange={(slides) => change({ slides })} />}
      {business.extras.openers && gate.kind !== 'walk' && (
        <label className={s.tick}><input type="checkbox" checked={gate.powered} onChange={(event) => change({ powered: event.target.checked })} /><span aria-hidden>{gate.powered && '✓'}</span><span>I’d like an electric opener<br /><small className={s.help}>We pass it on. The installer checks power and safety.</small></span></label>
      )}
      {notes.map((note) => <p key={note.kind} className={t.note}>{note.text}</p>)}
      <button type="button" className={s.link} onClick={() => onAct({ type: 'gate-remove', id: gate.id })}><Trash2 size={17} aria-hidden /> Remove {gateLabel(gate)}</button>
    </div>
  )
}

export function Pick<T extends string | number>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className={s.field}>
      <p className={s.label}>{label}</p>
      <div className={s.choices} role="group" aria-label={label}>
        {options.map(([id, text]) => <button type="button" key={id} className={s.choice} aria-pressed={id === value} onClick={() => onChange(id)}>{text}</button>)}
      </div>
    </div>
  )
}

/** A length that only counts when it is finished: with Enter or by leaving the field. */
export function FeetInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  const shown = String(Math.round(value * 10) / 10)
  function done() {
    const next = Number(text)
    if (text !== null && text.trim() && Number.isFinite(next) && next > 0 && text.trim() !== shown) onChange(next)
    setText(null)
  }
  return (
    <label className={t.feet}>
      <span className={s.hiddenText}>{label}</span>
      <input className={s.input} inputMode="decimal" enterKeyHint="done" aria-label={`${label}, now ${feet(value)}`} value={text ?? shown} onFocus={(event) => event.target.select()} onChange={(event) => setText(event.target.value)} onBlur={done} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() } }} />
      <span aria-hidden>ft</span>
    </label>
  )
}
