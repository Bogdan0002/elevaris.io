'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import type { FenceBusiness } from '@/lib/fence/business'
import { CAPS, FAMILIES, HARDWARE, LATCHES, LIGHTS, STYLES, TOPPERS, familiesOf, stylesOf, type FamilyId, type HeightFt } from '@/lib/fence/catalog'
import { designImage, designQuery, finishOf, offeredCaps, offeredStyle, offeredToppers, offersSolar, resetNotice, swatchImage, type DesignAction } from '@/lib/fence/design'
import type { Track } from '@/lib/fence/events'
import { gateLabel, gatesPhrase } from '@/lib/fence/gates'
import { lookOf, type Project, type ProjectAction } from '@/lib/fence/project'
import type { XY } from '@/lib/fence/route'
import { AddGate, GateEditor, GateSign, Pick } from './GateEditor'
import s from './fence.module.css'
import t from './studio.module.css'

export type Part = 'style' | 'finish' | 'height' | 'gates' | 'more'

/** The five parts of a fence, always with what is chosen right now. */
export function Parts({ part, onPart, project }: { part: Part; onPart: (part: Part) => void; project: Project }) {
  const { design, sketch } = project
  const items: [Part, string, string][] = [
    ['style', 'Style', STYLES[design.style].short],
    ['finish', 'Finish', finishOf(design).short ?? finishOf(design).label],
    ['height', 'Height', `${design.height} ft`],
    ['gates', 'Gates', sketch.gates.length ? (sketch.gates.length === 1 ? `${sketch.gates[0].widthFt} ft` : `${sketch.gates.length}`) : 'None'],
    ['more', 'More', design.light === 'solar' ? 'Lights' : 'Details'],
  ]
  return (
    <div className={t.parts} role="tablist" aria-label="Your fence">
      {items.map(([id, name, now]) => <button type="button" role="tab" key={id} id={`part-${id}`} aria-selected={part === id} aria-controls="part-panel" onClick={() => onPart(id)}><span>{name}</span><small>{now}</small></button>)}
    </div>
  )
}

