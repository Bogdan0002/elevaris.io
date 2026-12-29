'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, Maximize2, Phone } from 'lucide-react'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { sceneFor, type CheckTool } from '@/lib/previews/specialty/machines'
import { BodySwitch, MachineStage } from './MachineStage'
import { onCheck } from './concerns-store'
import { StageFrame, bringBack, useNear } from './studio'
import { Kicker, Reveal, Title, brandButton, radius, useHeading, useSpecialty } from './shared'

export interface CheckSystem { id: string; label: string; text: string; option: string }
export interface CheckSymptom { id: string; label: string; systems: string[]; option?: string; text?: string; tap?: boolean }

export interface CheckResult {
  /** Vehicle or machine label, empty when the tool has only one. */
  machine: string
  symptoms: CheckSymptom[]
  latest?: CheckSymptom
  /** The system the visitor tapped, or the best match for what was picked. */
  shown: CheckSystem | null
  likely: CheckSystem | null
}

interface SystemCheckProps {
  id: string
  tool: CheckTool
  copy: { kicker: string; title: [string, string]; intro: string; note: string }
  /** Vehicle buttons. The picture follows the wording, see sceneFor(). */
  machines?: Array<{ label: string }>
  systems: CheckSystem[] | ((machine: string) => CheckSystem[])
  symptoms: CheckSymptom[]
  /** Heading over the symptoms, e.g. "What is the truck doing?" */
  ask: string | ((machine: string) => string)
  cta: string | ((picked: boolean) => string)
  onSend: (result: CheckResult) => void
  /** A symptom that only fits one of the machines switches to it. */
  machineFor?: (symptom: CheckSymptom) => number | undefined
  /** Keep every symptom on screen when the pictures split one circuit, like the bay and the starter. */
  keepSymptoms?: boolean
  before?: ReactNode
  /** Extra questions under the symptoms. As a function it can follow what is picked. */
  after?: ReactNode | ((result: CheckResult) => ReactNode)
  /** Line over the picture. */
  hint?: string
  phone?: boolean
  tone?: 'surface' | 'bg'
}

/** What a chip looks like in every check. */
export const checkChip = (on: boolean) =>
  `${radius} min-h-11 border px-3.5 py-2 text-left text-sm font-semibold leading-tight transition ${on ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/20 text-white/85 hover:border-white/50 hover:text-white'}`
export const checkLabel = 'mb-2.5 text-sm font-semibold text-white/70'

const shorten = (label: string) => label.split(/ \/ | or |, /)[0].replace(/^Weekend$/, label)

/**
 * The one symptom tool behind every trade: the visitor says what it is doing, the machine opens up and the systems
 * worth checking light up. It points to a starting place and never names a cause.
 */
