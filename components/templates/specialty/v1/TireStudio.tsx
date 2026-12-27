'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check } from 'lucide-react'
import type { PartsVehicle } from '@/lib/previews/specialty/parts-map'
import { TIRE_NAMES, TIRE_SHAPES, TIRE_SPOTS, TREAD_NEW, readTread, tiresLabel, type TireSpot } from '@/lib/previews/specialty/tire-map'
import { explainTirePart, parseTireSize, type TireSize, type TireSizePart } from '@/lib/previews/specialty/tire-size'
import { concernsRequest, onStudio, useConcerns, type Concern } from './concerns-store'
import { StageFrame, StudioSection, VehicleSwitch, bringBack, settle, useNear } from './studio'
import { TireSidewall } from './TireSidewall'
import { radius, useHeading, useSpecialty } from './shared'

type View = 'tires' | 'tread' | 'size'
const VIEWS: Array<{ id: View; label: string; short: string }> = [
  { id: 'tires', label: 'Which tires', short: 'Which' },
  { id: 'tread', label: 'How worn', short: 'How worn' },
  { id: 'size', label: 'Your size', short: 'Size' },
]
const COMMON: Record<PartsVehicle, string> = { car: '225/65R17 102H', truck: '275/65R18 116T' }
const SETS: Array<{ label: string; spots: TireSpot[] }> = [
  { label: 'All four', spots: TIRE_SPOTS },
  { label: 'Front two', spots: ['fd', 'fp'] },
  { label: 'Rear two', spots: ['rd', 'rp'] },
]

const WHICH = 'tire:which'
const TREAD = 'tire:tread'
const SIZE = 'tire:size'
const KIND = 'tire:kind'
const PROBLEM = 'tire:problem:'

const partsOf = (size: TireSize): TireSizePart[] => [
  ...(size.type ? (['type'] as TireSizePart[]) : []), 'width', 'ratio', 'construction', 'rim',
  ...(size.load && size.speed ? (['load', 'speed'] as TireSizePart[]) : []),
]

