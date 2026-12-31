'use client'

import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ArrowUpRight, BadgeCheck, Check, ChevronsLeftRight, FileText, Lightbulb, MapPin, MessageSquare, Phone, ShoppingCart, Star, Ticket, Truck } from 'lucide-react'
import { pexels } from '@/lib/previews/specialty/presentation'
import { formatPhoneDisplay, formatPhoneLink, formatSmsLink } from '@/lib/previews/helpers'
import type { AudioChoice, LightChoice, LookChoice } from '@/lib/previews/specialty/types'
import { Icon, Kicker, Reveal, Title, brandButton, ghostButton, radius, surface, useHeading, useShopLink, useSpecialty } from './shared'
import { openTarget, openTool } from './concerns-store'
import { useLocale } from './locale'
import { ProblemCards } from './ProblemCards'
import { CustomizeStage, HoldStage, StanceStage, showVehicle, type StanceMode, type WheelSize } from './Showroom'
import { explainTirePart, parseTireSize, type TireSizePart } from '@/lib/previews/specialty/tire-size'
import { TireSidewall } from './TireSidewall'

export function QuickMatch() {
  return useSpecialty().profile.quickMatch.layout === 'cards' ? <ProblemCards /> : <ProblemList />
}

function ProblemList() {
  const { profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const { quickMatch } = profile
  const [activeId, setActiveId] = useState(quickMatch.items[0].id)
  const active = quickMatch.items.find((item) => item.id === activeId) || quickMatch.items[0]

  return (
    <section className="relative bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>{quickMatch.kicker}</Kicker>
          <Title parts={quickMatch.title} />
          <p className="mt-4 text-white/60">{quickMatch.intro}</p>
        </Reveal>
        <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="grid content-start gap-2">
            {quickMatch.items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveId(item.id)}
                className={`${radius} flex items-center gap-4 border p-4 text-left transition ${item.id === active.id ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.1)]' : 'border-white/10 bg-[var(--surface)] hover:border-white/30'}`}
              >
                <span className={`${radius} flex h-11 w-11 shrink-0 items-center justify-center ${item.id === active.id ? 'bg-[var(--brand)] text-[var(--on-brand)]' : 'bg-white/5 text-[var(--mark)]'}`}>
                  <Icon name={item.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-bold text-white">{item.problem}</span>
                  <span className="block text-sm text-white/50">{item.detail}</span>
                </span>
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={active.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }} className={`${surface} overflow-hidden`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pexels(active.image, 1200)} alt="" loading="lazy" className="h-56 w-full object-cover md:h-72" />
              <div className="p-6 md:p-8">
                <p className={`${heading} text-2xl text-white md:text-3xl`}>{active.problem}</p>
                <p className="mt-3 leading-relaxed text-white/70">{active.answer}</p>
                <button type="button" onClick={() => openTarget(active) || requestQuote(active.option, active.problem)} className={`${brandButton} mt-6 h-12 px-6 text-xs`}>
                  {active.cta || profile.hero.primaryCta}
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}

export function EngineRequest() {
  const { config, profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.engineRequest
  const urgencyOptions = profile.quote.fields.find((field) => field.key === 'urgency')?.options || []
  const [equipmentIndex, setEquipmentIndex] = useState(0)
  const [problem, setProblem] = useState('')
  const [urgency, setUrgency] = useState('')
  const [model, setModel] = useState('')
  const [serial, setSerial] = useState('')
  if (!data) return null

  const equipment = data.equipment[equipmentIndex]
  const picked = data.problems.find((item) => item.label === problem)
  const phone = config.business.phone
  const rows: Array<[string, string, boolean]> = [
    ['Equipment', equipment.label, true],
    ['Problem', problem || 'Pick one', Boolean(problem)],
    ['Status', urgency || 'Pick one', Boolean(urgency)],
    ['Model', model.trim() || 'On the engine tag', Boolean(model.trim())],
    ['Serial', serial.trim() || 'If you can read it', Boolean(serial.trim())],
  ]
  const step = (label: string) => <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/45">{label}</p>
  const send = () =>
    requestQuote(picked?.option || 'repair', problem || undefined, undefined, {
      equipment: equipment.label,
      ...(urgency && { urgency }),
      ...(model.trim() && { model: model.trim() }),
      ...(serial.trim() && { serial: serial.trim() }),
    })

  return (
    <section id="engine-request" className="scroll-mt-20 bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>{data.kicker}</Kicker>
          <Title parts={data.title} />
          <p className="mt-4 text-white/60">{data.intro}</p>
        </Reveal>
        <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:gap-8">
          <div className="space-y-8">
            <div>
              {step('1 · What is the engine in?')}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {data.equipment.map((item, index) => {
                  const selected = index === equipmentIndex
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setEquipmentIndex(index)}
                      aria-pressed={selected}
                      className={`${radius} group relative h-36 overflow-hidden border text-left transition md:h-44 ${selected ? 'border-[var(--brand)] ring-2 ring-[var(--brand)]' : 'border-white/10 hover:border-white/40'}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={pexels(item.image, 600)} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${selected ? '' : 'opacity-70 grayscale-[40%]'}`} />
                      <span className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--on-brand)]">
                          <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 p-3">
                        <Icon name={item.icon} className="h-5 w-5 text-[var(--mark)]" />
                        <span className={`${heading} mt-1 block text-sm text-white md:text-base`}>{item.label}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              {step('2 · What do you need?')}
              <div className="grid gap-2 sm:grid-cols-2">
                {data.problems.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => setProblem(problem === item.label ? '' : item.label)}
                    aria-pressed={problem === item.label}
                    className={`${radius} flex items-center gap-3 border px-4 py-3 text-left text-sm font-bold transition ${problem === item.label ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.1)] text-white' : 'border-white/10 text-white/80 hover:border-white/30'}`}
                  >
                    <Icon name={item.icon} className="h-4 w-4 text-[var(--mark)]" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              {step('3 · Is the equipment down?')}
              <div className="flex flex-wrap gap-2">
                {urgencyOptions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setUrgency(urgency === item ? '' : item)}
                    aria-pressed={urgency === item}
                    className={`${radius} h-11 border px-4 text-xs font-bold transition ${urgency === item ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 text-white/75 hover:border-white/40'}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Reveal className="lg:sticky lg:top-28">
            <div className={`${radius} relative overflow-hidden border border-white/15 bg-[var(--surface)] shadow-2xl shadow-black/60`}>
              <div className="flex items-center justify-between bg-[var(--brand)] px-5 py-3 text-[var(--on-brand)]">
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em]">
                  <Ticket className="h-4 w-4" />
                  Engine request
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-70">{config.business.city}</span>
              </div>
              <dl className="px-5 pt-4">
                {rows.map(([label, value, done]) => (
                  <div key={label} className="flex items-start justify-between gap-4 border-b border-dashed border-white/15 py-3 text-sm">
                    <dt className="shrink-0 text-white/50">{label}</dt>
                    <dd className={`text-right font-bold ${done ? 'text-white' : 'text-white/35'}`}>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="space-y-3 px-5 pb-5 pt-4">
                <label className="block text-xs font-semibold text-white/55">
                  Engine model
                  <input value={model} onChange={(event) => setModel(event.target.value)} placeholder="e.g. N67, F5C" className={`${radius} mt-2 h-11 w-full border border-white/15 bg-black/40 px-3.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[var(--brand)]`} />
                </label>
                <label className="block text-xs font-semibold text-white/55">
                  Serial number <span className="text-white/35">(if known)</span>
                  <input value={serial} onChange={(event) => setSerial(event.target.value)} placeholder="From the engine tag" className={`${radius} mt-2 h-11 w-full border border-white/15 bg-black/40 px-3.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[var(--brand)]`} />
                </label>
                <button type="button" data-tool-send onClick={send} className={`${brandButton} h-12 w-full px-5 text-xs`}>
                  {data.cta}
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
                {phone && (
                  <a href={`tel:${formatPhoneLink(phone)}`} className="flex items-center justify-center gap-2 text-sm font-bold text-white/75 transition hover:text-white">
                    <Phone className="h-4 w-4 text-[var(--mark)]" />
                    Or call {formatPhoneDisplay(phone)}
                  </a>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function ExhaustRequest() {
  const { config, profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.exhaustRequest
  const [vehicleIndex, setVehicleIndex] = useState(0)
  const [problem, setProblem] = useState('')
  const [year, setYear] = useState('')
  const [model, setModel] = useState('')
  if (!data) return null

  const vehicle = data.vehicles[vehicleIndex]
  const picked = data.problems.find((item) => item.label === problem)
  const phone = config.business.phone
  const rows: Array<[string, string, boolean]> = [
    ['Vehicle', vehicle.label, true],
    ['Need', problem || 'Pick one', Boolean(problem)],
    ['Year', year.trim() || 'If you know it', Boolean(year.trim())],
    ['Model', model.trim() || 'If you know it', Boolean(model.trim())],
  ]
  const step = (label: string) => <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/45">{label}</p>
  const send = () =>
    requestQuote(picked?.option || 'estimate', problem || undefined, undefined, {
      vehicle: vehicle.label,
      ...(year.trim() && { year: year.trim() }),
      ...(model.trim() && { model: model.trim() }),
    })

  return (
    <section id="exhaust-request" className="scroll-mt-20 bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>{data.kicker}</Kicker>
          <Title parts={data.title} />
          <p className="mt-4 text-white/60">{data.intro}</p>
        </Reveal>
        <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:gap-8">
          <div className="space-y-8">
            <div>
              {step('1 · What are you driving?')}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {data.vehicles.map((item, index) => {
                  const selected = index === vehicleIndex
                  return (
                    <button key={item.label} type="button" onClick={() => setVehicleIndex(index)} aria-pressed={selected} className={`${radius} group relative h-36 overflow-hidden border text-left transition md:h-44 ${selected ? 'border-[var(--brand)] ring-2 ring-[var(--brand)]' : 'border-white/10 hover:border-white/40'}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={pexels(item.image, 600)} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${selected ? '' : 'opacity-70 grayscale-[40%]'}`} />
                      <span className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--on-brand)]">
                          <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 p-3">
                        <Icon name={item.icon} className="h-5 w-5 text-[var(--mark)]" />
                        <span className={`${heading} mt-1 block text-lg text-white`}>{item.label}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              {step('2 · What do you need?')}
              <div className="grid gap-2 sm:grid-cols-2">
                {data.problems.map((item) => (
                  <button key={item.label} type="button" onClick={() => setProblem(problem === item.label ? '' : item.label)} aria-pressed={problem === item.label} className={`${radius} flex items-center gap-3 border px-4 py-3 text-left text-sm font-bold transition ${problem === item.label ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.1)] text-white' : 'border-white/10 text-white/80 hover:border-white/30'}`}>
                    <Icon name={item.icon} className="h-4 w-4 text-[var(--mark)]" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <Reveal className="lg:sticky lg:top-28">
            <div className={`${radius} relative overflow-hidden border border-white/15 bg-[var(--surface)] shadow-2xl shadow-black/60`}>
              <div className="flex items-center justify-between bg-[var(--brand)] px-5 py-3 text-[var(--on-brand)]">
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em]">
                  <Ticket className="h-4 w-4" />
                  Exhaust request
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-70">{config.business.city}</span>
              </div>
              <dl className="px-5 pt-4">
                {rows.map(([label, value, done]) => (
                  <div key={label} className="flex items-start justify-between gap-4 border-b border-dashed border-white/15 py-3 text-sm">
                    <dt className="shrink-0 text-white/50">{label}</dt>
                    <dd className={`text-right font-bold ${done ? 'text-white' : 'text-white/35'}`}>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="space-y-3 px-5 pb-5 pt-4">
                <label className="block text-xs font-semibold text-white/55">
                  Year
                  <input value={year} onChange={(event) => setYear(event.target.value)} placeholder="e.g. 2016" className={`${radius} mt-2 h-11 w-full border border-white/15 bg-black/40 px-3.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[var(--brand)]`} />
                </label>
                <label className="block text-xs font-semibold text-white/55">
                  Model
                  <input value={model} onChange={(event) => setModel(event.target.value)} placeholder="e.g. Silverado" className={`${radius} mt-2 h-11 w-full border border-white/15 bg-black/40 px-3.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[var(--brand)]`} />
                </label>
                <button type="button" data-tool-send onClick={send} className={`${brandButton} h-12 w-full px-5 text-xs`}>
                  {data.cta}
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
                {phone && (
                  <a href={`tel:${formatPhoneLink(phone)}`} className="flex items-center justify-center gap-2 text-sm font-bold text-white/75 transition hover:text-white">
                    <Phone className="h-4 w-4 text-[var(--mark)]" />
                    Or call {formatPhoneDisplay(phone)}
                  </a>
                )}
                {phone && profile.hero.textCta && (
                  <a href={`sms:${formatSmsLink(phone)}`} className="flex items-center justify-center gap-2 text-sm font-bold text-white/75 transition hover:text-white">
                    <MessageSquare className="h-4 w-4 text-[var(--mark)]" />
                    Or text {formatPhoneDisplay(phone)}
                  </a>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function TireSize() {
  const { config, profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const shop = useShopLink()
  const data = profile.tireSize
  const [active, setActive] = useState<TireSizePart>('width')
  const [typed, setTyped] = useState('')
  const [exampleIndex, setExampleIndex] = useState(0)
  if (!data) return null

  const examples = data.examples || []
  const example = parseTireSize(examples[exampleIndex]?.size || data.example)!
  const mine = typed.trim() ? parseTireSize(typed) : null
  const size = mine || example
  const part = active === 'load' || active === 'speed' ? (size.load && size.speed ? active : 'rim') : active === 'type' && !size.type ? 'width' : active
  const info = explainTirePart(part, size)
  const order: TireSizePart[] = [...(size.type ? (['type'] as TireSizePart[]) : []), 'width', 'ratio', 'construction', 'rim', ...(size.load && size.speed ? (['load', 'speed'] as TireSizePart[]) : [])]
  const brands = config.shop?.brands || []
  const pickExample = (index: number) => {
    setExampleIndex(index)
    setTyped('')
    setActive(parseTireSize(examples[index].size)?.type ? 'type' : 'width')
  }

  return (
    <section id="tire-size" className="scroll-mt-20 bg-[var(--surface)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>{data.kicker}</Kicker>
          <Title parts={data.title} />
          <p className="mt-4 text-white/60">{data.intro}</p>
        </Reveal>
        <div className="grid items-center gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
          <Reveal className="relative mx-auto w-full max-w-[460px]">
            {examples.length > 1 && (
              <div className={`${radius} relative z-10 mx-auto mb-4 flex w-fit border border-white/15 bg-[var(--bg)] p-1`}>
                {examples.map((item, index) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => pickExample(index)}
                    className={`${radius} px-3 py-1.5 text-xs font-bold transition ${!mine && index === exampleIndex ? 'bg-[var(--brand)] text-[var(--on-brand)]' : 'text-white/60 hover:text-white'}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
            <div className="absolute inset-6 rounded-full bg-[rgba(var(--brand-rgb),0.18)] blur-3xl" />
            <TireSidewall size={size} active={part} onSelect={setActive} className="relative w-full drop-shadow-[0_30px_40px_rgba(0,0,0,0.6)]" />
          </Reveal>
          <div>
            <div className="flex flex-wrap gap-1.5">
              {order.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setActive(item)}
                  className={`${radius} border px-3 py-2 text-xs font-bold transition ${item === part ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 text-white/70 hover:border-white/40'}`}
                >
                  {explainTirePart(item, size).label}
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={`${part}-${size.text}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} className={`${radius} mt-4 border border-white/10 bg-[var(--bg)] p-6`}>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--mark)]">{info.label}</p>
                <p className={`${heading} mt-2 text-4xl text-white md:text-5xl`}>{info.value}</p>
                <p className="mt-3 text-sm leading-relaxed text-white/70">{info.text}</p>
              </motion.div>
            </AnimatePresence>
            <div className={`${radius} mt-4 border border-white/10 bg-[var(--bg)] p-5`}>
              <label htmlFor="tire-size-input" className="text-xs font-bold uppercase tracking-[0.2em] text-white/45">
                Know your size? Type it in
              </label>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  id="tire-size-input"
                  value={typed}
                  onChange={(event) => setTyped(event.target.value.toUpperCase())}
                  placeholder={`e.g. ${example.text.split(' ')[0]}`}
                  className={`${radius} h-12 flex-1 border bg-black/40 px-4 font-mono text-sm text-white outline-none transition placeholder:text-white/35 ${typed && !mine ? 'border-rose-400/60' : 'border-white/15 focus:border-[var(--brand)]'}`}
                />
                <button type="button" onClick={() => requestQuote(data.option, undefined, undefined, mine ? { size: mine.text } : undefined)} className={`${brandButton} h-12 px-5 text-xs`}>
                  {mine ? `Quote ${mine.text.split(' ')[0]}` : 'Get a tire quote'}
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
              </div>
              <p className="mt-2 text-xs text-white/45">
                {typed && !mine ? 'That doesn’t look like a full size yet. It reads like 225/65R17.' : 'Not sure? Year, make and model are enough. We look up the size for you.'}
              </p>
            </div>
            {(brands.length > 0 || shop.url) && (
              <div className="mt-6">
                {brands.length > 0 && (
                  <>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/45">Brands you can shop</p>
                    <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                      {brands.map((brand) => (
                        <span key={brand} className={`${heading} text-lg text-white/70`}>
                          {brand}
                        </span>
                      ))}
                    </div>
                  </>
                )}
                {shop.url && (
                  <a href={shop.url} target="_blank" rel="noopener noreferrer" className={`${ghostButton} mt-5 h-12 px-6 text-xs`}>
                    <ShoppingCart className="h-4 w-4" />
                    {shop.label}
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export function Stance() {
  const { config, profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.stance
  const [vehicleIndex, setVehicleIndex] = useState(0)
  const [stanceId, setStanceId] = useState<StanceMode>('leveled')
  const [wheelId, setWheelId] = useState<WheelSize>('plus')
  const [focuses, setFocuses] = useState<string[]>([])
  if (!data) return null

  const vehicle = data.vehicles[vehicleIndex]
  const stance = data.stances.find((item) => item.id === stanceId) || data.stances[0]
  const wheel = data.wheels.find((item) => item.id === wheelId) || data.wheels[0]
  const phone = config.business.phone
  const stanceChip =
    stance.id === 'leveled' ? 'Level it' : stance.id === 'lifted' ? 'Lift it' : stance.id === 'lowered' ? 'Lower it' : 'Keep stock height'
  const wheelChip = wheel.id === 'plus' ? 'Plus-size' : wheel.id === 'oversized' ? 'Oversized package' : 'Stock diameter'
  const rows: Array<[string, string, boolean]> = [
    ['Vehicle', vehicle.label, true],
    ['Stance', stance.label, true],
    ['Wheels', wheel.label, true],
    ['Focus', focuses.length ? focuses.join(', ') : 'Optional', focuses.length > 0],
  ]
  const step = (label: string) => <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/45">{label}</p>
  const toggle = (label: string) => setFocuses((current) => (current.includes(label) ? current.filter((item) => item !== label) : [...current, label]))
  const send = () =>
    requestQuote(stance.option, undefined, undefined, {
      vehicle: vehicle.label,
      stance: stanceChip,
      wheels: wheelChip,
      ...(focuses.length && { focus: focuses.join(', ') }),
      notes: `${stance.text} ${wheel.text}`.trim(),
    })

  return (
    <section id="stance" className="scroll-mt-20 bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>{data.kicker}</Kicker>
          <Title parts={data.title} />
          <p className="mt-4 text-white/60">{data.intro}</p>
        </Reveal>

        <HoldStage>
          <StanceStage vehicle={showVehicle(vehicle.label)} stance={stanceId} wheel={wheelId} className="h-[212px] md:h-[clamp(260px,40vh,420px)]" />
        </HoldStage>

        <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_0.75fr] lg:gap-8">
          <div className="space-y-8">
            <div>
              {step('1 · What are you bringing in?')}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {data.vehicles.map((item, index) => {
                  const selected = index === vehicleIndex
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setVehicleIndex(index)}
                      aria-pressed={selected}
                      className={`${radius} group relative h-32 overflow-hidden border text-left transition md:h-40 ${selected ? 'border-[var(--brand)] ring-2 ring-[var(--brand)]' : 'border-white/10 hover:border-white/40'}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={pexels(item.image, 600)} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${selected ? '' : 'opacity-70 grayscale-[35%]'}`} />
                      <span className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--on-brand)]">
                          <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 p-3">
                        <Icon name={item.icon} className="h-5 w-5 text-[var(--mark)]" />
                        <span className={`${heading} mt-1 block text-base text-white md:text-lg`}>{item.label}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              {step('2 · Dial the stance')}
              <div className="grid gap-3 sm:grid-cols-2">
                {data.stances.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStanceId(item.id)}
                    aria-pressed={stanceId === item.id}
                    className={`${radius} border p-4 text-left transition ${stanceId === item.id ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.12)]' : 'border-white/10 bg-[var(--surface)] hover:border-white/30'}`}
                  >
                    <span className={`${heading} block text-xl ${stanceId === item.id ? 'text-[var(--mark)]' : 'text-white'}`}>{item.label}</span>
                    <span className="mt-1 block text-xs leading-snug text-white/55">{item.text}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              {step('3 · Wheel direction')}
              <div className="grid gap-3 sm:grid-cols-3">
                {data.wheels.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setWheelId(item.id)}
                    aria-pressed={wheelId === item.id}
                    className={`${radius} border p-4 text-left transition ${wheelId === item.id ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.12)]' : 'border-white/10 bg-[var(--surface)] hover:border-white/30'}`}
                  >
                    <span className={`${heading} block text-lg ${wheelId === item.id ? 'text-[var(--mark)]' : 'text-white'}`}>{item.label}</span>
                    <span className="mt-1 block text-xs leading-snug text-white/55">{item.text}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              {step('4 · Where should we focus?')}
              <div className="flex flex-wrap gap-2">
                {data.focuses.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => toggle(item.label)}
                    aria-pressed={focuses.includes(item.label)}
                    className={`${radius} inline-flex h-11 items-center gap-2 border px-3.5 text-xs font-bold transition ${focuses.includes(item.label) ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 text-white/75 hover:border-white/40'}`}
                  >
                    <Icon name={item.icon} className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Reveal>
            <div className={`${radius} relative overflow-hidden border border-white/15 bg-[var(--surface)] shadow-2xl shadow-black/60`}>
              <div className="flex items-center justify-between bg-[var(--brand)] px-5 py-3 text-[var(--on-brand)]">
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em]">
                  <Ticket className="h-4 w-4" />
                  Build ticket
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-70">{config.business.city}</span>
              </div>
              <dl className="px-5 pt-4">
                {rows.map(([label, value, done]) => (
                  <div key={label} className="flex items-start justify-between gap-4 border-b border-dashed border-white/15 py-3 text-sm">
                    <dt className="shrink-0 text-white/50">{label}</dt>
                    <dd className={`text-right font-bold ${done ? 'text-white' : 'text-white/35'}`}>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="px-5 pb-5 pt-4">
                <button type="button" data-tool-send onClick={send} className={`${brandButton} h-12 w-full px-5 text-xs`}>
                  {data.cta}
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
                {phone && (
                  <a href={`tel:${formatPhoneLink(phone)}`} className="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-white/75 transition hover:text-white">
                    <Phone className="h-4 w-4 text-[var(--mark)]" />
                    Or call {formatPhoneDisplay(phone)}
                  </a>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function Customize() {
  const { config, profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.customize
  const [vehicleIndex, setVehicleIndex] = useState(0)
  const [lookId, setLookId] = useState<LookChoice>('kit')
  const [audioId, setAudioId] = useState<AudioChoice>('speakers')
  const [lightId, setLightId] = useState<LightChoice>('accent')
  const [focuses, setFocuses] = useState<string[]>([])
  if (!data) return null

  const vehicle = data.vehicles[vehicleIndex]
  const look = data.looks.find((item) => item.id === lookId) || data.looks[0]
  const audio = data.audios.find((item) => item.id === audioId) || data.audios[0]
  const lights = data.lights.find((item) => item.id === lightId) || data.lights[0]
  const phone = config.business.phone
  const option =
    look.id !== 'stock' ? look.option : audio.id !== 'stock' ? audio.option : lights.id !== 'stock' ? lights.option : 'custom'
  const rows: Array<[string, string, boolean]> = [
    ['Vehicle', vehicle.label, true],
    ['Look', look.label, true],
    ['Audio', audio.label, true],
    ['Lighting', lights.label, true],
    ['Focus', focuses.length ? focuses.join(', ') : 'Optional', focuses.length > 0],
  ]
  const step = (label: string) => <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/45">{label}</p>
  const toggle = (label: string) => setFocuses((current) => (current.includes(label) ? current.filter((item) => item !== label) : [...current, label]))
  const send = () =>
    requestQuote(option, undefined, undefined, {
      vehicle: vehicle.label,
      look: look.label,
      audio: audio.label,
      lighting: lights.label,
      ...(focuses.length && { focus: focuses.join(', ') }),
      notes: `${look.text} ${audio.text} ${lights.text}`.trim(),
    })

  return (
    <section id="customize" className="scroll-mt-20 bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>{data.kicker}</Kicker>
          <Title parts={data.title} />
          <p className="mt-4 text-white/60">{data.intro}</p>
        </Reveal>

        <HoldStage>
          <CustomizeStage vehicle={showVehicle(vehicle.label)} look={lookId} audio={audioId} lights={lightId} className="h-[212px] md:h-[clamp(260px,40vh,420px)]" />
        </HoldStage>

        <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_0.75fr] lg:gap-8">
          <div className="space-y-8">
            <div>
              {step('1 · What are you bringing in?')}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {data.vehicles.map((item, index) => {
                  const selected = index === vehicleIndex
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setVehicleIndex(index)}
                      aria-pressed={selected}
                      className={`${radius} group relative h-32 overflow-hidden border text-left transition md:h-40 ${selected ? 'border-[var(--brand)] ring-2 ring-[var(--brand)]' : 'border-white/10 hover:border-white/40'}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={pexels(item.image, 600)} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${selected ? '' : 'opacity-70 grayscale-[35%]'}`} />
                      <span className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--on-brand)]">
                          <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 p-3">
                        <Icon name={item.icon} className="h-5 w-5 text-[var(--mark)]" />
                        <span className={`${heading} mt-1 block text-base text-white md:text-lg`}>{item.label}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              {step('2 · Dial the look')}
              <div className="grid gap-3 sm:grid-cols-3">
                {data.looks.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLookId(item.id)}
                    aria-pressed={lookId === item.id}
                    className={`${radius} border p-4 text-left transition ${lookId === item.id ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.12)]' : 'border-white/10 bg-[var(--surface)] hover:border-white/30'}`}
                  >
                    <span className={`${heading} block text-lg ${lookId === item.id ? 'text-[var(--mark)]' : 'text-white'}`}>{item.label}</span>
                    <span className="mt-1 block text-xs leading-snug text-white/55">{item.text}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              {step('3 · Dial the sound')}
              <div className="grid gap-3 sm:grid-cols-3">
                {data.audios.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAudioId(item.id)}
                    aria-pressed={audioId === item.id}
                    className={`${radius} border p-4 text-left transition ${audioId === item.id ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.12)]' : 'border-white/10 bg-[var(--surface)] hover:border-white/30'}`}
                  >
                    <span className={`${heading} block text-lg ${audioId === item.id ? 'text-[var(--mark)]' : 'text-white'}`}>{item.label}</span>
                    <span className="mt-1 block text-xs leading-snug text-white/55">{item.text}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              {step('4 · Lighting')}
              <div className="grid gap-3 sm:grid-cols-2">
                {data.lights.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightId(item.id)}
                    aria-pressed={lightId === item.id}
                    className={`${radius} border p-4 text-left transition ${lightId === item.id ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.12)]' : 'border-white/10 bg-[var(--surface)] hover:border-white/30'}`}
                  >
                    <span className={`${heading} block text-lg ${lightId === item.id ? 'text-[var(--mark)]' : 'text-white'}`}>{item.label}</span>
                    <span className="mt-1 block text-xs leading-snug text-white/55">{item.text}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              {step('5 · Where should we focus?')}
              <div className="flex flex-wrap gap-2">
                {data.focuses.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => toggle(item.label)}
                    aria-pressed={focuses.includes(item.label)}
                    className={`${radius} inline-flex h-11 items-center gap-2 border px-3.5 text-xs font-bold transition ${focuses.includes(item.label) ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 text-white/75 hover:border-white/40'}`}
                  >
                    <Icon name={item.icon} className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Reveal>
            <div className={`${radius} relative overflow-hidden border border-white/15 bg-[var(--surface)] shadow-2xl shadow-black/60`}>
              <div className="flex items-center justify-between bg-[var(--brand)] px-5 py-3 text-[var(--on-brand)]">
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em]">
                  <Ticket className="h-4 w-4" />
                  Build ticket
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-70">{config.business.city}</span>
              </div>
              <dl className="px-5 pt-4">
                {rows.map(([label, value, done]) => (
                  <div key={label} className="flex items-start justify-between gap-4 border-b border-dashed border-white/15 py-3 text-sm">
                    <dt className="shrink-0 text-white/50">{label}</dt>
                    <dd className={`text-right font-bold ${done ? 'text-white' : 'text-white/35'}`}>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="px-5 pb-5 pt-4">
                <button type="button" data-tool-send onClick={send} className={`${brandButton} h-12 w-full px-5 text-xs`}>
                  {data.cta}
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
                {phone && (
                  <a href={`tel:${formatPhoneLink(phone)}`} className="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-white/75 transition hover:text-white">
                    <Phone className="h-4 w-4 text-[var(--mark)]" />
                    Or call {formatPhoneDisplay(phone)}
                  </a>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function Build() {
  const { config, profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.build
  const [vehicleIndex, setVehicleIndex] = useState(0)
  const [goal, setGoal] = useState('')
  const [focuses, setFocuses] = useState<string[]>([])
  if (!data) return null

  const vehicle = data.vehicles[vehicleIndex]
  const picked = data.goals.find((item) => item.label === goal)
  const phone = config.business.phone
  const rows: Array<[string, string, boolean]> = [
    ['Vehicle', vehicle.label, true],
    ['Goal', goal || 'Pick one', Boolean(goal)],
    ['Focus', focuses.length ? focuses.join(', ') : 'Optional', focuses.length > 0],
  ]
  const step = (label: string) => <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/45">{label}</p>
  const toggle = (label: string) => setFocuses((current) => (current.includes(label) ? current.filter((item) => item !== label) : [...current, label]))
  const send = () =>
    requestQuote(picked?.option, undefined, undefined, {
      vehicle: vehicle.label,
      ...(goal && { goal }),
      ...(focuses.length && { focus: focuses.join(', ') }),
    })

  return (
    <section id="build" className="scroll-mt-20 bg-[var(--surface)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>{data.kicker}</Kicker>
          <Title parts={data.title} />
          <p className="mt-4 text-white/60">{data.intro}</p>
        </Reveal>
        <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:gap-8">
          <div className="space-y-8">
            <div>
              {step('1 · What are you bringing in?')}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {data.vehicles.map((item, index) => {
                  const selected = index === vehicleIndex
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setVehicleIndex(index)}
                      aria-pressed={selected}
                      className={`${radius} group relative h-36 overflow-hidden border text-left transition md:h-44 ${selected ? 'border-[var(--brand)] ring-2 ring-[var(--brand)]' : 'border-white/10 hover:border-white/40'}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={pexels(item.image, 600)} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${selected ? '' : 'opacity-70 grayscale-[40%]'}`} />
                      <span className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--on-brand)]">
                          <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 p-3">
                        <Icon name={item.icon} className="h-5 w-5 text-[var(--mark)]" />
                        <span className={`${heading} mt-1 block text-base text-white md:text-lg`}>{item.label}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
              <AnimatePresence mode="wait">
                <motion.p
                  key={vehicle.label}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className={`${radius} mt-3 flex items-start gap-3 border border-[rgba(var(--brand-rgb),0.35)] bg-[rgba(var(--brand-rgb),0.07)] p-4 text-sm leading-relaxed text-white/80`}
                >
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mark)]" />
                  {vehicle.tip}
                </motion.p>
              </AnimatePresence>
            </div>
            <div>
              {step('2 · What do you want done?')}
              <div className="grid gap-3 sm:grid-cols-2">
                {data.goals.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => setGoal(goal === item.label ? '' : item.label)}
                    aria-pressed={goal === item.label}
                    className={`${radius} border p-4 text-left transition ${goal === item.label ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.1)]' : 'border-white/10 bg-[var(--bg)] hover:border-white/30'}`}
                  >
                    <span className={`${heading} block text-xl ${goal === item.label ? 'text-[var(--mark)]' : 'text-white'}`}>{item.label}</span>
                    <span className="mt-1 block text-xs leading-snug text-white/55">{item.text}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              {step('3 · Where should we focus?')}
              <div className="flex flex-wrap gap-2">
                {data.focuses.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => toggle(item.label)}
                    aria-pressed={focuses.includes(item.label)}
                    className={`${radius} inline-flex h-11 items-center gap-2 border px-3.5 text-xs font-bold transition ${focuses.includes(item.label) ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 text-white/75 hover:border-white/40'}`}
                  >
                    <Icon name={item.icon} className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Reveal className="lg:sticky lg:top-28">
            <div className={`${radius} relative overflow-hidden border border-white/15 bg-[var(--bg)] shadow-2xl shadow-black/60`}>
              <div className="flex items-center justify-between bg-[var(--brand)] px-5 py-3 text-[var(--on-brand)]">
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em]">
                  <Ticket className="h-4 w-4" />
                  Project brief
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-70">{config.business.city}</span>
              </div>
              <dl className="px-5 pt-4">
                {rows.map(([label, value, done]) => (
                  <div key={label} className="flex items-start justify-between gap-4 border-b border-dashed border-white/15 py-3 text-sm">
                    <dt className="shrink-0 text-white/50">{label}</dt>
                    <dd className={`text-right font-bold ${done ? 'text-white' : 'text-white/35'}`}>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="px-5 pb-5 pt-4">
                <button type="button" data-tool-send onClick={send} className={`${brandButton} h-12 w-full px-5 text-xs`}>
                  {data.cta}
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
                {phone && (
                  <a href={`tel:${formatPhoneLink(phone)}`} className="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-white/75 transition hover:text-white">
                    <Phone className="h-4 w-4 text-[var(--mark)]" />
                    Or call {formatPhoneDisplay(phone)}
                  </a>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function TireFinder() {
  const { config, profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.tireFinder
  const [vehicleIndex, setVehicleIndex] = useState(0)
  const [condition, setCondition] = useState('')
  const [count, setCount] = useState('')
  const [size, setSize] = useState('')
  if (!data) return null

  const vehicle = data.vehicles[vehicleIndex]
  const parsed = size.trim() ? parseTireSize(size) : null
  const sizeText = parsed?.text || size.trim()
  const phone = config.business.phone
  const rows: Array<[string, string, boolean]> = [
    ['Vehicle', vehicle.label, true],
    ['Condition', condition || 'Pick one', Boolean(condition)],
    ['How many', count || 'Pick one', Boolean(count)],
  ]
  const step = (label: string) => <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/45">{label}</p>
  const send = () => requestQuote(vehicle.option, undefined, undefined, { vehicle: vehicle.label, ...(condition && { condition }), ...(count && { count }), ...(sizeText && { size: sizeText }) })

  return (
    <section id="tire-finder" className="scroll-mt-20 bg-[var(--surface)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>{data.kicker}</Kicker>
          <Title parts={data.title} />
          <p className="mt-4 text-white/60">{data.intro}</p>
        </Reveal>
        <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:gap-8">
          <div className="space-y-8">
            <div>
              {step('1 · What are the tires for?')}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {data.vehicles.map((item, index) => {
                  const selected = index === vehicleIndex
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setVehicleIndex(index)}
                      aria-pressed={selected}
                      className={`${radius} group relative h-36 overflow-hidden border text-left transition md:h-44 ${selected ? 'border-[var(--brand)] ring-2 ring-[var(--brand)]' : 'border-white/10 hover:border-white/40'}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={pexels(item.image, 600)} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${selected ? '' : 'opacity-70 grayscale-[40%]'}`} />
                      <span className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--on-brand)]">
                          <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 p-3">
                        <Icon name={item.icon} className="h-5 w-5 text-[var(--mark)]" />
                        <span className={`${heading} mt-1 block text-base text-white md:text-lg`}>{item.label}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
              <AnimatePresence mode="wait">
                <motion.p
                  key={vehicle.label}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className={`${radius} mt-3 flex items-start gap-3 border border-[rgba(var(--brand-rgb),0.35)] bg-[rgba(var(--brand-rgb),0.07)] p-4 text-sm leading-relaxed text-white/80`}
                >
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mark)]" />
                  {vehicle.tip}
                </motion.p>
              </AnimatePresence>
            </div>
            <div>
              {step('2 · New or used?')}
              <div className="grid gap-3 sm:grid-cols-3">
                {data.conditions.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => setCondition(condition === item.label ? '' : item.label)}
                    aria-pressed={condition === item.label}
                    className={`${radius} border p-4 text-left transition ${condition === item.label ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.1)]' : 'border-white/10 bg-[var(--bg)] hover:border-white/30'}`}
                  >
                    <span className={`${heading} block text-xl ${condition === item.label ? 'text-[var(--mark)]' : 'text-white'}`}>{item.label}</span>
                    <span className="mt-1 block text-xs leading-snug text-white/55">{item.text}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              {step('3 · How many?')}
              <div className="flex flex-wrap gap-2">
                {data.counts.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCount(count === item ? '' : item)}
                    aria-pressed={count === item}
                    className={`${radius} h-12 min-w-[3.5rem] border px-4 text-sm font-bold transition ${count === item ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 text-white/75 hover:border-white/40'}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Reveal className="lg:sticky lg:top-28">
            <div className={`${radius} relative overflow-hidden border border-white/15 bg-[var(--bg)] shadow-2xl shadow-black/60`}>
              <div className="flex items-center justify-between bg-[var(--brand)] px-5 py-3 text-[var(--on-brand)]">
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em]">
                  <Ticket className="h-4 w-4" />
                  Tire request
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-70">{config.business.city}</span>
              </div>
              <dl className="px-5 pt-4">
                {rows.map(([label, value, done]) => (
                  <div key={label} className="flex items-center justify-between gap-4 border-b border-dashed border-white/15 py-3 text-sm">
                    <dt className="text-white/50">{label}</dt>
                    <dd className={`text-right font-bold ${done ? 'text-white' : 'text-white/35'}`}>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="relative my-1 h-6">
                <span className="absolute -left-3 top-0 h-6 w-6 rounded-full border border-white/15 bg-[var(--surface)]" />
                <span className="absolute -right-3 top-0 h-6 w-6 rounded-full border border-white/15 bg-[var(--surface)]" />
              </div>
              <div className="px-5 pb-5">
                <label htmlFor="tire-finder-size" className="text-xs font-semibold text-white/55">
                  Tire size <span className="text-white/35">(optional)</span>
                </label>
                <input
                  id="tire-finder-size"
                  value={size}
                  onChange={(event) => setSize(event.target.value.toUpperCase())}
                  placeholder={`e.g. ${vehicle.size}`}
                  className={`${radius} mt-2 h-11 w-full border bg-black/40 px-3.5 font-mono text-sm text-white outline-none transition placeholder:text-white/35 ${size.trim() && !parsed ? 'border-amber-400/50' : 'border-white/15 focus:border-[var(--brand)]'}`}
                />
                <p className="mt-1.5 text-[11px] text-white/40">{size.trim() && !parsed ? 'We’ll double-check it for you.' : 'No size? Year, make and model are enough.'}</p>
                <button type="button" data-tool-send onClick={send} className={`${brandButton} mt-4 h-12 w-full px-5 text-xs`}>
                  {data.cta}
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
                {phone && (
                  <a href={`tel:${formatPhoneLink(phone)}`} className="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-white/75 transition hover:text-white">
                    <Phone className="h-4 w-4 text-[var(--mark)]" />
                    Or call {formatPhoneDisplay(phone)}
                  </a>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function Reputation() {
  const { config, presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const data = profile.reputation
  if (!data || !presentation.rating) return null
  const reasons = config.content?.whyUsReasons || []
  const highlights = reasons.length ? reasons.slice(0, 4) : profile.copy.facts.slice(0, 4).map((title) => ({ title, description: '', icon: undefined }))
  const base = `/p/${config.slug}`

  return (
    // Without imported reviews this band replaces the reviews section, so it takes over its anchor.
    <section id={presentation.reviews.length ? 'reputation' : 'reviews'} className="relative scroll-mt-20 overflow-hidden border-y border-white/10 bg-[var(--bg)] py-20 md:py-28">
      <div className="absolute -right-40 top-0 h-[520px] w-[520px] rounded-full bg-[rgba(var(--brand-rgb),0.12)] blur-[140px]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 md:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <Reveal>
          <Kicker>{tx(data.kicker)}</Kicker>
          <Title parts={[tx(data.title[0]), tx(data.title[1])]} />
          <div className="mt-8 flex items-end gap-5">
            <span className={`${heading} text-[6.5rem] leading-none text-white md:text-[8.5rem]`}>{presentation.rating.toFixed(1)}</span>
            <div className="pb-3">
              <div className="flex">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star key={index} className="h-6 w-6 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <p className="mt-2 text-sm font-semibold text-white/65">
                {tx('Google rating')}{presentation.reviewCount ? ` · ${presentation.reviewCount} ${tx(presentation.reviewCount === 1 ? 'review' : 'reviews')}` : ''}
              </p>
            </div>
          </div>
          <div className="mt-7 flex flex-wrap gap-2 [&>a]:whitespace-nowrap">
            {presentation.profileUrl && (
              <a href={presentation.profileUrl} target="_blank" rel="noopener noreferrer" className={`${ghostButton} h-11 px-5 text-xs`}>
                {tx('Read reviews on Google')}
                <ArrowUpRight className="h-4 w-4" />
              </a>
            )}
            {presentation.reviewUrl && (
              <a href={presentation.reviewUrl} target="_blank" rel="noopener noreferrer" className={`${brandButton} h-11 px-5 text-xs`}>
                <Star className="h-4 w-4" strokeWidth={2.5} />
                {tx('Leave a review')}
              </a>
            )}
          </div>
        </Reveal>
        <div>
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-white/45">{tx(data.highlightsTitle)}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {highlights.map((item, index) => (
              <Reveal key={item.title} delay={index * 0.06}>
                <div className={`${radius} flex h-full gap-4 border border-white/10 bg-[var(--surface)] p-5`}>
                  <span className={`${radius} flex h-11 w-11 shrink-0 items-center justify-center bg-[rgba(var(--brand-rgb),0.14)] text-[var(--mark)]`}>
                    <Icon name={item.icon || 'BadgeCheck'} className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block font-bold text-white">{tx(item.title)}</span>
                    {item.description && <span className="mt-1 block text-sm leading-relaxed text-white/60">{tx(item.description)}</span>}
                  </span>
                </div>
              </Reveal>
            ))}
          </div>
          {presentation.areas.length > 0 && (
            <Reveal className="mt-8">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/45">{tx(data.areasTitle)}</p>
              <div className="flex flex-wrap gap-2">
                {presentation.areas.map((area) => (
                  <a key={area.slug} href={`${base}/${area.slug}`} className={`${radius} inline-flex items-center gap-1.5 border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-white/75 transition hover:border-[var(--brand)] hover:text-white`}>
                    <MapPin className="h-3 w-3 text-[var(--mark)]" />
                    {area.name}
                  </a>
                ))}
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  )
}

export function RepairVsReplace() {
  const { profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.repairVsReplace
  if (!data) return null
  return (
    <section className="bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mx-auto mb-12 max-w-2xl text-center">
          <Kicker center>Repair vs. replace</Kicker>
          <Title parts={data.title} />
          <p className="mt-4 text-white/60">{data.intro}</p>
        </Reveal>
        <div className="relative grid gap-4 md:grid-cols-2">
          {data.sides.map((side, index) => (
            <Reveal key={side.title} delay={index * 0.08} className={`${surface} flex flex-col overflow-hidden`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pexels(side.image, 1000)} alt="" loading="lazy" className="h-52 w-full object-cover md:h-64" />
              <div className="flex flex-1 flex-col p-6 md:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--mark)]">{side.kicker}</p>
                <p className={`${heading} mt-2 text-2xl text-white md:text-3xl`}>{side.title}</p>
                <ul className="mt-5 flex-1 space-y-2.5">
                  {side.points.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-sm text-white/75">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mark)]" strokeWidth={3} />
                      {point}
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => requestQuote(side.option, side.title)} className={`${index === 0 ? ghostButton : brandButton} mt-6 h-12 px-6 text-xs`}>
                  {side.cta}
                </button>
              </div>
            </Reveal>
          ))}
          <span className={`${heading} absolute left-1/2 top-[13rem] hidden h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full border-4 border-[var(--bg)] bg-[var(--brand)] text-sm text-[var(--on-brand)] md:flex md:top-[14.25rem]`}>VS</span>
        </div>
        <p className="mt-6 text-center text-sm text-white/55">{data.note}</p>
      </div>
    </section>
  )
}

export function BeforeAfter() {
  const { presentation, requestQuote } = useSpecialty()
  const { pairs, isExample, waiting } = presentation.beforeAfter
  const [index, setIndex] = useState(0)
  const [position, setPosition] = useState(50)
  const pair = pairs[index] || pairs[0]
  if (!pair && !waiting) return null

  return (
    <section id="before-after" className="scroll-mt-20 bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Kicker center>Before & after</Kicker>
          <Title parts={waiting ? ['Same vehicle,', 'two pictures'] : ['Drag to see', 'the difference']} />
          {waiting && <p className="mt-4 text-white/65">Before and after pictures of the same car or truck belong here. Send photos of the rust or damage, and the shop can add finished project pairs when they are ready.</p>}
          {!waiting && isExample && <p className="mt-4 text-white/65">These pictures show the kind of change this work can make. They are not jobs from this shop.</p>}
        </Reveal>
        {waiting ? (
          <Reveal>
            <div className="grid gap-4 md:grid-cols-2">
              {['Before', 'After'].map((side) => (
                <div key={side} className={`${radius} flex aspect-[4/3] flex-col items-center justify-center border border-dashed border-white/20 bg-[var(--surface)]`}>
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/55">{side}</span>
                  <span className="mt-3 max-w-[16rem] text-center text-sm text-white/70">A photo of the same panel, from the same angle.</span>
                </div>
              ))}
            </div>
            <div className="mt-7 text-center">
              <button type="button" onClick={() => requestQuote()} className={`${brandButton} h-12 px-6 text-xs`}>
                Request an estimate
                <ArrowRight className="h-4 w-4" strokeWidth={3} />
              </button>
            </div>
          </Reveal>
        ) : pair && (<>
        <Reveal>
          <div className={`${radius} relative aspect-[4/3] select-none overflow-hidden border border-white/10 md:aspect-[16/9]`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pair.after} alt={`${pair.label}, after`} className="absolute inset-0 h-full w-full object-cover" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pair.before} alt={`${pair.label}, before`} className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }} />
            <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_20px_rgba(0,0,0,0.6)]" style={{ left: `${position}%` }}>
              <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[var(--brand)] text-[var(--on-brand)] shadow-xl">
                <ChevronsLeftRight className="h-5 w-5" strokeWidth={2.5} />
              </span>
            </div>
            <span className="absolute left-4 top-4 rounded-full bg-black/70 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-white">Before</span>
            <span className="absolute right-4 top-4 rounded-full bg-[var(--brand)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--on-brand)]">After</span>
            <input
              type="range"
              min={0}
              max={100}
              value={position}
              onChange={(event) => setPosition(Number(event.target.value))}
              aria-label="Compare before and after"
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>
        </Reveal>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {pairs.map((item, itemIndex) => (
            <button
              key={item.label + itemIndex}
              type="button"
              onClick={() => {
                setIndex(itemIndex)
                setPosition(50)
              }}
              className={`${radius} border px-4 py-2 text-xs font-bold transition ${itemIndex === index ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 text-white/75 hover:border-white/40'}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        </>)}
      </div>
    </section>
  )
}

export function Paint() {
  const { profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const data = profile.paint
  if (!data) return null
  return (
    <section data-field className="bg-[var(--surface)] py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 md:px-6 lg:grid-cols-2 lg:gap-16">
        <Reveal className={`${radius} relative overflow-hidden border border-white/10`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pexels(data.image, 1400)} alt="" loading="lazy" className="h-[360px] w-full object-cover md:h-[520px]" />
          {!profile.theme.light && <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />}
        </Reveal>
        <div>
          <Reveal>
            <Kicker>{tx(data.kicker)}</Kicker>
            <Title parts={[tx(data.title[0]), tx(data.title[1])]} />
            <p className="mt-4 text-white/60">{tx(data.intro)}</p>
          </Reveal>
          <ol className="mt-8 space-y-3">
            {data.steps.map((step, index) => (
              <Reveal key={step.title} delay={index * 0.06}>
                <li className={`${radius} flex gap-4 border border-white/10 bg-[var(--bg)] p-5`}>
                  <span className={`${heading} text-3xl text-[var(--mark)]`}>{String(index + 1).padStart(2, '0')}</span>
                  <span>
                    <span className="block font-bold text-white">{tx(step.title)}</span>
                    <span className="mt-1 block text-sm text-white/60">{tx(step.text)}</span>
                  </span>
                </li>
              </Reveal>
            ))}
          </ol>
          <button type="button" onClick={() => (data.cta && profile.hero.primaryHref ? openTool(profile.hero.primaryHref) : requestQuote(data.option || 'paint'))} className={`${brandButton} mt-7 h-12 px-6 text-xs`}>
            {tx(data.cta || 'Get a paint estimate')}
            <ArrowRight className="h-4 w-4" strokeWidth={3} />
          </button>
        </div>
      </div>
    </section>
  )
}

export function Paths() {
  const { profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const shop = useShopLink()
  if (!profile.paths) return null
  const copy = profile.pathsCopy || { kicker: 'Two sides of one shop', title: ['Fix it.', 'Build it.'] as [string, string] }
  return (
    <section id="paths" className="scroll-mt-20 bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mx-auto mb-12 max-w-2xl text-center">
          <Kicker center>{copy.kicker}</Kicker>
          <Title parts={copy.title} />
        </Reveal>
        <div className={`grid gap-4 ${profile.paths.length === 4 ? 'md:grid-cols-2' : profile.paths.length > 2 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          {profile.paths.map((path, index) => (
            <Reveal key={path.key} delay={index * 0.08}>
              <div className={`${radius} group relative flex ${profile.paths!.length > 2 ? 'min-h-[460px]' : 'min-h-[520px]'} flex-col justify-end overflow-hidden border border-white/10`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pexels(path.image, 1200)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/10" />
                {index === 1 && <div className="absolute inset-x-0 top-0 h-1 bg-[var(--brand)]" />}
                <div className="relative p-6 md:p-9">
                  <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--mark)]">{path.kicker}</p>
                  <p className={`${heading} mt-2 text-3xl text-white md:text-4xl`}>{path.title}</p>
                  <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                    {path.points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-sm text-white/80">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mark)]" strokeWidth={3} />
                        {point}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                    <button type="button" onClick={() => requestQuote(path.option, path.alt ? undefined : path.title)} className={`${index === 1 || path.alt ? brandButton : ghostButton} h-12 px-6 text-xs`}>
                      {path.cta}
                      <ArrowRight className="h-4 w-4" strokeWidth={3} />
                    </button>
                    {path.alt?.shop && shop.url ? (
                      <a href={shop.url} target="_blank" rel="noopener noreferrer" className={`${ghostButton} h-12 px-6 text-xs`}>
                        <ShoppingCart className="h-4 w-4" />
                        {path.alt.label}
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    ) : path.alt?.option ? (
                      <button type="button" onClick={() => requestQuote(path.alt?.option)} className={`${ghostButton} h-12 px-6 text-xs`}>
                        {path.alt.label}
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Gallery() {
  const { presentation, profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const { items, isExample } = presentation.gallery
  const filters = isExample ? profile.gallery?.filters || [] : ['All', ...Array.from(new Set(items.map((item) => item.tag).filter(Boolean) as string[]))]
  const [filter, setFilter] = useState('All')
  // Eight squares fill the grid exactly (the first one counts for four on a computer).
  const visible = (filter === 'All' ? items : items.filter((item) => item.tag === filter)).slice(0, filter !== 'All' ? 8 : items.length >= 9 ? 9 : items.length >= 5 ? 5 : items.length)

  return (
    <section id="gallery" className="scroll-mt-20 bg-[var(--surface)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <Kicker>{tx(profile.gallery?.kicker || 'Our work')}</Kicker>
            <h2 className={`${heading} text-[2.15rem] text-white sm:text-5xl md:text-6xl`}>{tx(profile.gallery?.title || 'From the shop')}</h2>
            {profile.gallery?.intro && <p className="mt-4 text-white/60">{tx(profile.gallery.intro)}</p>}
          </div>
          {filters.length > 2 && (
            <div className="flex flex-wrap gap-2">
              {filters.map((item) => (
                <button key={item} type="button" onClick={() => setFilter(item)} className={`${radius} border px-4 py-2 text-xs font-bold transition ${item === filter ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 text-white/75 hover:border-white/40'}`}>
                  {tx(item)}
                </button>
              ))}
            </div>
          )}
        </Reveal>
        <motion.div layout className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <AnimatePresence>
            {visible.map((item, index) => (
              <motion.figure
                key={item.image}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className={`${radius} on-dark group relative overflow-hidden border border-white/10 ${index === 0 && filter === 'All' ? 'col-span-2 row-span-2' : ''}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt={tx(item.title)} loading="lazy" className="aspect-square h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3 md:p-4">
                  {item.tag && <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--mark)]">{tx(item.tag)}</span>}
                  <span className="block text-sm font-bold text-white">{tx(item.title)}</span>
                </figcaption>
              </motion.figure>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  )
}

export function Parts() {
  const { profile, presentation, requestQuote } = useSpecialty()
  const data = profile.parts
  if (!data) return null
  return (
    <section id="parts" className="scroll-mt-20 bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 md:px-6 lg:grid-cols-2 lg:gap-16">
        <div>
          <Reveal>
            <Kicker>{data.kicker}</Kicker>
            <Title parts={data.title} />
            <p className="mt-4 text-white/60">{data.intro}</p>
          </Reveal>
          {presentation.badge && (
            <Reveal className={`${radius} mt-6 flex items-center gap-4 border border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.08)] p-4`}>
              <BadgeCheck className="h-8 w-8 shrink-0 text-[var(--mark)]" />
              <p className="font-bold text-white">{presentation.badge}</p>
            </Reveal>
          )}
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {data.points.map((point) => (
              <li key={point} className={`${radius} flex items-start gap-3 border border-white/10 bg-[var(--surface)] p-4 text-sm text-white/80`}>
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mark)]" strokeWidth={3} />
                {point}
              </li>
            ))}
          </ul>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={() => requestQuote(data.option)} className={`${brandButton} h-12 px-6 text-xs`}>
              {data.cta}
              <ArrowRight className="h-4 w-4" strokeWidth={3} />
            </button>
            <button type="button" onClick={() => requestQuote('support')} className={`${ghostButton} h-12 px-6 text-xs`}>
              Ask for technical support
            </button>
          </div>
        </div>
        <Reveal className={`${radius} relative overflow-hidden border border-white/10`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pexels(data.image, 1400)} alt="" loading="lazy" className="h-[360px] w-full object-cover md:h-[520px]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
          <div className="absolute inset-x-0 bottom-0 grid grid-cols-2 gap-2 p-4 md:p-6">
            {['Engine model', 'Serial number'].map((label) => (
              <div key={label} className={`${radius} border border-white/15 bg-black/70 p-3 backdrop-blur`}>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">{label}</p>
                <p className="mt-1 font-mono text-sm text-white">{label === 'Engine model' ? 'e.g. N67 · F5C' : 'On the engine tag'}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export function Industries() {
  const { profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.industries
  if (!data) return null
  return (
    <section id="industries" className="scroll-mt-20 bg-[var(--surface)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>{data.kicker}</Kicker>
          <Title parts={data.title} />
        </Reveal>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {data.items.map((item, index) => (
            <Reveal key={item.label} delay={index * 0.05}>
              <button type="button" onClick={() => requestQuote(item.option, item.label)} className={`${radius} group relative block h-64 w-full overflow-hidden border border-white/10 text-left md:h-80`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pexels(item.image, 900)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 p-4 md:p-5">
                  <Icon name={item.icon} className="h-6 w-6 text-[var(--mark)]" />
                  <span className={`${heading} mt-2 block text-lg text-white md:text-xl`}>{item.label}</span>
                  <span className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-white/60 transition group-hover:text-[var(--mark)]">
                    Send a request <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </span>
              </button>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Mobile() {
  const { profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.mobile
  if (!data) return null
  return (
    <section className="bg-[var(--bg)] px-4 py-16 md:px-6 md:py-20">
      <div className={`${surface} mx-auto grid max-w-7xl overflow-hidden md:grid-cols-2`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={pexels(data.image, 1200)} alt="" loading="lazy" className="h-64 w-full object-cover md:h-full" />
        <div className="p-6 md:p-10">
          <Truck className="h-8 w-8 text-[var(--mark)]" />
          <p className={`${heading} mt-3 text-3xl text-white md:text-4xl`}>{data.title}</p>
          <p className="mt-3 text-white/65">{data.text}</p>
          <ul className="mt-5 space-y-2">
            {data.points.map((point) => (
              <li key={point} className="flex items-start gap-2 text-sm text-white/80">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mark)]" />
                {point}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => requestQuote(undefined, 'Mobile service request')} className={`${brandButton} mt-6 h-12 px-6 text-xs`}>
            Request mobile service
          </button>
        </div>
      </div>
    </section>
  )
}

export function Insurance() {
  const { profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.insurance
  if (!data) return null
  return (
    <section className="bg-[var(--bg)] px-4 py-16 md:px-6 md:py-20">
      <div className={`${radius} mx-auto flex max-w-7xl flex-col gap-6 border border-white/10 bg-gradient-to-r from-[rgba(var(--brand-rgb),0.16)] to-transparent p-6 md:flex-row md:items-center md:justify-between md:p-10`}>
        <div className="max-w-2xl">
          <FileText className="h-8 w-8 text-[var(--mark)]" />
          <p className={`${heading} mt-3 text-3xl text-white md:text-4xl`}>{data.title}</p>
          <p className="mt-3 text-white/65">{data.text}</p>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            {data.points.map((point) => (
              <li key={point} className="flex items-center gap-2 text-sm text-white/80">
                <Check className="h-4 w-4 text-[var(--mark)]" strokeWidth={3} />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <button type="button" onClick={() => requestQuote(undefined, 'Insurance claim')} className={`${brandButton} h-12 shrink-0 px-6 text-xs`}>
          Start a claim estimate
        </button>
      </div>
    </section>
  )
}

