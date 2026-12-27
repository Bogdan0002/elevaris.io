'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, ArrowRight, Check, ChevronDown, Phone, Plus, Power, RotateCcw, X, ZoomOut } from 'lucide-react'
import {
  HOOD_SCENE, REGION_ORDER, SYMPTOM_VIEWS, TRUCK_SCENE, WARNING_LIGHTS, lightById, regionById, regionsIn,
  type LightMode, type RegionId, type Symptom, type SymptomView, type WarningLight, type SymptomRegion, type SymptomTarget,
} from '@/lib/previews/specialty/symptom-map'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { concernText, concernsRequest, groupConcerns, onSymptomExplorer, openSymptomExplorer, optionFor, useConcerns, type Concern } from './concerns-store'
import { InstrumentCluster, LampSymbol } from './InstrumentCluster'
import { CarScene, HoodScene, TruckScene } from './SymptomStage'
import { Kicker, Reveal, Title, brandButton, radius, scrollToQuote, useHeading, useSpecialty } from './shared'
import { useLocale } from './locale'
import { useShopVehicle } from './shop-vehicle-store'

const FIRST_HINTS: RegionId[] = ['engine', 'front-brakes', 'cooling', 'suspension', 'cabin', 'dashboard', 'rear-brakes', 'electrical', 'transmission', 'exhaust']
const VIEW_TITLES: Record<SymptomView, string> = { outside: 'Tap where it happens', xray: 'Look inside', hood: 'Under the hood', dash: 'Which light is on?' }