/** Tire shops: tap the tires, see how worn they are, read the size. All of it ends up in one request. */
export function TireStudio() {
  const { profile } = useSpecialty()
  const heading = useHeading()
  const still = Boolean(useReducedMotion())
  const data = profile.tireStudio
  const list = useConcerns()
  const [vehicle, setVehicle] = useState<PartsVehicle>('car')
  const [view, setView] = useState<View>('tires')
  const [spots, setSpots] = useState<TireSpot[]>([])
  const [last, setLast] = useState<string | null>(null)
  const [depth, setDepth] = useState(6)
  const [typed, setTyped] = useState('')
  const [part, setPart] = useState<TireSizePart>('width')
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [near, wake] = useNear(sectionRef)
  const has = (id: string) => list.some((item) => item.id === id)
  const kind = list.find((item) => item.id === KIND)?.label

  useEffect(() => {
    if (!near) return
    const timer = window.setTimeout(() => ['truck', 'tread-new', 'tread-worn', 'tread-bald'].forEach((name) => { new Image().src = `/tire-studio/${name}.webp` }), 600)
    return () => window.clearTimeout(timer)
  }, [near])

  const put = (concern: Omit<Concern, 'option'> & { option?: string }) => concernsRequest.put({ option: '', ...concern })
  const choose = (next: TireSpot[]) => {
    setSpots(next)
    if (next.length) put({ id: WHICH, area: 'Tires', label: tiresLabel(next) })
    else concernsRequest.remove(WHICH)
  }
  const wear = (next: number) => {
    setDepth(next)
    put({ id: TREAD, area: 'Tread', label: `About ${next}/32 left (${readTread(next).word.toLowerCase()})` })
  }
  const addProblem = (id: string) => {
    const problem = data?.problems.find((item) => item.id === id)
    if (!problem) return
    put({ id: PROBLEM + id, area: 'What’s going on', label: problem.label, option: problem.option })
    setLast(id)
    if (problem.depth !== undefined) wear(problem.depth)
    if (problem.show) setView(problem.show)
  }

  const act = useRef({ choose, addProblem })
  act.current = { choose, addProblem }
  useEffect(() => onStudio((target) => {
    wake()
    if (target.part === 'all') act.current.choose(TIRE_SPOTS)
    if (target.pick) act.current.addProblem(target.pick)
    if (target.view === 'tires' || target.view === 'tread' || target.view === 'size') setView(target.view)
  }), [wake])
  // Taking the tires out of the list or the form clears them on the car too.
  useEffect(() => {
    if (!list.some((item) => item.id === WHICH)) setSpots((current) => (current.length ? [] : current))
    if (!list.some((item) => item.id === SIZE)) setTyped((current) => (parseTireSize(current) ? '' : current))
  }, [list])

  if (!data) return null
  const mine = typed.trim() ? parseTireSize(typed) : null
  const size = mine || parseTireSize(COMMON[vehicle])!
  const shown = partsOf(size).includes(part) ? part : 'width'
  const reading = readTread(depth)
  const info = explainTirePart(shown, size)
  const lastProblem = data.problems.find((item) => item.id === last && has(PROBLEM + item.id))

  const go = (next: View) => { setView(next); bringBack(stageRef.current, still) }
  const type = (value: string) => {
    setTyped(value)
    const read = parseTireSize(value)
    if (read) put({ id: SIZE, area: 'Size', label: read.text })
    else concernsRequest.remove(SIZE)
  }
  // New or used decides which tires they get a price on; the problems decide the rest.
  const optionOf = (picked: Concern[]) => {
    const wanted = data.kinds.find((item) => item.label === kind)?.option || data.option
    const asked = Array.from(new Set(picked.filter((item) => item.id.startsWith(PROBLEM) && item.option !== 'unsure').map((item) => (item.option === data.option ? wanted : item.option))))
    return asked.length > 1 ? data.severalOption : asked[0] || wanted
  }

  const chip = (on: boolean) => `${radius} flex min-h-12 items-center gap-2.5 border px-3 py-2 text-left text-sm font-semibold leading-tight transition ${on ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.25)] text-white' : 'border-white/15 text-white/85 hover:border-white/40'}`
  const next = (label: string, to: View) => (
    <button type="button" data-next={to} onClick={() => go(to)} className="mt-4 flex min-h-11 w-full items-center justify-between border-t border-white/10 pt-3 text-left text-sm font-bold text-[var(--mark)]">
      {label} <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={3} />
    </button>
  )

  return (
    <StudioSection
      id="tire-studio"
      copy={data}
      sectionRef={sectionRef}
      optionOf={optionOf}
      values={() => ({ ...(mine ? { size: mine.text } : {}), ...(spots.length ? { count: String(spots.length) } : {}) })}
      canSend={() => put({ id: 'vehicle-kind', area: 'Vehicle', label: vehicle === 'truck' ? 'Pickup' : 'Car or SUV' })}
      stage={(
        <StageFrame
          stageRef={stageRef}
          tabs={VIEWS}
          active={view}
          onTab={(id) => { setView(id as View); settle(stageRef.current, still) }}
          footer={(
            <div className="border-t border-white/10 bg-[var(--bg)] p-2.5">
              {view === 'tires' && (
                <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Quick picks">
                  {SETS.map((item) => {
                    const on = spots.length === item.spots.length && item.spots.every((spot) => spots.includes(spot))
                    return <button key={item.label} type="button" data-set={item.spots.length} aria-pressed={on} onClick={() => choose(on ? [] : item.spots)} className={`${chip(on)} justify-center text-center`}>{item.label}</button>
                  })}
                </div>
              )}
              {view === 'tread' && (
                <label className="flex h-12 items-center gap-3 px-1.5 text-sm font-bold text-white/80">
                  New
                  <input type="range" min={0} max={TREAD_NEW} step={1} value={TREAD_NEW - depth} onChange={(event) => wear(TREAD_NEW - Number(event.target.value))} aria-label="How worn are they?" aria-valuetext={`${depth}/32 of an inch left, ${reading.word}`} className="h-12 w-full min-w-0 cursor-pointer accent-[var(--brand)]" />
                  Bald
                </label>
              )}
              {view === 'size' && (
                <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Parts of the size">
                  {partsOf(size).map((item) => (
                    <button key={item} type="button" aria-pressed={shown === item} onClick={() => setPart(item)} className={`${chip(shown === item)} shrink-0 whitespace-nowrap`}>{explainTirePart(item, size).label}</button>
                  ))}
                </div>
              )}
            </div>
          )}
        >
          <div aria-hidden className="absolute inset-0 bg-[#0c0c0e]" />
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_60%,rgba(var(--brand-rgb),0.3),transparent_66%)]" />
          {near && (
            <motion.div key={view === 'tires' ? vehicle : view} initial={still ? false : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }} className="absolute inset-0">
              {view === 'tires' && <FourTires vehicle={vehicle} spots={spots} still={still} onTap={(spot) => { choose(spots.includes(spot) ? spots.filter((item) => item !== spot) : [...spots, spot]); settle(stageRef.current, still) }} />}
              {view === 'tread' && <Tread depth={depth} screw={has(`${PROBLEM}screw`)} still={still} />}
              {view === 'size' && <TireSidewall size={size} active={shown} onSelect={setPart} className="absolute left-1/2 top-12 w-[min(112%,680px)] -translate-x-1/2 sm:top-14" />}
            </motion.div>
          )}
          {view === 'tread' && <PennyTest depth={depth} still={still} />}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
            <p className={`${heading} pt-2 text-xl leading-none text-white [text-shadow:0_1px_8px_#000] sm:text-3xl`} aria-live="polite">
              {view === 'tires' ? (spots.length ? tiresLabel(spots) : data.tapTitle) : view === 'tread' ? `${depth}/32 left` : mine ? mine.text : 'It’s on the sidewall'}
            </p>
            {view === 'tires' && <VehicleSwitch vehicle={vehicle} onPick={setVehicle} />}
          </div>
        </StageFrame>
      )}
      side={(
        <div data-detail className={`${radius} border border-white/10 bg-[var(--bg)] p-4 md:p-5`}>
          <motion.div key={view} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            {view === 'tires' && (
              <>
                <p className={`${heading} text-3xl text-white`}>{data.askTitle}</p>
                <div className="mt-3 grid grid-cols-2 gap-1.5">
                  {data.problems.map((item) => {
                    const on = has(PROBLEM + item.id)
                    return (
                      <button key={item.id} type="button" data-symptom={item.id} aria-pressed={on} onClick={() => { if (on) concernsRequest.remove(PROBLEM + item.id); else { addProblem(item.id); if (item.show) bringBack(stageRef.current, still) } }} className={chip(on)}>
                        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${on ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/35'}`}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}</span>
                        {item.label}
                      </button>
                    )
                  })}
                </div>
                {lastProblem && <p className="mt-3 text-sm leading-relaxed text-white/80">{lastProblem.text}</p>}
                {data.kinds.length > 0 && <Kinds kinds={data.kinds} title={data.kindTitle} value={kind} onPick={(label) => (kind === label ? concernsRequest.remove(KIND) : put({ id: KIND, area: 'New or used', label }))} />}
                {next('See how worn they are', 'tread')}
              </>
            )}
            {view === 'tread' && (
              <>
                <p className={`${heading} text-3xl text-white`}>{reading.word}</p>
                <p className="mt-2 text-[15px] leading-relaxed text-white/80">{reading.text}</p>
                <p className="mt-3 text-sm leading-relaxed text-white/70">Try it on yours: push a penny into the groove, Lincoln’s head first, and slide until it matches.</p>
                {lastProblem?.show === 'tread' && <p className="mt-3 border-t border-white/10 pt-3 text-sm leading-relaxed text-white/80">{lastProblem.text}</p>}
                {next('Find your size', 'size')}
              </>
            )}
            {view === 'size' && (
              <>
                <label htmlFor="tire-studio-size" className={`${heading} block text-3xl text-white`}>Type yours in</label>
                <input id="tire-studio-size" value={typed} onChange={(event) => type(event.target.value)} placeholder={size.text.split(' ')[0]} autoComplete="off" autoCapitalize="characters" spellCheck={false} className={`${radius} mt-3 h-14 w-full border border-white/20 bg-black/30 px-4 text-xl font-bold tracking-wide text-white placeholder:text-white/45 outline-none transition focus:border-[var(--mark)]`} />
                {typed.trim().length > 6 && !mine && <p className="mt-2 text-sm text-white/75">It reads like 225/65R17 on the side of the tire. A photo works too, you can add one in the next step.</p>}
                <div className="mt-4 border-t border-white/10 pt-3.5">
                  <p className="text-sm font-semibold text-white/70">{info.label}</p>
                  <p className={`${heading} mt-0.5 text-2xl text-white`}>{info.value}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/75">{info.text}</p>
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    />
  )
}

function Kinds({ kinds, title, value, onPick }: { kinds: Array<{ label: string }>; title: string; value?: string; onPick: (label: string) => void }) {
  return (
    <div className="mt-4 border-t border-white/10 pt-3.5">
      <p className="text-sm font-semibold text-white/75">{title}</p>
      <div className={`${radius} mt-2 grid overflow-hidden border border-white/20`} style={{ gridTemplateColumns: `repeat(${kinds.length}, minmax(0, 1fr))` }} role="group" aria-label={title}>
        {kinds.map((item) => (
          <button key={item.label} type="button" data-kind={item.label} aria-pressed={value === item.label} onClick={() => onPick(item.label)} className={`h-12 px-2 text-sm font-bold transition ${value === item.label ? 'bg-[var(--accent)] text-[var(--bg)]' : 'text-white/80 hover:text-white'}`}>{item.label}</button>
        ))}
      </div>
    </div>
  )
}

/** A see-through car with four real tires. The picked ones light up. */
function FourTires({ vehicle, spots, still, onTap }: { vehicle: PartsVehicle; spots: TireSpot[]; still: boolean; onTap: (spot: TireSpot) => void }) {
  const id = useId().replace(/:/g, '')
  const shapes = TIRE_SHAPES[vehicle]
  const box = 'absolute inset-x-0 bottom-1 top-8 h-[calc(100%-2.25rem)] w-full sm:bottom-3 sm:top-6'
  return (
    <>
      <svg viewBox="190 44 910 640" className={`${box} mix-blend-screen`} aria-hidden>
        <image href={`/tire-studio/${vehicle}.webp`} width="1280" height="720" />
      </svg>
      <svg viewBox="190 44 910 640" className={`${box} select-none overflow-visible`} role="group" aria-label="Tap the tires">
        <defs>
          {TIRE_SPOTS.map((spot) => <clipPath key={spot} id={`${id}-${spot}`}><path d={shapes[spot].d} /></clipPath>)}
          <filter id={`${id}-glow`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="14" /></filter>
        </defs>
        {TIRE_SPOTS.map((spot, index) => {
          const on = spots.includes(spot)
          const { d, c } = shapes[spot]
          return (
            <g key={spot}>
              {on && (
                <motion.g className="pointer-events-none" initial={still ? false : { opacity: 0, scale: 1.12 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 22 }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
                  <path d={d} fill="none" stroke="var(--brand)" strokeWidth="22" filter={`url(#${id}-glow)`} />
                  <g clipPath={`url(#${id}-${spot})`}>
                    <image href={`/tire-studio/${vehicle}.webp`} width="1280" height="720" style={{ filter: 'brightness(1.45) contrast(1.05)' }} />
                    <path d={d} fill="var(--brand)" opacity="0.2" />
                  </g>
                  <path d={d} fill="none" stroke="var(--mark)" strokeWidth="4.500" />
                  <circle cx={c[0]} cy={c[1]} r="21" fill="var(--brand)" stroke="#fff" strokeWidth="3" />
                  <path d={`M${c[0] - 9} ${c[1] + 1}l6.500 6.500 12-14`} fill="none" stroke="var(--on-brand)" strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round" />
                </motion.g>
              )}
              {!on && (
                <g className="pointer-events-none">
                  <circle cx={c[0]} cy={c[1]} r="10" fill="var(--brand)" stroke="#fff" strokeWidth="2.500" />
                  {!spots.length && (
                    <circle cx={c[0]} cy={c[1]} r="10" fill="none" stroke="var(--mark)" strokeWidth="3" className="motion-reduce:hidden">
                      <animate attributeName="r" values="10;40" dur="1.900s" begin={`${index * 0.3}s`} repeatCount="indefinite" />
                      <animate attributeName="opacity" values="0.900;0" dur="1.900s" begin={`${index * 0.3}s`} repeatCount="indefinite" />
                    </circle>
                  )}
                </g>
              )}
              <path
                d={d}
                data-tire={spot}
                fill="#fff"
                fillOpacity="0"
                stroke="#fff"
                strokeWidth="4"
                role="button"
                tabIndex={0}
                aria-label={TIRE_NAMES[spot]}
                aria-pressed={on}
                onClick={() => onTap(spot)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onTap(spot) } }}
                className="cursor-pointer outline-none transition-[stroke-opacity] duration-150 [-webkit-tap-highlight-color:transparent] [stroke-opacity:0] hover:[stroke-opacity:0.7] focus-visible:[stroke-opacity:1]"
              />
            </g>
          )
        })}
      </svg>
    </>
  )
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))

/** The same tire new, worn and bald on top of each other; the slider fades between them. */
function Tread({ depth, screw, still }: { depth: number; screw: boolean; still: boolean }) {
  const fade = { transition: still ? undefined : 'opacity 320ms linear' }
  return (
    <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" role="img" aria-label={`Tire tread with ${depth}/32 of an inch left`}>
      {/* A small turn with every step, like rolling the tire to look at the next bit. */}
      <g style={{ transform: `translateY(${(5 - depth) * 5}px) scale(1.09)`, transformOrigin: '640px 360px', transition: still ? undefined : 'transform 420ms cubic-bezier(0.2,0.8,0.2,1)' }}>
        <image href="/tire-studio/tread-new.webp" width="1280" height="720" />
        <image href="/tire-studio/tread-worn.webp" width="1280" height="720" style={{ opacity: clamp((9 - depth) / 6), ...fade }} />
        <image href="/tire-studio/tread-bald.webp" width="1280" height="720" style={{ opacity: clamp((3 - depth) / 3), ...fade }} />
        {screw && (
          <motion.g initial={still ? false : { opacity: 0, scale: 2 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
            <image href="/tire-studio/screw.webp" x="462" y="300" width="124" height="124" />
          </motion.g>
        )}
      </g>
      <rect width="1280" height="720" fill="url(#tread-shade)" />
      <defs><linearGradient id="tread-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c0c0e" stopOpacity="0.750" /><stop offset="0.300" stopColor="#0c0c0e" stopOpacity="0" /><stop offset="0.750" stopColor="#0c0c0e" stopOpacity="0" /><stop offset="1" stopColor="#0c0c0e" stopOpacity="0.600" /></linearGradient></defs>
    </svg>
  )
}

/** Cut-away of the penny test. The coin is 19 mm across and the groove is drawn to the same scale. */
function PennyTest({ depth, still }: { depth: number; still: boolean }) {
  const scale = 120 / 19.05
  const top = 128 - depth * 0.794 * scale
  const move = still ? undefined : 'transform 320ms ease-out'
  return (
    <figure className={`${radius} absolute bottom-2.5 right-2.5 w-[132px] overflow-hidden border border-white/20 bg-[#1b1b1e] shadow-xl shadow-black/60 sm:bottom-4 sm:right-4 sm:w-[210px]`}>
      <svg viewBox="0 0 180 150" className="block w-full" aria-hidden>
        <image href="/tire-studio/penny.webp" x="30" y="8" width="120" height="120" transform="rotate(180 90 68)" />
        <rect y="128" width="180" height="22" fill="#0a0a0b" />
        <g style={{ transform: `translateY(${top}px)`, transition: move }}>
          <rect width="180" height="150" fill="#2b2c30" />
          <rect width="180" height="3" fill="#6b6d74" />
          {[22, 58, 94, 130, 166].map((x) => <rect key={x} x={x} y="3" width="2" height="150" fill="#17181a" />)}
        </g>
      </svg>
      <figcaption className="border-t border-white/10 bg-black/50 px-2 py-1.5 text-[11px] font-semibold leading-tight text-white/85 sm:px-3 sm:text-xs" aria-live="polite">
        {depth <= 2 ? 'His whole head shows' : depth <= 4 ? 'Just covers his hair' : 'His head is covered'}
      </figcaption>
    </figure>
  )
}
