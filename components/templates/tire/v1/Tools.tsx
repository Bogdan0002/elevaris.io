'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Car, Check, Container, Lightbulb, Phone, Ticket, Truck, type LucideIcon } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import { TIRE_COUNTS, tireImage, type TirePresentation } from '@/lib/previews/tire-presentation'
import { explainTirePart, parseTireSize, type TireSizePart } from '@/lib/previews/specialty/tire-size'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { TireSidewall } from '../../specialty/v1/TireSidewall'
import { Kicker, Reveal, brandButton, chrome, heading, useQuote } from './shared'

interface ToolProps {
  config: PreviewConfig
  presentation: TirePresentation
}

interface FinderVehicle {
  label: string
  icon: LucideIcon
  image: number
  size: string
  tip: string
}

const CAR: FinderVehicle = {
  label: 'Car / SUV',
  icon: Car,
  image: 3806249,
  size: '225/65R17',
  tip: 'Most cars and SUVs run passenger tires. The size is on the sidewall, or we can find it from the year, make and model.',
}
const PICKUP: FinderVehicle = {
  label: 'Pickup / truck',
  icon: Truck,
  image: 39375196,
  size: 'LT265/70R17',
  tip: 'Haul or tow with your truck? Light truck (LT) tires have stiffer sidewalls and higher load ratings than passenger tires. Tell us how you use it.',
}
const TRAILER: FinderVehicle = {
  label: 'Trailer',
  icon: Container,
  image: 10304035,
  size: 'ST205/75R15',
  tip: 'Trailers should run ST (special trailer) tires built for trailer loads. Replacing them in pairs keeps both sides matched.',
}
const CONDITIONS = [
  { label: 'New', text: 'Full tread and a fresh start.' },
  { label: 'Used', text: 'Budget-friendly, when your size is in stock.' },
  { label: 'Either', text: 'Quote me what fits my budget.' },
]

const SIZE_EXAMPLES = [
  { label: 'Car / SUV', size: '225/65R17 102H' },
  { label: 'Pickup', size: 'LT265/70R17 121/118S' },
  { label: 'Trailer', size: 'ST225/75R15 117/112M' },
]

const stepLabel = 'mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500'

