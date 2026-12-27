'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, Layers, Plus, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react'
import { PARTS_SCENES, PARTS_VIEWS, viewForPart, type PartShape, type PartsVehicle, type PartsView } from '@/lib/previews/specialty/parts-map'
import { MAKES, YEARS } from './Hero'
import { VehicleStage } from './PartsStage'
import { onPartsExplorer, partsRequest, usePartsRequest } from './parts-store'
import { Kicker, Reveal, Title, brandButton, radius, useHeading, useSpecialty } from './shared'
import { useLocale } from './locale'
import { setShopVehicle, useShopVehicle } from './shop-vehicle-store'

const VEHICLES: Array<{ id: PartsVehicle; label: string }> = [
  { id: 'truck', label: 'Pickup' },
  { id: 'car', label: 'Car' },
]

export function PartsExplorer({ embedded }: { embedded?: boolean }) {
  const { profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const still = Boolean(useReducedMotion())
  const data = profile.partsExplorer
  const picks = usePartsRequest()

  const shopVehicle = useShopVehicle()
  const sharedVehicle = Boolean(embedded && data?.defaultVehicle)
  const [localVehicle, setVehicle] = useState<PartsVehicle>(data?.defaultVehicle || 'truck')
  const vehicle = sharedVehicle ? shopVehicle : localVehicle
  const [view, setView] = useState<PartsView>('driver')
  const [turn, setTurn] = useState(1)
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [apart, setApart] = useState(false)
  const [zoom, setZoom] = useState(false)
  const [touched, setTouched] = useState(false)
  const [near, setNear] = useState(false)
  const [typed, setTyped] = useState('')
  const [details, setDetails] = useState({ year: '', make: '', model: '' })
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)

  const scene = PARTS_SCENES[vehicle][view]
  const active = scene.parts.find((item) => item.key === activeKey) || null
  const activePicked = Boolean(active && picks.some((item) => item.key === active.key))
  const viewIndex = PARTS_VIEWS.findIndex((item) => item.id === view)

  // Load the pictures shortly before the section is reached, then the other views so turning is instant.
  useEffect(() => {
    const node = sectionRef.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setNear(true)
      observer.disconnect()
    }, { rootMargin: '900px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!near) return
    const timer = window.setTimeout(() => {
      Object.values(PARTS_SCENES[vehicle]).forEach((item) => {
        new Image().src = item.image
        new Image().src = item.lit
      })
    }, 600)
    return () => window.clearTimeout(timer)
  }, [near, vehicle])

  useEffect(() => onPartsExplorer((target) => {
    setNear(true)
    if (target.vehicle) {
      setVehicle(target.vehicle)
      if (sharedVehicle) setShopVehicle(target.vehicle)
    }
    if (target.view) setView(target.view)
    setApart(Boolean(target.apart))
    setZoom(false)
    setActiveKey(target.part || null)
  }), [sharedVehicle])

  // Keep the chosen part in the middle while zoomed in.
  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || !zoom) return
    const frame = window.requestAnimationFrame(() => {
      const target = activeKey ? scroller.querySelector(`[data-part="${activeKey}"]`) : null
      const outer = scroller.getBoundingClientRect()
      const box = target?.getBoundingClientRect()
      scroller.scrollTo({
        left: box ? scroller.scrollLeft + box.left + box.width / 2 - outer.left - outer.width / 2 : (scroller.scrollWidth - outer.width) / 2,
        top: box ? scroller.scrollTop + box.top + box.height / 2 - outer.top - outer.height / 2 : (scroller.scrollHeight - outer.height) / 2,
        behavior: still ? 'auto' : 'smooth',
      })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [zoom, activeKey, still])

  if (!data) return null

  const show = (next: PartsView, direction: number) => {
    if (next === view) return
    setTurn(direction)
    setView(next)
    setZoom(false)
    setTouched(true)
    if (activeKey && !PARTS_SCENES[vehicle][next].parts.some((item) => item.key === activeKey)) setActiveKey(null)
  }
  const step = (direction: number) => {
    const next = PARTS_VIEWS[(viewIndex + direction + PARTS_VIEWS.length) % PARTS_VIEWS.length]
    show(next.id, direction)
  }
  const pickVehicle = (next: PartsVehicle) => {
    if (next === vehicle) return
    setTurn(1)
    setVehicle(next)
    if (sharedVehicle) setShopVehicle(next)
    setZoom(false)
    if (activeKey && !PARTS_SCENES[next][view].parts.some((item) => item.key === activeKey)) setActiveKey(null)
  }
  const tap = (part: PartShape) => {
    setTouched(true)
    setActiveKey((current) => (current === part.key ? null : part.key))
    // On a phone the details sit under the picture, so bring both into view once they have rendered.
    if (window.innerWidth >= 1024) return
    window.setTimeout(() => {
      const box = stageRef.current?.getBoundingClientRect()
      if (box && box.bottom > window.innerHeight - 230) stageRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
    }, 60)
  }
  const jumpTo = (key: string) => {
    const target = viewForPart(vehicle, key, view)
    if (!target) return
    if (target !== view) show(target, 1)
    setActiveKey(key)
  }
  const addTyped = (event: FormEvent) => {
    event.preventDefault()
    partsRequest.addText(typed)
    setTyped('')
  }
  const send = () => {
    const values = Object.fromEntries(Object.entries(details).filter(([, value]) => value.trim()))
    requestQuote(picks.length > 1 ? data.severalOption : data.option, undefined, undefined, values)
  }

  const noun = vehicle === 'truck' ? 'truck' : 'car'
  const field = `${radius} h-11 w-full min-w-0 border border-white/15 bg-black/40 px-3 text-sm text-white placeholder:text-white/50 outline-none transition focus:border-[var(--brand)]`
  const tool = `${radius} flex h-10 items-center gap-1.5 border border-white/20 bg-black/60 px-3 text-xs font-bold text-white backdrop-blur transition hover:border-white/60`

  return (
    <section ref={sectionRef} id="parts-finder" className={`relative scroll-mt-[calc(var(--preview-bar,0px)+2.25rem)] overflow-hidden bg-[var(--surface)] ${embedded ? 'py-8 md:py-10' : 'py-14 md:py-20'}`}>
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-5 md:mb-6">
          <Kicker>{tx(data.kicker)}</Kicker>
          <div className="gap-8 lg:flex lg:items-end lg:justify-between">
            <Title parts={[tx(data.title[0]), tx(data.title[1])]} />
            <p className="mt-3 max-w-sm text-white/70 lg:mt-0 lg:pb-1">{tx(data.intro)}</p>
          </div>
        </Reveal>

        <div className="grid items-start gap-4 lg:grid-cols-[1.62fr_1fr]">
          {/* Stage */}
          <div ref={stageRef} className={`${radius} -mx-4 scroll-mt-[calc(var(--preview-bar,0px)+5rem)] overflow-hidden border-y border-white/10 bg-[#171719] sm:mx-0 sm:border-x`}>
            <div className="grid grid-cols-5 border-b border-white/10" role="group" aria-label={tx('View')}>
              {PARTS_VIEWS.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  data-view={item.id}
                  aria-pressed={view === item.id}
                  onClick={() => show(item.id, index > viewIndex ? 1 : -1)}
                  className={`relative h-12 px-1 text-[12px] font-bold transition sm:text-[13px] ${view === item.id ? 'bg-white/[0.07] text-white' : 'text-white/60 hover:text-white'}`}
                >
                  <span className="sm:hidden">{tx(item.short)}</span>
                  <span className="hidden sm:inline">{tx(item.label)}</span>
                  {view === item.id && <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--brand)]" />}
                </button>
              ))}
            </div>
            <div className="relative h-[clamp(220px,calc(100svh-420px),280px)] sm:h-[400px] lg:h-[clamp(340px,calc(100vh-460px),500px)]">
              <div aria-hidden className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:44px_44px]" />
              <div ref={scrollerRef} className={`absolute inset-0 [perspective:1400px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${zoom ? 'overflow-auto' : 'overflow-hidden'}`}>
                <motion.div
                  key={`${vehicle}-${view}`}
                  initial={still ? false : { opacity: 0, rotateY: turn * 48, x: turn * 90, scale: 0.92 }}
                  animate={{ opacity: 1, rotateY: 0, x: 0, scale: 1 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className={`flex items-center justify-center ${zoom ? 'h-[230%] w-[230%]' : view === 'hood' ? 'h-full w-full' : view === 'front' || view === 'rear' ? 'h-full w-full pb-9 pt-5 sm:pb-10 sm:pt-11' : 'h-full w-full px-1 pb-10 pt-11 sm:px-6'}`}
                >
                  {near && <VehicleStage scene={scene} active={active} picked={picks.map((item) => item.key)} apart={apart} showHints={!touched && !apart} onTap={tap} />}
                </motion.div>
              </div>

              <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                <p className={`${heading} pt-2 text-xl text-white [text-shadow:0_1px_8px_#000] sm:text-2xl`} aria-live="polite">
                  {active ? tx(active.label) : tx(PARTS_VIEWS[viewIndex].label)}
                </p>
                <div className={`${radius} pointer-events-auto shrink-0 overflow-hidden border border-white/20 bg-black/60 ${sharedVehicle || view === 'hood' ? 'hidden' : 'flex'} ${sharedVehicle ? '' : view === 'hood' ? 'sm:flex' : ''}`} role="group" aria-label={tx('Vehicle')}>
                  {VEHICLES.map((item) => (
                    <button key={item.id} type="button" data-vehicle={item.id} aria-pressed={vehicle === item.id} onClick={() => pickVehicle(item.id)} className={`h-10 px-3.5 text-xs font-bold transition ${vehicle === item.id ? 'bg-[var(--accent)] text-[var(--bg)]' : 'text-white/80 hover:text-white'}`}>
                      {tx(item.label)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 lg:justify-end">
                <button type="button" data-tool="pull-apart" aria-pressed={apart} onClick={() => { setApart((value) => !value); setZoom(false); setTouched(true) }} className={`${tool} pointer-events-auto ${apart ? '!border-[var(--brand)] !bg-[var(--brand)] !text-[var(--on-brand)]' : ''}`}>
                  <Layers className="h-4 w-4" />
                  {apart ? tx('Put it back') : tx('Pull it apart')}
                </button>
                <div className="pointer-events-auto flex gap-1.5">
                  <button type="button" data-tool="zoom" aria-label={zoom ? tx('Zoom out') : tx('Zoom in')} aria-pressed={zoom} onClick={() => setZoom((value) => !value)} className={`${tool} w-10 justify-center !px-0`}>
                    {zoom ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
                  </button>
                  <button type="button" data-tool="turn-left" aria-label={tx(`Turn the ${noun} left`)} onClick={() => step(-1)} className={`${tool} w-10 justify-center !px-0`}><ChevronLeft className="h-5 w-5" /></button>
                  <button type="button" data-tool="turn-right" aria-label={tx(`Turn the ${noun} right`)} onClick={() => step(1)} className={`${tool} w-10 justify-center !px-0`}><ChevronRight className="h-5 w-5" /></button>
                </div>
              </div>
            </div>

            {picks.length > 0 && (
              <button type="button" onClick={() => listRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' })} className="flex h-11 w-full items-center justify-between border-t border-white/10 bg-[rgba(var(--brand-rgb),0.18)] px-3 text-left lg:hidden">
                <span className={`${heading} text-lg text-white`}>{tx('Your parts request')}</span>
                <span className="flex items-center gap-1.5 text-xs font-bold text-white">{picks.length} {tx(picks.length === 1 ? 'part' : 'parts')} <ChevronDown className="h-4 w-4" /></span>
              </button>
            )}
          </div>

          <div className="grid gap-4">
            {/* What was tapped */}
            <div className={`${radius} border border-white/10 bg-[var(--bg)] p-3 sm:p-4 md:p-5 lg:min-h-[188px]`}>
              {active ? (
                <motion.div key={active.key} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="flex flex-col">
                  <p className={`${heading} hidden text-3xl text-white lg:block`}>{tx(active.label)}</p>
                  <p className="order-2 mt-3 text-sm leading-relaxed text-white/80 lg:order-none lg:mt-2">{tx(active.tip)}</p>
                  {activePicked ? (
                    <div className="order-1 flex items-center gap-3 lg:order-none lg:mt-4">
                      <span className={`${radius} flex h-12 flex-1 items-center justify-center gap-2 border border-[var(--brand)] text-sm font-bold text-white`}>
                        <Check className="h-4 w-4 text-[var(--mark)]" strokeWidth={3} />
                        {tx('On your list')}
                      </span>
                      <button type="button" onClick={() => partsRequest.remove(active.key)} className="h-12 px-3 text-sm font-semibold text-white/70 underline-offset-4 hover:text-white hover:underline">{tx('Remove')}</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => partsRequest.add({ key: active.key, label: active.label })} className={`${brandButton} order-1 h-12 w-full text-sm lg:order-none lg:mt-4`}>
                      <Plus className="h-4 w-4" strokeWidth={3} />
                      {tx('Add to my request')}
                    </button>
                  )}
                </motion.div>
              ) : (
                <>
                  <p className={`${heading} text-2xl text-white md:text-3xl`}>{tx('Tap any part')}</p>
                  <p className="mt-2 text-sm leading-relaxed text-white/75">{tx(`Not sure what it’s called? Tap it on the ${noun} and you’ll see the name and what to tell the ${data.defaultVehicle === 'car' ? 'shop' : 'yard'}.`)}</p>
                </>
              )}
            </div>

            {/* Request */}
            <div ref={listRef} className={`${radius} border border-white/10 bg-[var(--bg)] p-4 md:p-5`}>
              <div className="flex items-baseline justify-between gap-3">
                <p className={`${heading} text-xl text-white`}>{tx('Your parts request')}</p>
                {picks.length > 0 && (
                  <button type="button" onClick={() => partsRequest.clear()} className="flex items-center gap-1.5 py-1 text-xs font-semibold text-white/60 hover:text-white">
                    <RotateCcw className="h-3.5 w-3.5" /> {tx('Clear')}
                  </button>
                )}
              </div>
              <p className="mt-1 text-sm text-white/70" aria-live="polite">
                {picks.length === 0 ? tx('No parts selected yet') : `${picks.length} ${tx(picks.length === 1 ? 'part' : 'parts')}`}
              </p>
              {picks.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {picks.map((item) => (
                    <motion.li key={item.key} initial={still ? false : { opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} className={`${radius} flex max-w-full items-center border-l-2 border-[var(--brand)] bg-white/[0.07]`}>
                      <button type="button" onClick={() => jumpTo(item.key)} className="min-w-0 truncate py-2.5 pl-3 text-left text-[13px] font-semibold text-white">{tx(item.label)}</button>
                      <button type="button" aria-label={`${tx('Remove')} ${tx(item.label)}`} onClick={() => partsRequest.remove(item.key)} className="flex h-10 w-10 shrink-0 items-center justify-center text-white/60 hover:text-white"><X className="h-4 w-4" /></button>
                    </motion.li>
                  ))}
                </ul>
              )}

              {profile.partsExplorer?.defaultVehicle === 'car' && (
                <button type="button" onClick={() => { partsRequest.add({ key: 'engine-inquiry', label: 'Engine' }); setView('hood') }} className={`${radius} mt-3 flex h-11 w-full items-center justify-center border border-white/20 text-sm font-bold text-white hover:border-[var(--brand)]`}>
                  {tx('Ask about an engine')}
                </button>
              )}

              <form onSubmit={addTyped} className="mt-3 flex gap-2">
                <input value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={tx('Can’t find it? Type the part')} aria-label={tx('Type a part')} className={field} />
                <button type="submit" aria-label={tx('Add typed part')} disabled={!typed.trim()} className={`${radius} flex h-11 w-11 shrink-0 items-center justify-center border border-white/20 text-white transition enabled:hover:border-white/60 disabled:opacity-40`}><Plus className="h-4 w-4" /></button>
              </form>

              <div className="mt-2 grid grid-cols-3 gap-2">
                <select value={details.year} onChange={(event) => setDetails({ ...details, year: event.target.value })} aria-label={tx('Vehicle year')} className={`${field} appearance-none`}>
                  <option value="">{tx('Year')}</option>
                  {YEARS.map((year) => <option key={year} value={year}>{tx(year)}</option>)}
                </select>
                <input value={details.make} onChange={(event) => setDetails({ ...details, make: event.target.value })} list="parts-makes" placeholder={tx('Make')} aria-label={tx('Vehicle make')} className={field} />
                <input value={details.model} onChange={(event) => setDetails({ ...details, model: event.target.value })} placeholder={tx('Model')} aria-label={tx('Vehicle model')} className={field} />
                <datalist id="parts-makes">{MAKES.map((make) => <option key={make} value={make} />)}</datalist>
              </div>

              <button type="button" data-studio-send onClick={send} className={`${brandButton} mt-3 h-14 w-full text-base`}>
                {tx(data.cta)}
                <ArrowRight className="h-4 w-4" strokeWidth={3} />
              </button>
              <p className="mt-2.5 text-center text-xs text-white/60">{tx(data.note)}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