export function SystemCheck({ id, tool, copy, machines = [], systems, symptoms, ask, cta, onSend, machineFor, keepSymptoms, before, after, hint = 'Tap a system', phone, tone = 'surface' }: SystemCheckProps) {
  const { config } = useSpecialty()
  const heading = useHeading()
  const still = Boolean(useReducedMotion())
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [near] = useNear(sectionRef)
  const [machineIndex, setMachineIndex] = useState(() => {
    const first = symptoms[0]
    const index = first ? machineFor?.(first) : undefined
    return index ?? 0
  })
  // Start with one symptom picked so the picture shows what it does before anyone touches it.
  const [selected, setSelected] = useState<string[]>(() => (symptoms[0] ? [symptoms[0].id] : []))
  // That first one is ours. The visitor's own first pick takes its place, so nothing they never said gets sent along.
  const [own, setOwn] = useState(false)
  const [focus, setFocus] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [zoomed, setZoomed] = useState(false)

  // The body turns see-through once the picture is on screen.
  useEffect(() => {
    const node = stageRef.current
    if (!node || !near) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      window.setTimeout(() => setOpen(true), still ? 0 : 450)
    }, { threshold: 0.45 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [near, still])

  const machine = machines[machineIndex]?.label || ''
  const scene = sceneFor(tool, machine)
  const all = typeof systems === 'function' ? systems(machine) : systems
  const available = all.filter((item) => scene.parts[item.id])
  const system = (key: string) => available.find((item) => item.id === key) || null
  const fitting = keepSymptoms ? symptoms : symptoms.filter((item) => !item.systems.length || item.systems.some(system))
  const chosen = fitting.filter((item) => selected.includes(item.id))
  const scores: Record<string, number> = {}
  const pointing = chosen.filter((item) => item.tap)
  chosen.filter((item) => !item.tap).forEach((item) => item.systems.filter(system).forEach((key, rank) => { scores[key] = (scores[key] || 0) + Math.max(3 - rank, 1) }))
  const top = Math.max(1, ...Object.values(scores))
  const levels = Object.fromEntries(Object.entries(scores).map(([key, score]) => [key, score / top]))
  pointing.forEach((item) => item.systems.filter(system).forEach((key) => { levels[key] = 1 }))
  const ranked = Object.keys(scores).sort((a, b) => scores[b] - scores[a])
  const likely = ranked[0] ? system(ranked[0]) : null
  const tapped = focus ? system(focus) : null
  const latest = fitting.find((item) => item.id === selected[selected.length - 1]) || chosen[chosen.length - 1]
  // A lockout or a tow has its own words, whatever else was picked before it.
  const shown = tapped || (latest?.text ? null : likely)
  const result: CheckResult = { machine, symptoms: chosen, latest, shown, likely }
  const contact = phone ? config.business.phone : ''

  const pickMachine = (index: number) => {
    setMachineIndex(index)
    setFocus(null)
    setZoomed(false)
    const next = sceneFor(tool, machines[index]?.label)
    if (keepSymptoms) return
    setSelected((current) => {
      const fits = (item: CheckSymptom) => !item.systems.length || item.systems.some((key) => next.parts[key])
      const kept = current.filter((key) => symptoms.some((item) => item.id === key && fits(item)))
      const first = symptoms.find(fits)
      return kept.length || !first ? kept : [first.id]
    })
  }
  const toggle = (item: CheckSymptom) => {
    const adding = !own || !selected.includes(item.id)
    const other = adding ? machineFor?.(item) : undefined
    if (other !== undefined) setMachineIndex(other)
    setSelected((current) => (!own ? [item.id] : adding ? [...current, item.id] : current.filter((key) => key !== item.id)))
    setOwn(true)
    // Whoever already pointed at a tire keeps it.
    const keep = Boolean(item.tap && focus && (item.systems.includes(focus) || !adding))
    if (!keep) setFocus(null)
    setZoomed(keep || (adding && !item.tap && item.systems.length > 0))
    setOpen(true)
    bringBack(stageRef.current, still)
  }
  const tap = (key: string) => {
    setFocus(key)
    setZoomed(true)
    setOpen(true)
    bringBack(stageRef.current, still)
  }

  // A problem or service card further down the page opens the picture in the right place.
  const jump = useRef<(target: string) => void>(() => {})
  jump.current = (wanted) => {
    const [target, vehicle] = wanted.split('@')
    const named = vehicle ? machines.findIndex(({ label }) => label === vehicle) : -1
    const now = named < 0 ? scene : sceneFor(tool, vehicle)
    if (named >= 0) setMachineIndex(named)
    const item = symptoms.find((entry) => entry.id === target)
    const part = item ? undefined : all.find((entry) => entry.id === target)
    if (!item && !part) return
    const keys = item ? item.systems : [part!.id]
    const preferred = item ? machineFor?.(item) : undefined
    if (preferred !== undefined) setMachineIndex(preferred)
    // The vehicle that is showing may not have the part, like a trailer without an engine.
    else if (keys.length && !keys.some((key) => now.parts[key])) setMachineIndex(Math.max(0, machines.findIndex(({ label }) => keys.some((key) => sceneFor(tool, label).parts[key]))))
    if (item) { setSelected([item.id]); setOwn(true) }
    setFocus(part?.id || null)
    setZoomed(keys.length > 0 && !item?.tap)
    setOpen(true)
  }
  useEffect(() => onCheck((target) => jump.current(target)), [])

  return (
    <section ref={sectionRef} id={id} data-check={tool} className={`relative scroll-mt-20 overflow-hidden py-16 md:py-24 ${tone === 'bg' ? 'bg-[var(--bg)]' : 'bg-[var(--surface)]'}`}>
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-6 md:mb-8">
          <Kicker>{copy.kicker}</Kicker>
          <div className="gap-8 lg:flex lg:items-end lg:justify-between">
            <Title parts={copy.title} />
            <p className="mt-3 max-w-md text-white/75 lg:mt-0 lg:pb-1">{copy.intro}</p>
          </div>
        </Reveal>
        <div className="grid items-start gap-5 lg:grid-cols-[1.55fr_1fr] lg:gap-6">
          <StageFrame
            stageRef={stageRef}
            tabs={machines.map((item, index) => ({ id: String(index), label: item.label, short: shorten(item.label) }))}
            active={String(machineIndex)}
            onTab={(key) => pickMachine(Number(key))}
            footer={(
              <div className="flex gap-1.5 overflow-x-auto border-t border-white/10 bg-[var(--bg)] p-2.5 [scrollbar-width:none] sm:flex-wrap [&::-webkit-scrollbar]:hidden" role="group" aria-label="Systems">
                {available.map((item) => {
                  const on = shown?.id === item.id
                  return (
                    <button key={item.id} type="button" data-pick={item.id} aria-pressed={on} onClick={() => tap(item.id)} className={`${radius} flex h-11 shrink-0 items-center gap-2 border px-3 text-[13px] font-semibold transition ${on ? 'border-[var(--mark)] bg-white/[0.07] text-white' : 'border-white/15 text-white/75 hover:border-white/40 hover:text-white'}`}>
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full transition-colors" style={{ background: on || levels[item.id] ? 'var(--mark)' : 'rgba(255,255,255,0.22)', opacity: on ? 1 : levels[item.id] ? 0.35 + levels[item.id] * 0.5 : 1 }} />
                      {item.label}
                    </button>
                  )
                })}
              </div>
            )}
          >
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(var(--brand-rgb),0.24),transparent_66%)]" />
            <div aria-hidden className="absolute inset-x-[12%] bottom-[9%] h-[12%] rounded-[50%] bg-black/60 blur-2xl" />
            {near && (
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={scene.id} initial={still ? false : { opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} transition={{ duration: still ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0">
                  <div className="absolute inset-x-1 bottom-1 top-9 sm:inset-x-3 sm:bottom-3 sm:top-10">
                    <MachineStage scene={scene} systems={available} levels={levels} main={shown?.id || null} zoomed={zoomed} open={open} still={still} onSelect={tap} />
                  </div>
                </motion.div>
              </AnimatePresence>
            )}
            <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
              <p className="pt-2 text-[13px] font-semibold text-white/80 [text-shadow:0_1px_8px_#000]">{hint}</p>
              {scene.xray && <BodySwitch open={open} onChange={setOpen} />}
            </div>
            {zoomed && (
              <button type="button" data-whole onClick={() => setZoomed(false)} className={`${radius} absolute bottom-3 right-3 flex h-10 items-center gap-2 border border-white/25 bg-black/65 px-3.5 text-xs font-bold text-white backdrop-blur transition hover:border-white/70`}>
                <Maximize2 className="h-3.5 w-3.5" /> Show all
              </button>
            )}
          </StageFrame>

          <div className="grid gap-5">
            {before}
            <div>
              <p className={checkLabel}>{typeof ask === 'function' ? ask(machine) : ask}</p>
              <div className="flex flex-wrap gap-2">
                {fitting.map((item) => {
                  const on = selected.includes(item.id)
                  return (
                    <button key={item.id} type="button" data-symptom={item.id} aria-pressed={on} onClick={() => toggle(item)} className={`${checkChip(on)} inline-flex items-center gap-2`}>
                      {on && <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={3.5} />}
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </div>
            {typeof after === 'function' ? after(result) : after}
            <div data-check-result className={`${radius} border border-white/10 p-5 md:p-6 ${tone === 'bg' ? 'bg-[var(--surface)]' : 'bg-[var(--bg)]'}`}>
              <AnimatePresence mode="wait" initial={false}>
                {shown ? (
                  <motion.div key={`${shown.id}-${Boolean(tapped)}-${machine}`} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={still ? undefined : { opacity: 0, y: -8 }} transition={{ duration: 0.2 }} aria-live="polite">
                    <p className="text-[13px] font-semibold text-[var(--mark)]">{tapped ? 'About this part' : 'A starting point, not a diagnosis'}</p>
                    <p className={`${heading} mt-1.5 text-2xl text-white md:text-3xl`}>{shown.label}</p>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-white/80">{shown.text}</p>
                    {!tapped && ranked.length > 1 && (
                      <p className="mt-3 text-sm text-white/65">
                        Also worth checking: <span className="font-semibold text-white/90">{ranked.slice(1, 3).map((key) => system(key)!.label).join(', ')}</span>
                      </p>
                    )}
                  </motion.div>
                ) : (own || latest?.tap) && latest?.text ? (
                  <motion.div key={latest.id} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={still ? undefined : { opacity: 0, y: -8 }} transition={{ duration: 0.2 }} aria-live="polite">
                    <p className={`${heading} text-2xl text-white md:text-3xl`}>{latest.label}</p>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-white/80">{latest.text}</p>
                  </motion.div>
                ) : (
                  <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[15px] text-white/75">
                    Pick what it’s doing, or tap a system on the picture.
                  </motion.p>
                )}
              </AnimatePresence>
              <button type="button" data-check-send onClick={() => onSend(result)} className={`${brandButton} mt-5 min-h-14 w-full px-5 py-3 text-sm`}>
                {typeof cta === 'function' ? cta(chosen.length > 0) : cta}
                <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={3} />
              </button>
              {contact && (
                <a href={`tel:${formatPhoneLink(contact)}`} className={`${radius} mt-2 flex h-12 items-center justify-center gap-2 border border-white/25 text-sm font-bold text-white transition hover:border-white/60`}>
                  <Phone className="h-4 w-4 text-[var(--mark)]" /> {formatPhoneDisplay(contact)}
                </a>
              )}
              <p className="mt-3 text-xs leading-relaxed text-white/60">{copy.note}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