export function TireFinder({ config, presentation }: ToolProps) {
  const { requestQuote } = useQuote()
  const vehicles = [CAR, PICKUP, ...(presentation.offers.trailer ? [TRAILER] : [])]
  const [vehicleIndex, setVehicleIndex] = useState(0)
  const [condition, setCondition] = useState('')
  const [count, setCount] = useState('')
  const [size, setSize] = useState('')

  const vehicle = vehicles[vehicleIndex] || CAR
  const parsed = size.trim() ? parseTireSize(size) : null
  const sizeText = parsed?.text || size.trim()
  const phone = config.business.phone
  const rows: Array<[string, string, boolean]> = [
    ['Vehicle', vehicle.label, true],
    ...(presentation.offers.used ? [['Condition', condition || 'Pick one', Boolean(condition)] as [string, string, boolean]] : []),
    ['How many', count || 'Pick one', Boolean(count)],
  ]
  const send = () => {
    const note = [`Tires for: ${vehicle.label}`, condition === 'Either' && 'New or used, whatever fits the budget'].filter(Boolean).join('. ')
    requestQuote(condition === 'Used' ? 'used' : 'new', note, { ...(sizeText && { size: sizeText }), ...(count && { count }) })
  }
  let step = 0
  const nextStep = (label: string) => <p className={stepLabel}>{`${++step} · ${label}`}</p>

  return (
    <section id="tire-finder" className="relative scroll-mt-20 overflow-hidden border-y border-white/5 bg-[#121215] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>Tire finder</Kicker>
          <h2 className={`${heading} text-4xl md:text-6xl`}>
            <span className={chrome}>Find your tires</span> <span className="text-[var(--brand)]">in three taps</span>
          </h2>
          <p className="mt-4 text-zinc-400">Pick what the tires are for{presentation.offers.used ? ', new or used,' : ''} and how many. Your quote request fills itself in.</p>
        </Reveal>
        <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:gap-8">
          <div className="space-y-8">
            <div>
              {nextStep('What are the tires for?')}
              <div className={`grid gap-3 ${vehicles.length > 2 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {vehicles.map((item, index) => {
                  const selected = index === vehicleIndex
                  const Icon = item.icon
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setVehicleIndex(index)}
                      aria-pressed={selected}
                      className={`group relative h-36 overflow-hidden border text-left transition md:h-48 ${selected ? 'border-[var(--brand)] ring-2 ring-[var(--brand)]' : 'border-white/10 hover:border-white/40'}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={tireImage(item.image, 600)} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${selected ? '' : 'opacity-70 grayscale-[40%]'}`} />
                      <span className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center bg-[var(--brand)] text-white">
                          <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 p-3">
                        <Icon className="h-5 w-5 text-[var(--brand)]" />
                        <span className={`${heading} mt-1 block text-base text-white md:text-xl`}>{item.label}</span>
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
                  className="mt-3 flex items-start gap-3 border-l-4 border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.08)] p-4 text-sm leading-relaxed text-zinc-200"
                >
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
                  {vehicle.tip}
                </motion.p>
              </AnimatePresence>
            </div>
            {presentation.offers.used && (
              <div>
                {nextStep('New or used?')}
                <div className="grid gap-3 sm:grid-cols-3">
                  {CONDITIONS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setCondition(condition === item.label ? '' : item.label)}
                      aria-pressed={condition === item.label}
                      className={`border p-4 text-left transition ${condition === item.label ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.1)]' : 'border-white/10 bg-[#09090b] hover:border-white/30'}`}
                    >
                      <span className={`${heading} block text-2xl ${condition === item.label ? 'text-[var(--brand)]' : 'text-white'}`}>{item.label}</span>
                      <span className="mt-1 block text-xs leading-snug text-zinc-400">{item.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div>
              {nextStep('How many?')}
              <div className="flex flex-wrap gap-2">
                {TIRE_COUNTS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCount(count === item ? '' : item)}
                    aria-pressed={count === item}
                    className={`h-12 min-w-[3.5rem] border px-4 text-sm font-black transition ${count === item ? 'border-[var(--brand)] bg-[var(--brand)] text-white' : 'border-white/15 text-zinc-300 hover:border-white/40'}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Reveal className="lg:sticky lg:top-28">
            <div className="relative overflow-hidden border border-white/15 bg-[#09090b] shadow-2xl shadow-black/60">
              <div className="flex items-center justify-between bg-[var(--brand)] px-5 py-3 text-white">
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em]">
                  <Ticket className="h-4 w-4" />
                  Tire request
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-75">{config.business.city}</span>
              </div>
              <dl className="px-5 pt-4">
                {rows.map(([label, value, done]) => (
                  <div key={label} className="flex items-center justify-between gap-4 border-b border-dashed border-white/15 py-3 text-sm">
                    <dt className="text-zinc-500">{label}</dt>
                    <dd className={`text-right font-bold ${done ? 'text-white' : 'text-zinc-600'}`}>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="relative my-1 h-6">
                <span className="absolute -left-3 top-0 h-6 w-6 rounded-full border border-white/15 bg-[#121215]" />
                <span className="absolute -right-3 top-0 h-6 w-6 rounded-full border border-white/15 bg-[#121215]" />
              </div>
              <div className="px-5 pb-5">
                <label htmlFor="tire-finder-size" className="text-xs font-semibold text-zinc-400">
                  Tire size <span className="text-zinc-600">(optional)</span>
                </label>
                <input
                  id="tire-finder-size"
                  value={size}
                  onChange={(event) => setSize(event.target.value.toUpperCase())}
                  placeholder={`e.g. ${vehicle.size}`}
                  className={`mt-2 h-11 w-full border bg-black/40 px-3.5 font-mono text-sm text-white outline-none transition placeholder:text-zinc-600 ${size.trim() && !parsed ? 'border-amber-400/50' : 'border-white/15 focus:border-[var(--brand)]'}`}
                />
                <p className="mt-1.5 text-[11px] text-zinc-500">{size.trim() && !parsed ? 'We’ll double-check it for you.' : 'No size? Year, make and model are enough.'}</p>
                <button type="button" data-tool-send onClick={send} className={`${brandButton} mt-4 h-12 w-full px-5 text-xs`}>
                  Get my tire quote
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
                {phone && (
                  <a href={`tel:${formatPhoneLink(phone)}`} className="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-zinc-300 transition hover:text-white">
                    <Phone className="h-4 w-4 text-[var(--brand)]" />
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

export function SizeDecoder({ presentation }: ToolProps) {
  const { requestQuote } = useQuote()
  const examples = presentation.offers.trailer ? SIZE_EXAMPLES : SIZE_EXAMPLES.slice(0, 2)
  const [active, setActive] = useState<TireSizePart>('width')
  const [typed, setTyped] = useState('')
  const [exampleIndex, setExampleIndex] = useState(0)

  const example = parseTireSize(examples[exampleIndex].size)!
  const mine = typed.trim() ? parseTireSize(typed) : null
  const size = mine || example
  const part = active === 'load' || active === 'speed' ? (size.load && size.speed ? active : 'rim') : active === 'type' && !size.type ? 'width' : active
  const info = explainTirePart(part, size)
  const order: TireSizePart[] = [...(size.type ? (['type'] as TireSizePart[]) : []), 'width', 'ratio', 'construction', 'rim', ...(size.load && size.speed ? (['load', 'speed'] as TireSizePart[]) : [])]
  const pickExample = (index: number) => {
    setExampleIndex(index)
    setTyped('')
    setActive(parseTireSize(examples[index].size)?.type ? 'type' : 'width')
  }

  return (
    <section id="tire-size" className="relative scroll-mt-20 overflow-hidden border-y border-white/5 bg-[#121215] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>Tire size decoder</Kicker>
          <h2 className={`${heading} text-4xl md:text-6xl`}>
            <span className={chrome}>Read your tire</span> <span className="text-[var(--brand)]">like a pro</span>
          </h2>
          <p className="mt-4 text-zinc-400">The size is molded into the sidewall. Pick a vehicle and tap each part, or type yours in for a quote.</p>
        </Reveal>
        <div className="grid items-center gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
          <Reveal className="relative mx-auto w-full max-w-[460px]">
            <div className="relative z-10 mx-auto mb-4 flex w-fit border border-white/15 bg-[#09090b] p-1">
              {examples.map((item, index) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => pickExample(index)}
                  className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider transition ${!mine && index === exampleIndex ? 'bg-[var(--brand)] text-white' : 'text-zinc-400 hover:text-white'}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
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
                  className={`border px-3 py-2 text-xs font-bold transition ${item === part ? 'border-[var(--brand)] bg-[var(--brand)] text-white' : 'border-white/15 text-zinc-300 hover:border-white/40'}`}
                >
                  {explainTirePart(item, size).label}
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={`${part}-${size.text}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} className="mt-4 border-l-4 border-[var(--brand)] bg-[#09090b] p-6">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">{info.label}</p>
                <p className={`${heading} mt-2 text-4xl text-white md:text-5xl`}>{info.value}</p>
                <p className="mt-3 text-sm leading-relaxed text-zinc-300">{info.text}</p>
              </motion.div>
            </AnimatePresence>
            <div className="mt-4 border border-white/10 bg-[#09090b] p-5">
              <label htmlFor="tire-size-input" className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500">
                Know your size? Type it in
              </label>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  id="tire-size-input"
                  value={typed}
                  onChange={(event) => setTyped(event.target.value.toUpperCase())}
                  placeholder={`e.g. ${example.text.split(' ')[0]}`}
                  className={`h-12 flex-1 border bg-black/40 px-4 font-mono text-sm text-white outline-none transition placeholder:text-zinc-600 ${typed && !mine ? 'border-rose-400/60' : 'border-white/15 focus:border-[var(--brand)]'}`}
                />
                <button type="button" data-tool-send onClick={() => requestQuote('new', undefined, mine ? { size: mine.text } : undefined)} className={`${brandButton} h-12 px-5 text-xs`}>
                  {mine ? `Quote ${mine.text.split(' ')[0]}` : 'Get a tire quote'}
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
              </div>
              <p className="mt-2 text-xs text-zinc-500">
                {typed && !mine ? 'That doesn’t look like a full size yet. It reads like 225/65R17.' : 'Not sure? Year, make and model are enough. We look up the size for you.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