export function FencePanel({ business, project, part, gate, house, onGate, onAct, onQuick, onSaid, track, tiles = false }: {
  business: FenceBusiness
  project: Project
  part: Part
  gate: string | null
  house: readonly XY[] | null
  onGate: (id: string | null) => void
  onAct: (action: ProjectAction) => void
  onQuick: () => void
  onSaid: (text: string) => void
  track: Track
  /** The materials as pictures, and one tap already changes the fence. For someone who has just arrived. */
  tiles?: boolean
}) {
  const { design, sketch } = project
  const style = offeredStyle(business, design.style)
  const [family, setFamily] = useState<FamilyId>(style.family)
  useEffect(() => setFamily(STYLES[design.style].family), [design.style])
  const choose = (action: DesignAction) => onAct({ type: 'design', action })
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => { strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [part, family])

  // Something else had to change along with the style, so say which.
  const before = useRef(project)
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => {
    const was = before.current
    before.current = project
    if (was.design.style === project.design.style) return
    const text = resetNotice(was.design, project.design, was.heightPicked)
    setNotice(text)
    if (text) onSaid(text)
  }, [project, onSaid])

  const active = sketch.gates.find((item) => item.id === gate) ?? sketch.gates[sketch.gates.length - 1]
  const cards = (
      <div className={t.cards} ref={strip} data-cards>
        {stylesOf(family, business.styles).map((id) => {
          const offered = offeredStyle(business, id)
          const finish = offered.finishes.find((item) => item.id === design.finish) ?? offered.finishes[0]
          return (
            <button type="button" key={id} aria-pressed={project.chosen && design.style === id} data-example={(!project.chosen && design.style === id) || undefined} onClick={() => { choose({ type: 'style', style: id }); track('material_selected', { style: id }) }}>
              <img src={designImage({ design: { ...design, style: id, finish: finish.id }, gates: [] }, 'small').src} width={420} height={280} alt="" loading="lazy" />
              <span><strong>{STYLES[id].label}</strong><small>{STYLES[id].blurb}</small></span>
            </button>
          )
        })}
      </div>
  )
  return (
    <div id="part-panel" role="tabpanel" aria-labelledby={`part-${part}`} className={t.partBody}>
      {part === 'style' && (
        <>
          {tiles ? (
            <div className={t.tiles} role="group" aria-label="Material">
              {familiesOf(business.styles).map((id) => {
                const lead = offeredStyle(business, stylesOf(id, business.styles)[0])
                return (
                  <button type="button" key={id} aria-pressed={style.family === id} onClick={() => { if (style.family === id) return; choose({ type: 'style', style: lead.id }); track('material_selected', { style: lead.id }) }}>
                    <img src={swatchImage({ style: lead.id, finish: style.family === id ? design.finish : lead.finishes[0].id })} width={160} height={160} alt="" /><span>{FAMILIES[id].label}</span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className={t.families} role="group" aria-label="Material">
              {familiesOf(business.styles).map((id) => <button type="button" key={id} aria-pressed={family === id} onClick={() => setFamily(id)}>{FAMILIES[id].label}</button>)}
            </div>
          )}
          {cards}
          {notice && <p className={t.note}>{notice}</p>}
          <button type="button" className={`${s.link} ${t.unsure}`} onClick={onQuick}>I’m not sure yet. Just get me an estimate</button>
        </>
      )}
      {part === 'finish' && (<>
        <div className={t.swatches}>
          {style.finishes.map((finish) => (
            <button type="button" key={finish.id} aria-pressed={design.finish === finish.id} onClick={() => { choose({ type: 'finish', finish: finish.id }); track('material_selected', { style: design.style, finish: finish.id }) }}>
              <img src={swatchImage({ style: design.style, finish: finish.id })} width={300} height={200} alt="" loading="lazy" /><span>{finish.label}</span>
            </button>
          ))}
        </div>
        {/* A campaign opens here, so the other styles of the same material are in reach too. */}
        {tiles && stylesOf(style.family, business.styles).length > 1 && <><p className={s.label}>More in {FAMILIES[style.family].label.toLowerCase()}</p>{cards}{notice && <p className={t.note}>{notice}</p>}</>}
      </>)}
      {part === 'height' && (
        <>
          <Heights heights={style.heights} value={design.height} onChange={(height) => choose({ type: 'height', height })} />
          <p className={s.help}>Cities and HOAs often limit the height, most of all in front. Your installer can tell you what applies.</p>
        </>
      )}
      {part === 'gates' && (
        <>
          {sketch.gates.length > 0 && (
            <div className={t.gateTabs} role="group" aria-label="Your gates">
              {sketch.gates.map((item, i) => <button type="button" key={item.id} aria-pressed={active?.id === item.id} onClick={() => onGate(item.id)}><GateSign kind={item.kind} size={32} />{sketch.gates.length > 1 && `${i + 1}. `}{gateLabel(item)}</button>)}
            </div>
          )}
          {active && <GateEditor {...{ business, project, house, onAct }} key={active.id} gate={active} />}
          <p className={s.label}>{sketch.gates.length ? 'Add another gate' : 'Which gate do you need?'}</p>
          <AddGate {...{ business, project, onAct }} />
          {!sketch.gates.length && <p className={s.help}>No gate is fine too. You can add one at any time.</p>}
        </>
      )}
      {part === 'more' && (
        <>
          {offeredCaps(business, design.style).length > 1 && design.light === 'none' && <Pick label="Post caps" options={offeredCaps(business, design.style).map((id) => [id, CAPS[id].label])} value={design.cap} onChange={(cap) => choose({ type: 'cap', cap })} />}
          {offersSolar(business, design.style) && <Pick label={`Post lights. ${LIGHTS.solar.text}`} options={(['none', 'solar'] as const).map((id) => [id, LIGHTS[id].label])} value={design.light} onChange={(light) => choose({ type: 'light', light })} />}
          {offeredToppers(business, design.style).length > 1 && <Pick label="Top of the fence" options={offeredToppers(business, design.style).map((id) => [id, TOPPERS[id].label])} value={design.topper} onChange={(topper) => choose({ type: 'topper', topper })} />}
          {business.extras.hardware && (sketch.gates.length ? (
            <>
              <Pick label="Gate hardware" options={(['black', 'steel'] as const).map((id) => [id, HARDWARE[id].label])} value={design.hardware} onChange={(hardware) => choose({ type: 'hardware', hardware })} />
              <Pick label="Latch" options={(['lever', 'keyed', 'ring'] as const).map((id) => [id, LATCHES[id].label])} value={design.latch} onChange={(latch) => choose({ type: 'latch', latch })} />
            </>
          ) : <p className={s.help}>Hinges and latches show up here once you have a gate.</p>)}
          {business.features.sharing && <Share project={project} track={track} />}
        </>
      )}
    </div>
  )
}

/** Each height next to a person, which says more than the number. */
function Heights({ heights, value, onChange }: { heights: HeightFt[]; value: HeightFt; onChange: (height: HeightFt) => void }) {
  return (
    <div className={t.heights} role="group" aria-label="Height">
      {heights.map((ft) => (
        <button type="button" key={ft} aria-pressed={ft === value} aria-label={`${ft} feet`} onClick={() => onChange(ft)}>
          <svg viewBox="0 0 64 74" width="64" height="74" aria-hidden>
            <path d="M2 72.5h60" stroke="var(--edge)" strokeWidth="1.5" />
            <g fill="color-mix(in srgb, var(--ink) 42%, var(--paper))"><circle cx="14" cy="28.4" r="4.4" /><path d="M8.4 37.5c0-2.4 1.6-3.6 5.6-3.6s5.6 1.2 5.6 3.6v14h-2.2L16.6 72h-5.2l-.8-20.5H8.4z" /></g>
            {[0, 1, 2, 3].map((i) => <rect key={i} x={28 + i * 8.4} y={72 - ft * 8.4} width="7.2" height={ft * 8.4} fill={ft === value ? 'var(--action)' : 'color-mix(in srgb, var(--ink) 58%, var(--paper))'} />)}
          </svg>
          <span>{ft} ft</span>
        </button>
      ))}
    </div>
  )
}

/** Style choices only. The line, the place and the person never go into a link. */
function Share({ project, track }: { project: Project; track: Track }) {
  const [state, setState] = useState<'idle' | 'done' | { link: string }>('idle')
  useEffect(() => setState('idle'), [project.design, project.sketch.gates])
  async function share() {
    const link = `${location.origin}${location.pathname.replace(/\/plan\/?$/, '')}?${designQuery(lookOf(project))}`
    track('share_created')
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'My fence design', url: link })
      else await navigator.clipboard.writeText(link)
      setState('done')
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setState({ link })
    }
  }
  return (
    <div className={s.field}>
      <p className={s.label}>Show it to someone</p>
      <button type="button" className={s.buttonLine} data-small onClick={share}>{state === 'done' ? <Check size={18} aria-hidden /> : <Link2 size={18} aria-hidden />} {state === 'done' ? 'Link ready' : 'Share a link'}</button>
      {typeof state === 'object' && <input className={s.input} readOnly value={state.link} aria-label="Link to this design" onFocus={(event) => event.target.select()} />}
      <p className={s.help} role="status">The link holds the style and {gatesPhrase(project.sketch.gates)}. No address and no drawing.</p>
    </div>
  )
}
