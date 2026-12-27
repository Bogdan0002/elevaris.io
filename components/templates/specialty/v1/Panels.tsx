'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Plus, X } from 'lucide-react'
import { pexels } from '@/lib/previews/specialty/presentation'
import { BODY_PANELS, PANEL_LABELS } from '@/lib/previews/specialty/panel-map'
import type { BodyZone } from '@/lib/previews/specialty/types'
import { PanelPicker } from './PanelPicker'
import { checkChip, checkLabel } from './SystemCheck'
import { Kicker, Reveal, Title, brandButton, radius, useHeading, useSpecialty } from './shared'

const flip = (list: string[], value: string) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value])

function PanelSection({ id, tone, copy, stage, children }: { id: string; tone: 'surface' | 'bg'; copy: { kicker: string; title: [string, string]; intro: string }; stage: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-20 overflow-hidden py-16 md:py-24 ${tone === 'bg' ? 'bg-[var(--bg)]' : 'bg-[var(--surface)]'}`}>
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-6 md:mb-8">
          <Kicker>{copy.kicker}</Kicker>
          <div className="gap-8 lg:flex lg:items-end lg:justify-between">
            <Title parts={copy.title} />
            <p className="mt-3 max-w-md text-white/75 lg:mt-0 lg:pb-1">{copy.intro}</p>
          </div>
        </Reveal>
        <div className="grid items-start gap-5 lg:grid-cols-[1.55fr_1fr] lg:gap-6">
          {stage}
          <div className="grid gap-5">{children}</div>
        </div>
      </div>
    </section>
  )
}

const card = (tone: 'surface' | 'bg') => `${radius} border border-white/10 p-5 md:p-6 ${tone === 'bg' ? 'bg-[var(--surface)]' : 'bg-[var(--bg)]'}`

export function PanelSelector() {
  const { profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.panels
  const [panels, setPanels] = useState<string[]>([])
  const [types, setTypes] = useState<string[]>([])
  const [show, setShow] = useState<string | null>(null)
  if (!data) return null

  const option = data.damageTypes.find((item) => item.label === types[0])?.option
  const note = [types.join(', '), panels.map((id) => PANEL_LABELS[id]).join(', ')].filter(Boolean).join(' on ')

  return (
    <PanelSection
      id="panels" tone="surface" copy={data}
      stage={<PanelPicker mode="body" labels={PANEL_LABELS} levels={Object.fromEntries(panels.map((id) => [id, 1]))} onTap={(id) => setPanels((current) => flip(current, id))} show={show} hint="Tap every damaged panel" />}
    >
      <div>
        <p className={checkLabel}>What kind of damage is it?</p>
        <div className="flex flex-wrap gap-2">
          {data.damageTypes.map((item) => <button key={item.label} type="button" aria-pressed={types.includes(item.label)} onClick={() => setTypes((current) => flip(current, item.label))} className={checkChip(types.includes(item.label))}>{item.label}</button>)}
        </div>
      </div>
      <div className={card('surface')}>
        <p className={`${heading} text-2xl text-white`}>{panels.length ? `${panels.length} panel${panels.length === 1 ? '' : 's'} marked` : 'Start with the damage'}</p>
        {panels.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5" aria-live="polite">
            {panels.map((id) => (
              <button key={id} type="button" aria-label={`Remove ${PANEL_LABELS[id]}`} onClick={() => setPanels((current) => flip(current, id))} className={`${radius} flex h-10 items-center gap-2 bg-[rgba(var(--brand-rgb),0.28)] px-3 text-sm font-semibold text-white`}>
                {PANEL_LABELS[id]} <X className="h-3.5 w-3.5 text-white/70" />
              </button>
            ))}
          </div>
        ) : <p className="mt-2 text-[15px] text-white/75">Tap the car, or pick from the list.</p>}
        <details className="mt-4 border-t border-white/10 pt-3">
          <summary className="cursor-pointer text-sm font-semibold text-white/75 hover:text-white">All panels</summary>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {BODY_PANELS.filter((panel) => !panels.includes(panel.id)).map((panel) => (
              <button key={panel.id} type="button" onClick={() => { setPanels((current) => [...current, panel.id]); setShow(panel.id) }} className={`${radius} flex h-10 items-center gap-1.5 border border-white/15 px-3 text-[13px] font-semibold text-white/80 transition hover:border-white/40 hover:text-white`}>
                <Plus className="h-3.5 w-3.5" /> {panel.label}
              </button>
            ))}
          </div>
        </details>
        <button type="button" data-check-send onClick={() => requestQuote(option || profile.quote.options[0].key, note, panels)} className={`${brandButton} mt-5 min-h-14 w-full px-5 py-3 text-sm`}>
          {data.cta || 'Get my bodywork estimate'}
          <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={3} />
        </button>
      </div>
    </PanelSection>
  )
}

export function BodyMap() {
  const { profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.bodyMap
  const [selected, setSelected] = useState<string[]>(() => (data?.types[0] ? [data.types[0].id] : []))
  const [own, setOwn] = useState(false)
  const [focus, setFocus] = useState<BodyZone | null>(null)
  const [show, setShow] = useState<string | null>(null)
  if (!data) return null

  const zone = (id: BodyZone) => data.zones.find((item) => item.id === id)!
  const types = data.types.filter((item) => selected.includes(item.id))
  const scores: Partial<Record<BodyZone, number>> = {}
  types.forEach((item) => item.zones.forEach((id, rank) => (scores[id] = (scores[id] || 0) + Math.max(3 - rank, 1))))
  const top = Math.max(1, ...Object.values(scores).map((score) => score || 0))
  const ranked = (Object.keys(scores) as BodyZone[]).sort((a, b) => (scores[b] || 0) - (scores[a] || 0))
  const likely = ranked[0] ? zone(ranked[0]) : null
  const shown = focus ? zone(focus) : likely
  const latest = data.types.find((item) => item.id === selected[selected.length - 1])
  // Only the area that is named goes into the form; the others are just worth a photo.
  const panels = shown?.panels || []
  // A panel can belong to two zones, so it takes the stronger one.
  const levels: Record<string, number> = {}
  data.zones.forEach((item) => {
    const level = item.id === shown?.id ? 1 : focus ? 0 : ((scores[item.id] || 0) / top) * 0.55
    item.panels.forEach((id) => { levels[id] = Math.max(levels[id] || 0, level) })
  })
  const pick = (id: BodyZone) => {
    setFocus(id)
    setShow(zone(id).panels[0])
  }

  return (
    <PanelSection
      id="body-map" tone="bg" copy={data}
      stage={<PanelPicker mode="body" labels={PANEL_LABELS} levels={levels} onTap={(id) => { const found = data.zones.find((item) => item.panels.includes(id)); if (found) setFocus(found.id) }} show={show} hint="Tap where the damage is" />}
    >
      <div>
        <p className={checkLabel}>What kind of damage is it?</p>
        <div className="flex flex-wrap gap-2">
          {data.types.map((item) => <button key={item.id} type="button" aria-pressed={selected.includes(item.id)} onClick={() => { const next = own ? flip(selected, item.id) : [item.id]; setOwn(true); setSelected(next); setFocus(null); if (next.includes(item.id)) setShow(zone(item.zones[0]).panels[0]) }} className={checkChip(selected.includes(item.id))}>{item.label}</button>)}
        </div>
      </div>
      <div>
        <p className={checkLabel}>Where on the vehicle?</p>
        <div className="grid grid-cols-2 gap-2">
          {data.zones.map((item) => <button key={item.id} type="button" aria-pressed={shown?.id === item.id} onClick={() => pick(item.id)} className={`${radius} min-h-11 border px-3 py-2 text-left text-sm font-semibold leading-tight transition ${shown?.id === item.id ? 'border-[var(--mark)] bg-white/[0.07] text-white' : 'border-white/15 text-white/80 hover:border-white/40'}`}>{item.label}</button>)}
        </div>
      </div>
      <div className={card('bg')}>
        <AnimatePresence mode="wait" initial={false}>
          {shown ? (
            <motion.div key={shown.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
              <p className={`${heading} text-2xl text-white md:text-3xl`}>{shown.label}</p>
              <p className="mt-2.5 text-[15px] leading-relaxed text-white/80">{shown.text}</p>
              {!focus && ranked.length > 1 && <p className="mt-3 text-sm text-white/65">Also worth photographing: <span className="font-semibold text-white/90">{ranked.slice(1, 3).map((id) => zone(id).label).join(', ')}</span></p>}
            </motion.div>
          ) : <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[15px] text-white/75">Pick the damage, or tap the vehicle.</motion.p>}
        </AnimatePresence>
        <button type="button" data-check-send onClick={() => requestQuote(latest?.option || shown?.option || profile.quote.options[0].key, [types.map((item) => item.label).join(', '), shown?.label].filter(Boolean).join(' · '), panels)} className={`${brandButton} mt-5 min-h-14 w-full px-5 py-3 text-sm`}>
          {data.cta}
          <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={3} />
        </button>
        <p className="mt-3 text-xs leading-relaxed text-white/60">{data.note}</p>
      </div>
    </PanelSection>
  )
}

const VERDICTS = {
  repair: { title: 'Likely repairable', tone: 'text-emerald-300' },
  assess: { title: 'Could go either way', tone: 'text-amber-300' },
  replace: { title: 'Likely needs replacement', tone: 'text-rose-300' },
}

export function DamageSelector() {
  const { profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const damage = profile.damage
  const [partId, setPartId] = useState(damage?.parts[0].id || '')
  const [typeId, setTypeId] = useState<string | null>(null)
  const labels = useMemo(() => Object.fromEntries((damage?.parts || []).map((part) => [part.id, part.label])), [damage])
  if (!damage) return null

  const part = damage.parts.find((item) => item.id === partId) || damage.parts[0]
  const type = damage.types.find((item) => item.id === typeId)
  // Only the windshield is laminated; side, rear and roof glass is tempered and shatters instead of cracking.
  const tempered = part.id !== 'windshield'
  const verdict = type ? (tempered ? 'replace' : type.verdict) : null
  const explanation = !type
    ? ''
    : tempered
      ? `The ${part.label.toLowerCase()} is usually tempered glass. It breaks into small pieces instead of cracking, so it is normally replaced rather than repaired.`
      : verdict === 'repair'
        ? 'Damage like this can often be repaired, so you keep your original windshield. Keep it clean and dry until it is fixed.'
        : verdict === 'assess'
          ? 'It depends on the length and where the damage sits. A quick photo tells us if it can be repaired.'
          : 'Long, spreading or line-of-sight damage usually means a new windshield for a safe, clear view.'

  return (
    <PanelSection
      id="damage" tone="surface" copy={damage}
      stage={<PanelPicker mode="glass" labels={labels} levels={{ [part.id]: 1 }} onTap={setPartId} show={part.id} hint="Tap the damaged glass" start="front" />}
    >
      <div>
        <p className={checkLabel}>{damage.partLabel}</p>
        <div className="flex flex-wrap gap-2">
          {damage.parts.map((item) => <button key={item.id} type="button" aria-pressed={item.id === part.id} onClick={() => setPartId(item.id)} className={checkChip(item.id === part.id)}>{item.label}</button>)}
        </div>
      </div>
      <div>
        <p className={checkLabel}>What does it look like?</p>
        <div className="grid grid-cols-2 gap-2">
          {damage.types.map((item) => (
            <button key={item.id} type="button" aria-pressed={item.id === typeId} onClick={() => setTypeId(item.id)} className={`${radius} group flex items-stretch overflow-hidden border text-left transition ${item.id === typeId ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.2)] ring-1 ring-[var(--brand)]' : 'border-white/15 bg-[var(--bg)] hover:border-white/40'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pexels(item.image, 300)} alt="" loading="lazy" className="w-14 shrink-0 object-cover sm:w-16" />
              <span className="min-w-0 p-2.5">
                <span className="block text-sm font-bold leading-tight text-white">{item.label}</span>
                <span className="mt-1 block text-xs leading-snug text-white/70">{item.detail}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className={card('surface')} aria-live="polite">
        {verdict && type ? (
          <>
            <p className="text-sm font-semibold text-white/70">{part.label} · {type.label}</p>
            <p className={`${heading} mt-1.5 text-2xl md:text-3xl ${VERDICTS[verdict].tone}`}>{VERDICTS[verdict].title}</p>
            <p className="mt-2.5 text-[15px] leading-relaxed text-white/80">{explanation}</p>
          </>
        ) : <p className="text-[15px] text-white/75">Pick the glass and the type of damage to see what it usually needs.</p>}
        <button type="button" data-check-send onClick={() => requestQuote(part.option, type ? `${part.label}: ${type.label}` : part.label)} className={`${brandButton} mt-5 min-h-14 w-full px-5 py-3 text-sm`}>
          Get an estimate for this
          <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={3} />
        </button>
      </div>
    </PanelSection>
  )
}
