'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Phone, Plus, RotateCcw, X } from 'lucide-react'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import type { PartsVehicle } from '@/lib/previews/specialty/parts-map'
import type { StudioCopy } from '@/lib/previews/specialty/types'
import { concernText, concernsRequest, groupConcerns, optionFor, useConcerns, type Concern } from './concerns-store'
import { Kicker, Reveal, Title, brandButton, radius, scrollToQuote, useHeading, useSpecialty } from './shared'

/** Everything the vehicle studios share: frame, tabs, picture box and the request that ends up in the form. */

export const VEHICLES: Array<{ id: PartsVehicle; label: string }> = [
  { id: 'truck', label: 'Pickup' },
  { id: 'car', label: 'Car' },
]

/** True shortly before the section is reached, so the pictures are ready without slowing the first screen. */
export function useNear(ref: RefObject<HTMLElement>): [boolean, () => void] {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node || near) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '900px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref, near])
  return [near, () => setNear(true)]
}

export function StudioSection({ id, copy, sectionRef, stage, side, canSend, optionOf, values }: {
  id: string
  copy: StudioCopy
  sectionRef: RefObject<HTMLElement>
  stage: ReactNode
  side: ReactNode
  /** Extra things to add to the request right before it is sent. */
  canSend?: () => void
  /** Which form option the list leads to. Left out, it follows from the options in the list. */
  optionOf?: (list: Concern[]) => string
  /** Form fields this tool already knows, for example the tire size. */
  values?: () => Record<string, string>
}) {
  return (
    <section ref={sectionRef} id={id} className="relative scroll-mt-[calc(var(--preview-bar,0px)+2.25rem)] overflow-hidden bg-[var(--surface)] py-14 md:py-20">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="studio-head mb-5 md:mb-7">
          <Kicker>{copy.kicker}</Kicker>
          <div className="gap-8 lg:flex lg:items-end lg:justify-between">
            <Title parts={copy.title} />
            <p className="mt-3 max-w-sm text-white/75 lg:mt-0 lg:pb-1">{copy.intro}</p>
          </div>
        </Reveal>
        <div className="grid items-start gap-4 lg:grid-cols-[1.7fr_1fr]">
          {stage}
          <div className="grid gap-4">
            {side}
            <StudioRequest copy={copy} beforeSend={canSend} optionOf={optionOf} values={values} />
          </div>
        </div>
      </div>
    </section>
  )
}

export function StageFrame({ stageRef, tabs, active, onTab, children, footer }: {
  stageRef: RefObject<HTMLDivElement>
  tabs: Array<{ id: string; label: string; short: string }>
  active: string
  onTab: (id: string) => void
  children: ReactNode
  footer?: ReactNode
}) {
  const still = Boolean(useReducedMotion())
  return (
    <div ref={stageRef} data-studio-stage className={`${radius} -mx-4 scroll-mt-[calc(var(--preview-bar,0px)+5.25rem)] overflow-hidden border-y border-white/10 bg-[#161618] sm:mx-0 sm:border-x md:scroll-mt-[calc(var(--preview-bar,0px)+6.5rem)]`}>
      {tabs.length > 0 && <div className="grid border-b border-white/10 bg-[var(--bg)]" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} role="group" aria-label="View">
        {tabs.map((item) => (
          <button key={item.id} type="button" data-view={item.id} aria-pressed={active === item.id} onClick={() => onTab(item.id)} className={`relative h-12 px-1 text-[13px] font-bold transition sm:text-sm ${active === item.id ? 'bg-white/[0.07] text-white' : 'text-white/65 hover:text-white'}`}>
            <span className="sm:hidden">{item.short}</span>
            <span className="hidden sm:inline">{item.label}</span>
            {active === item.id && <motion.span layoutId="studio-tab" transition={{ duration: still ? 0 : 0.3 }} className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--brand)]" />}
          </button>
        ))}
      </div>}
      <div className="on-dark relative h-[clamp(228px,calc(100svh-430px),300px)] overflow-hidden sm:h-[430px] lg:h-[clamp(340px,calc(100vh-400px),540px)]">{children}</div>
      {footer}
    </div>
  )
}

export function VehicleSwitch({ vehicle, onPick }: { vehicle: PartsVehicle; onPick: (next: PartsVehicle) => void }) {
  return (
    <div className={`${radius} pointer-events-auto flex shrink-0 overflow-hidden border border-white/20 bg-black/60`} role="group" aria-label="Vehicle">
      {VEHICLES.map((item) => (
        <button key={item.id} type="button" data-vehicle={item.id} aria-pressed={vehicle === item.id} onClick={() => onPick(item.id)} className={`h-10 px-3.5 text-xs font-bold transition ${vehicle === item.id ? 'bg-[var(--accent)] text-[var(--bg)]' : 'text-white/80 hover:text-white'}`}>
          {item.label}
        </button>
      ))}
    </div>
  )
}