export function SymptomExplorer({ regions, target, embedded }: { regions?: SymptomRegion[]; target?: SymptomTarget; embedded?: boolean }) {
  const { config, profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const shopVehicle = useShopVehicle()
  const car = Boolean(config.site?.shopStudio) && shopVehicle === 'car'
  const heading = useHeading()
  const still = Boolean(useReducedMotion())
  const data = profile.symptomExplorer
  const phone = config.business.phone
  const concerns = useConcerns()

  const [view, setView] = useState<SymptomView>('outside')
  const [regionId, setRegionId] = useState<RegionId | null>(null)
  const [lightId, setLightId] = useState<string | null>(null)
  const [mode, setMode] = useState<LightMode>('steady')
  const [ask, setAsk] = useState<{ prompt: string; among: RegionId[] } | null>(null)
  const [start, setStart] = useState(0)
  const [near, setNear] = useState(false)
  const [typed, setTyped] = useState('')
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const findRegion = (id?: RegionId | null) => regions ? regions.find(item => item.id === id) : regionById(id)
  const order = regions?.map(item => item.id) || REGION_ORDER
  const region = findRegion(regionId)
  const light = lightById(lightId)
  const pickedRegions = order.filter((id) => concerns.some((item) => item.target?.region === id || (id === 'dashboard' && item.target?.light)))
  const pickedLights = WARNING_LIGHTS.filter((item) => concerns.some((concern) => concern.id === `light:${item.id}`)).map((item) => item.id)
  const groups = groupConcerns(concerns)

  // Load the pictures shortly before the section is reached, then the rest so every change is instant.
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
      ;[TRUCK_SCENE.xrayLit, TRUCK_SCENE.lit, HOOD_SCENE.image, HOOD_SCENE.lit].forEach((src) => { new Image().src = src })
    }, 600)
    return () => window.clearTimeout(timer)
  }, [near])

  const openLight = (id: string | null) => {
    setLightId(id)
    const kept = concerns.find((item) => item.id === `light:${id}`)
    setMode(kept?.mode || 'steady')
  }
  const show = (next: SymptomView) => {
    if (next === 'dash' && view !== 'dash') setStart((value) => value + 1)
    setView(next)
    setAsk(null)
    if (regions ? next === 'dash' || (next === 'hood' && !region?.hood) : !regionsIn(next).some((item) => item.id === regionId)) setRegionId(null)
    if (car && next === 'xray') setView('outside')
  }

  const open = (target: SymptomTarget) => {
    setNear(true)
    show(target.view || 'outside')
    setRegionId(target.region || null)
    openLight(target.light || null)
    setAsk(target.prompt ? { prompt: target.prompt, among: target.among || [] } : null)
    const from = findRegion(target.region)
    const symptom = from?.symptoms.find((item) => item.id === target.symptom)
    if (from && symptom) concernsRequest.put({ id: `${from.id}:${symptom.id}`, area: from.label, label: symptom.short, option: from.option, target: { view: target.view, region: from.id, when: target.when } })
  }
  const latest = useRef(open)
  latest.current = open
  useEffect(() => onSymptomExplorer(next => latest.current(next)), [])
  useEffect(() => { if (target) latest.current(target) }, [target])

  if (!data) return null

  // On a phone the details sit under the picture, so bring both into view once they have rendered.
  const settle = () => {
    if (window.innerWidth >= 1024) return
    window.setTimeout(() => {
      const box = stageRef.current?.getBoundingClientRect()
      if (box && box.bottom > window.innerHeight - 260) stageRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
    }, 60)
  }
  const tapRegion = (id: RegionId) => {
    if (id === 'dashboard') {
      show('dash')
      settle()
      return
    }
    if (view === 'dash' || (regions ? view === 'hood' && !findRegion(id)?.hood : !regionsIn(view).some((item) => item.id === id))) setView(car ? 'outside' : 'xray')
    setRegionId((current) => (current === id && view !== 'dash' ? null : id))
    settle()
  }
  const tapLight = (id: string) => {
    openLight(lightId === id ? null : id)
    settle()
  }
  const toggleSymptom = (symptom: Symptom) => {
    if (!region) return
    const id = `${region.id}:${symptom.id}`
    if (concerns.some((item) => item.id === id)) concernsRequest.remove(id)
    else concernsRequest.put({ id, area: region.label, label: symptom.short, option: region.option, target: { view: view === 'dash' ? 'xray' : view, region: region.id } })
  }
  const putLight = (item: WarningLight, next: LightMode) => concernsRequest.put({
    id: `light:${item.id}`, area: 'Dashboard', label: item.short, option: 'light', target: { view: 'dash', light: item.id }, mode: item.modes ? next : undefined,
  })
  const pickMode = (next: LightMode) => {
    setMode(next)
    if (light && pickedLights.includes(light.id)) putLight(light, next)
  }
  const edit = (concern: Concern) => {
    const target = concern.target
    if (!target) return
    if (target.light) {
      if (view !== 'dash') show('dash')
      openLight(target.light)
    } else {
      setView(target.view || 'xray')
      setRegionId(target.region || null)
    }
    stageRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
  }
  const addTyped = (event: FormEvent) => {
    event.preventDefault()
    concernsRequest.putText(typed)
    setTyped('')
  }
  const send = () => {
    if (typed.trim()) concernsRequest.putText(typed)
    const several = typed.trim() ? [...concerns, { id: 'typed', area: '', label: '', option: 'unsure' }] : concerns
    setTyped('')
    const when = [...new Set(concerns.map(item => item.target?.when).filter(Boolean))].join(', ')
    requestQuote(regions ? data.option : optionFor(several, data.severalOption, data.option), undefined, undefined, when ? { when } : undefined)
    // The form grows once the concerns are in it, so line it up again.
    window.setTimeout(scrollToQuote, 700)
  }

  const starters = !region && !ask && view !== 'dash' && !concerns.length ? profile.quickMatch.items.filter((item) => item.symptoms) : []
  const truck = view === 'outside' || view === 'xray'
  const views = car ? SYMPTOM_VIEWS.filter((item) => item.id !== 'xray') : SYMPTOM_VIEWS
  const hints = ask ? ask.among : regions ? order : FIRST_HINTS
  const title = view === 'dash' ? tx(light?.label || VIEW_TITLES.dash) : tx(region?.label || ask?.prompt || VIEW_TITLES[view])
  const warnings = region ? Array.from(new Set(region.symptoms.filter((item) => item.stop && concerns.some((concern) => concern.id === `${region.id}:${item.id}`)).map((item) => item.stop!))) : []
  const layer = 'absolute inset-0 flex items-center justify-center transition-[opacity,transform,visibility] duration-700 ease-out motion-reduce:transition-none'
  const count = `${concerns.length} ${tx(concerns.length === 1 ? 'concern' : 'concerns')}`

  return (
    <section ref={sectionRef} id="symptom-explorer" className={`relative scroll-mt-[calc(var(--preview-bar,0px)+2.25rem)] overflow-hidden bg-[var(--surface)] ${embedded ? 'py-8 md:py-10' : 'py-14 md:py-20'}`}>
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-5 md:mb-7">
          <Kicker>{tx(data.kicker)}</Kicker>
          <div className="gap-8 lg:flex lg:items-end lg:justify-between">
            <Title parts={[tx(data.title[0]), tx(data.title[1])]} />
            <p className="mt-3 max-w-sm text-white/75 lg:mt-0 lg:pb-1">{tx(data.intro)}</p>
          </div>
        </Reveal>

        <div className="grid items-start gap-4 lg:grid-cols-[1.7fr_1fr]">
          {/* Stage */}
          <div ref={stageRef} id="symptom-stage" className={`${radius} -mx-4 scroll-mt-[calc(var(--preview-bar,0px)+5.25rem)] overflow-hidden border-y border-white/10 bg-[#0a0f1e] sm:mx-0 sm:border-x md:scroll-mt-[calc(var(--preview-bar,0px)+6.5rem)]`}>
            <div className={`grid ${car ? 'grid-cols-3' : 'grid-cols-4'} border-b border-white/10 bg-[var(--bg)]`} role="group" aria-label={tx('View')}>
              {views.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-view={item.id}
                  aria-pressed={view === item.id}
                  onClick={() => { show(item.id); settle() }}
                  className={`relative h-12 px-1 text-[13px] font-bold transition sm:text-sm ${view === item.id ? 'bg-white/[0.07] text-white' : 'text-white/65 hover:text-white'}`}
                >
                  <span className="sm:hidden">{tx(item.short)}</span>
                  <span className="hidden sm:inline">{tx(item.label)}</span>
                  {view === item.id && <motion.span layoutId="symptom-tab" transition={{ duration: still ? 0 : 0.3 }} className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--brand)]" />}
                </button>
              ))}
            </div>

            <div className="relative h-[clamp(228px,calc(100svh-430px),300px)] overflow-hidden sm:h-[430px] lg:h-[clamp(340px,calc(100vh-400px),540px)]">
              {near && (
                <>
                  <div className={`${layer} ${truck ? '' : 'pointer-events-none invisible opacity-0'} ${view === 'hood' ? '[transform:scale(1.9)_translate(14%,4%)]' : view === 'dash' ? '[transform:scale(2.3)_translate(4%,20%)]' : ''}`} aria-hidden={!truck}>
                    {car
                      ? <CarScene regions={regions || []} active={truck ? regionId : null} picked={pickedRegions} hints={hints} enabled={truck} onTap={tapRegion} />
                      : <TruckScene regions={regions} xray={view === 'xray'} active={truck ? regionId : null} picked={pickedRegions} hints={hints} enabled={truck} still={still} onTap={tapRegion} />}
                  </div>
                  <div className={`${layer} ${view === 'hood' ? '' : 'pointer-events-none invisible scale-90 opacity-0'}`} aria-hidden={view !== 'hood'}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={HOOD_SCENE.image} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-xl" />
                    <div className="relative h-full w-full"><HoodScene regions={regions?.filter(item => item.hood)} active={view === 'hood' ? regionId : null} picked={pickedRegions} hints enabled={view === 'hood'} onTap={tapRegion} /></div>
                  </div>
                  <div className={`${layer} ${view === 'dash' ? '' : 'pointer-events-none invisible scale-75 opacity-0'}`} aria-hidden={view !== 'dash'}>
                    <div className="h-full w-full px-1 pb-1 pt-1 sm:p-3"><InstrumentCluster active={lightId} mode={mode} picked={pickedLights} start={start} still={still} disabled={view !== 'dash'} onTap={tapLight} /></div>
                  </div>
                </>
              )}

              {view !== 'dash' && (
                <p key={title} className={`${heading} pointer-events-none absolute left-3 top-3 max-w-[70%] text-[1.65rem] text-white [text-shadow:0_1px_10px_#050912] sm:left-5 sm:top-4 sm:text-4xl`} aria-live="polite">{title}</p>
              )}
              {view !== 'dash' && region && (
                <button type="button" onClick={() => setRegionId(null)} className={`${radius} absolute bottom-3 right-3 flex h-11 items-center gap-1.5 border border-white/25 bg-[rgba(var(--bg-rgb),0.85)] px-3 text-xs font-bold text-white transition hover:border-white/60 sm:bottom-4 sm:right-4`}>
                  <ZoomOut className="h-4 w-4" /> {tx('See it all')}
                </button>
              )}
            </div>

            {/* The same places as words, for anyone who would rather read than tap. */}
            <div className="flex gap-1.5 overflow-x-auto border-t border-white/10 bg-[var(--bg)] p-2 [scrollbar-width:none] lg:flex-wrap [&::-webkit-scrollbar]:hidden" role="group" aria-label={view === 'dash' ? tx('Warning lights by name') : tx('Vehicle areas by name')}>
              {view === 'dash' ? (
                <>
                  <button type="button" onClick={() => { openLight(null); setStart((value) => value + 1) }} className={`${radius} flex h-10 shrink-0 items-center gap-1.5 border border-white/20 px-3 text-[13px] font-semibold text-white transition hover:border-white/60`}>
                    <Power className="h-4 w-4 text-[var(--mark)]" /> {tx('Turn the key')}
                  </button>
                  {WARNING_LIGHTS.map((item) => <Chip key={item.id} id={`light:${item.id}`} on={lightId === item.id} kept={pickedLights.includes(item.id)} label={tx(item.label)} onClick={() => tapLight(item.id)} />)}
                </>
              ) : order.map((id) => {
                const item = findRegion(id)!
                return <Chip key={id} id={`region:${id}`} on={regionId === id} kept={pickedRegions.includes(id)} label={tx(item.label)} onClick={() => tapRegion(id)} />
              })}
            </div>

            {concerns.length > 0 && (
              <button type="button" onClick={() => listRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' })} className="flex h-11 w-full items-center justify-between border-t border-white/10 bg-[rgba(var(--brand-rgb),0.3)] px-3 text-left lg:hidden">
                <span className={`${heading} text-lg text-white`}>{tx('Your vehicle concerns')}</span>
                <span className="flex items-center gap-1.5 text-xs font-bold text-white">{count} <ChevronDown className="h-4 w-4" /></span>
              </button>
            )}
          </div>

          {/* What was tapped */}
          <div data-detail className={`${radius} border border-white/10 bg-[var(--bg)] p-4 md:p-5 lg:row-span-2`}>
            {view === 'dash' ? (
              light ? (
                <motion.div key={light.id} initial={still ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }}>
                  <div className="flex items-center gap-3">
                    <svg viewBox="0 0 64 64" aria-hidden className={`h-12 w-12 shrink-0 ${light.color === 'red' ? 'text-[#FF4438]' : 'text-[#FFB11F]'}`}><LampSymbol id={light.id} /></svg>
                    <p className={`${heading} text-3xl text-white`}>{tx(light.label)}</p>
                  </div>
                  <p className="mt-3 text-[15px] leading-relaxed text-white/85">{tx(regions ? (car ? 'Tell us when this light came on. A mechanic needs to inspect the car to find the cause.' : 'Tell us when this light came on. A mechanic needs to inspect the truck to find the cause.') : light.means)}</p>
                  {light.modes && (
                    <div className="mt-4">
                      <p className="mb-2 text-sm font-semibold text-white/75">{tx('Is it steady or flashing?')}</p>
                      <div className={`${radius} grid grid-cols-2 overflow-hidden border border-white/20`} role="group" aria-label={tx('Steady or flashing')}>
                        {(['steady', 'flashing'] as LightMode[]).map((item) => (
                          <button key={item} type="button" aria-pressed={mode === item} onClick={() => pickMode(item)} className={`h-11 text-sm font-bold capitalize transition ${mode === item ? 'bg-[var(--accent)] text-[var(--bg)]' : 'text-white/80 hover:text-white'}`}>{tx(item)}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  <Safety text={light.modes ? light.modes[mode]! : light.stop!} urgent={light.color === 'red' || (light.id === 'check-engine' && mode === 'flashing')} />
                  {pickedLights.includes(light.id) ? (
                    <div className="mt-4 flex items-center gap-2">
                      <span className={`${radius} flex h-12 flex-1 items-center justify-center gap-2 border border-[var(--brand)] text-sm font-bold text-white`}><Check className="h-4 w-4 text-[var(--mark)]" strokeWidth={3} /> {tx('On your request')}</span>
                      <button type="button" onClick={() => concernsRequest.remove(`light:${light.id}`)} className="h-12 px-3 text-sm font-semibold text-white/75 underline-offset-4 hover:text-white hover:underline">{tx('Remove')}</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => putLight(light, mode)} className={`${brandButton} mt-4 h-12 w-full text-sm`}><Plus className="h-4 w-4" strokeWidth={3} /> {tx('Add to my repair request')}</button>
                  )}
                  <Tip text={light.share} />
                </motion.div>
              ) : (
                <Empty heading={heading} title={tx('Tap the light you see')} text={tx('Match it to your own dashboard. You’ll see what it’s called, what it means and what to tell the shop.')} />
              )
            ) : region ? (
              <motion.div key={region.id} initial={still ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }}>
                <p className={`${heading} text-3xl text-white`}>{tx(region.label)}</p>
                <p className="mt-1 text-sm text-white/75">{tx(`Pick everything that sounds like your ${car || !regions ? 'car' : 'truck'}.`)}</p>
                <ul className="mt-3 grid gap-2">
                  {region.symptoms.map((item) => {
                    const on = concerns.some((concern) => concern.id === `${region.id}:${item.id}`)
                    return (
                      <li key={item.id}>
                        <button type="button" data-symptom={item.id} aria-pressed={on} onClick={() => toggleSymptom(item)} className={`${radius} flex min-h-12 w-full items-center gap-3 border px-3 py-2.5 text-left text-[15px] font-semibold leading-snug text-white transition ${on ? 'border-[var(--mark)] bg-[rgba(var(--brand-rgb),0.28)]' : 'border-white/15 bg-white/[0.03] hover:border-white/45'}`}>
                          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] border-2 transition ${on ? 'border-[var(--brand)] bg-[var(--brand)]' : 'border-white/40'}`}>{on && <Check className="h-4 w-4" strokeWidth={3.5} />}</span>
                          {tx(item.label)}
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {warnings.map((text) => <Safety key={text} text={text} urgent />)}
                <Tip text={region.tip} />
              </motion.div>
            ) : (
              <Empty heading={heading} title={tx(ask?.prompt || 'Tap where the problem is')} text={tx(ask ? 'Tap one of the glowing spots. If you can’t tell, describe the sound in your own words below.' : view === 'outside' ? (car ? 'Tap the hood, a wheel, the glass or the dash.' : 'Tap the hood, a wheel, the grille or the glass. Try X-ray to see what’s inside.') : 'Tap any part. You’ll see what people usually notice there, in plain words.')} />
            )}
            {starters.length > 0 && (
              <div className="mt-5 hidden border-t border-white/10 pt-4 lg:block">
                <p className="text-sm font-bold text-white">{tx('Or start with what you noticed')}</p>
                <ul className="mt-2 grid gap-2">
                  {starters.map((item) => (
                    <li key={item.id}>
                      <button type="button" onClick={() => openSymptomExplorer(item.symptoms)} className={`${radius} group flex min-h-12 w-full items-center justify-between gap-3 border border-white/15 bg-white/[0.03] px-3 py-2.5 text-left text-[15px] font-semibold leading-snug text-white transition hover:border-white/45`}>
                        {tx(item.problem)}
                        <ArrowRight className="h-4 w-4 shrink-0 text-[var(--mark)] transition group-hover:translate-x-1" strokeWidth={3} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Request */}
          <div ref={listRef} data-concerns className={`${radius} border border-white/10 bg-[var(--bg)] p-4 md:p-5`}>
            <div className="flex items-baseline justify-between gap-3">
              <p className={`${heading} text-2xl text-white`}>{tx('Your vehicle concerns')}</p>
              {concerns.length > 0 && (
                <button type="button" onClick={() => concernsRequest.clear()} className="flex items-center gap-1.5 py-1 text-xs font-semibold text-white/70 hover:text-white"><RotateCcw className="h-3.5 w-3.5" /> {tx('Clear')}</button>
              )}
            </div>
            <p className="sr-only" aria-live="polite">{count}</p>
            {groups.length > 0 ? (
              <dl className="mt-2 divide-y divide-white/10">
                {groups.map((group) => (
                  <div key={group.area} className="grid gap-1.5 py-2.5 sm:grid-cols-[150px_1fr] sm:items-center sm:gap-3">
                    <dt className="text-sm font-semibold text-white/70">{tx(group.area)}</dt>
                    <dd className="flex flex-wrap gap-1.5">
                      {group.items.map((item) => (
                        <motion.span key={item.id} initial={still ? false : { opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className={`${radius} flex max-w-full items-center bg-[rgba(var(--brand-rgb),0.24)]`}>
                          {item.target
                            ? <button type="button" onClick={() => edit(item)} aria-label={`${tx('Edit')} ${tx(item.label)}`} className="min-w-0 py-2 pl-3 text-left text-sm font-semibold text-white hover:underline">{item.mode ? `${tx(item.label)} (${tx(item.mode)})` : tx(concernText(item))}</button>
                            : <span className="min-w-0 break-words py-2 pl-3 text-sm font-semibold text-white">{item.label}</span>}
                          <button type="button" aria-label={`${tx('Remove')} ${tx(item.label)}`} onClick={() => concernsRequest.remove(item.id)} className="flex h-10 w-10 shrink-0 items-center justify-center text-white/70 hover:text-white"><X className="h-4 w-4" /></button>
                        </motion.span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-1 text-sm text-white/75">{tx('Nothing added yet. Everything you pick shows up here.')}</p>
            )}

            <form onSubmit={addTyped} className="mt-3 flex gap-2">
              <input value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={tx('Can’t find it? Tell us in your own words')} aria-label={tx('Describe the problem in your own words')} className={`${radius} h-12 w-full min-w-0 border border-white/20 bg-black/30 px-3 text-[15px] text-white placeholder:text-white/60 outline-none transition focus:border-[var(--mark)]`} />
              <button type="submit" aria-label={tx('Add your description')} disabled={!typed.trim()} className={`${radius} flex h-12 w-12 shrink-0 items-center justify-center border border-white/25 text-white transition enabled:hover:border-white/60 disabled:opacity-40`}><Plus className="h-5 w-5" /></button>
            </form>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button type="button" data-studio-send onClick={send} className={`${brandButton} h-14 w-full shrink-0 text-base sm:w-auto sm:flex-1`}>{tx(data.cta)} <ArrowRight className="h-4 w-4" strokeWidth={3} /></button>
              {phone && <a href={`tel:${formatPhoneLink(phone)}`} className={`${radius} flex h-14 items-center justify-center gap-2 border border-white/25 px-5 text-sm font-bold text-white transition hover:border-white/60`}><Phone className="h-4 w-4" /> {formatPhoneDisplay(phone)}</a>}
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-white/65">{tx(data.note)}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function Chip({ id, on, kept, label, onClick }: { id: string; on: boolean; kept: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" data-chip={id} aria-pressed={on} onClick={onClick} className={`${radius} flex h-10 shrink-0 items-center gap-1.5 px-3 text-[13px] font-semibold transition ${on ? 'bg-[var(--accent)] text-[var(--bg)]' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}>
      {kept && <Check className={`h-3.5 w-3.5 ${on ? '' : 'text-[var(--mark)]'}`} strokeWidth={3.5} />}
      {label}
    </button>
  )
}

function Safety({ text, urgent }: { text: string; urgent: boolean }) {
  const { tx } = useLocale()
  return (
    <div role="note" className={`${radius} mt-4 flex gap-3 border p-3 ${urgent ? 'border-[#FF6A5F]/60 bg-[#FF4438]/15' : 'border-[#FFB11F]/40 bg-[#FFB11F]/10'}`}>
      <AlertTriangle className={`mt-0.5 h-5 w-5 shrink-0 ${urgent ? 'text-[#FF8379]' : 'text-[#FFB11F]'}`} />
      <p className="text-sm font-semibold leading-relaxed text-white">{tx(text)}</p>
    </div>
  )
}

function Tip({ text }: { text: string }) {
  const { tx } = useLocale()
  return (
    <div className="mt-4 border-t border-white/10 pt-3">
      <p className="text-sm font-bold text-white">{tx('What helps the mechanic')}</p>
      <p className="mt-1 text-sm leading-relaxed text-white/75">{tx(text)}</p>
    </div>
  )
}

function Empty({ heading, title, text }: { heading: string; title: string; text: string }) {
  return (
    <>
      <p className={`${heading} text-3xl text-white`}>{title}</p>
      <p className="mt-2 text-[15px] leading-relaxed text-white/75">{text}</p>
    </>
  )
}