/** On a phone the details sit under the picture, so bring both into view once they have rendered. */
export function settle(stage: HTMLElement | null, still: boolean) {
  if (window.innerWidth >= 1024) return
  window.setTimeout(() => {
    const box = stage?.getBoundingClientRect()
    if (box && box.bottom > window.innerHeight - 260) stage?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
  }, 60)
}

/** After a pick made next to the picture: scroll back only when the picture is out of sight. */
export function bringBack(stage: HTMLElement | null, still: boolean) {
  window.setTimeout(() => {
    const box = stage?.getBoundingClientRect()
    if (box && (box.top < 40 || box.top > window.innerHeight * 0.45)) stage?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
  }, 60)
}

function StudioRequest({ copy, beforeSend, optionOf, values }: { copy: StudioCopy; beforeSend?: () => void; optionOf?: (list: Concern[]) => string; values?: () => Record<string, string> }) {
  const { config, requestQuote } = useSpecialty()
  const heading = useHeading()
  const still = Boolean(useReducedMotion())
  const list = useConcerns()
  const groups = groupConcerns(list)
  const phone = config.business.phone
  const [typed, setTyped] = useState('')
  const latest = useRef(list)
  latest.current = list

  const add = (event: FormEvent) => {
    event.preventDefault()
    concernsRequest.putText(typed)
    setTyped('')
  }
  const send = () => {
    const extra = typed.trim()
    if (extra) concernsRequest.putText(extra)
    beforeSend?.()
    setTyped('')
    const chosen = latest.current.filter((item) => item.option)
    requestQuote(optionOf ? optionOf(latest.current) : optionFor(chosen, copy.severalOption, copy.option), undefined, undefined, values?.())
    // The form grows once the list is in it, so line it up again.
    window.setTimeout(scrollToQuote, 700)
  }

  return (
    <div data-concerns className={`${radius} border border-white/10 bg-[var(--bg)] p-4 md:p-5`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className={`${heading} text-2xl text-white`}>{copy.listTitle}</p>
        {list.length > 0 && (
          <button type="button" onClick={() => concernsRequest.clear()} className="flex items-center gap-1.5 py-1 text-xs font-semibold text-white/70 hover:text-white"><RotateCcw className="h-3.5 w-3.5" /> Clear</button>
        )}
      </div>
      {groups.length > 0 ? (
        <dl className="mt-2 divide-y divide-white/10" aria-live="polite">
          {groups.map((group) => (
            <div key={group.area} className="grid gap-1.5 py-2.5">
              <dt className="text-sm font-semibold text-white/70">{group.area}</dt>
              <dd className="flex flex-wrap gap-1.5">
                {group.items.map((item) => (
                  <motion.span key={item.id} initial={still ? false : { opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className={`${radius} flex max-w-full items-center bg-[rgba(var(--brand-rgb),0.24)]`}>
                    <span className="min-w-0 break-words py-2 pl-3 text-sm font-semibold text-white">{concernText(item)}</span>
                    <button type="button" aria-label={`Remove ${item.label}`} onClick={() => concernsRequest.remove(item.id)} className="flex h-10 w-10 shrink-0 items-center justify-center text-white/70 hover:text-white"><X className="h-4 w-4" /></button>
                  </motion.span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-1 text-sm text-white/75">{copy.emptyText}</p>
      )}
      <form onSubmit={add} className="mt-3 flex gap-2">
        <input value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={copy.typeHint || 'Anything else? Use your own words'} aria-label="Add something in your own words" className={`${radius} h-12 w-full min-w-0 border border-white/20 bg-black/30 px-3 text-[15px] text-white placeholder:text-white/60 outline-none transition focus:border-[var(--mark)]`} />
        <button type="submit" aria-label="Add" disabled={!typed.trim()} className={`${radius} flex h-12 w-12 shrink-0 items-center justify-center border border-white/25 text-white transition enabled:hover:border-white/60 disabled:opacity-40`}><Plus className="h-5 w-5" /></button>
      </form>
      <div className="mt-3 flex flex-col gap-2">
        <button type="button" data-studio-send onClick={send} className={`${brandButton} h-14 w-full shrink-0 text-base`}>{copy.cta} <ArrowRight className="h-4 w-4" strokeWidth={3} /></button>
        {phone && <a href={`tel:${formatPhoneLink(phone)}`} className={`${radius} flex h-12 items-center justify-center gap-2 border border-white/25 px-5 text-sm font-bold text-white transition hover:border-white/60`}><Phone className="h-4 w-4" /> {formatPhoneDisplay(phone)}</a>}
      </div>
      {copy.note && <p className="mt-2.5 text-xs leading-relaxed text-white/65">{copy.note}</p>}
    </div>
  )
}
