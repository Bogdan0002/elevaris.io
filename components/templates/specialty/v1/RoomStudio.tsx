'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Bath, BedDouble, Check, ChevronsLeftRight, CloudRain, CloudOff, Minus, Plus, RotateCcw, Sparkles } from 'lucide-react'
import { GUTTER_SHAPE, ROOM_AIR, ROOM_NAMES, ROOM_SCENES } from '@/lib/previews/specialty/room-map'
import type { RoomKey } from '@/lib/previews/specialty/types'
import { concernsRequest, onStudio, useConcerns } from './concerns-store'
import { WashStage, load, type WashHandle } from './WashStage'
import { StageFrame, StudioSection, settle, useNear } from './studio'
import { Atmosphere } from './Atmosphere'
import { Icon, radius, useHeading, useSpecialty } from './shared'

const dirtyArt = (room: RoomKey) => `/room-studio/${room}-dirty.webp`
const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** Cleaners: the visitor wipes a dirty room, then puts their own cleaning together. */
export function RoomStudio() {
  const { profile } = useSpecialty()
  const heading = useHeading()
  const still = Boolean(useReducedMotion())
  // The server does not know this setting, so the first render must match its version.
  const [moving, setMoving] = useState(true)
  useEffect(() => setMoving(!still), [still])
  const data = profile.roomStudio
  const list = useConcerns()
  const [room, setRoom] = useState<RoomKey>(data?.rooms[0] || 'kitchen')
  const [touched, setTouched] = useState(false)
  const [done, setDone] = useState<Partial<Record<RoomKey, boolean>>>({})
  const [percent, setPercent] = useState(0)
  const [compare, setCompare] = useState(false)
  const [flash, setFlash] = useState<{ parts: RegExp; at: number; label: string } | null>(null)
  const [auto, setAuto] = useState<string | null>(null)
  const [rain, setRain] = useState(true)
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const wash = useRef<WashHandle>(null)
  const [near, wake] = useNear(sectionRef)

  const has = (id: string) => list.some((item) => item.id === id)
  const valueOf = (group: string) => list.find((item) => item.id.startsWith(`${group}:`))
  const kind = valueOf('kind')?.option
  const level = data?.levels.find((item) => has(`level:${item.id}`))
  /** Gutters, windows, carpets and the rest bring their own questions. */
  const own = Boolean(data?.tool)
  const isOffice = own ? false : kind ? kind === 'office' : data?.kinds[0]?.id === 'office'
  const asksRooms = own ? false : kind ? Boolean(data?.homeKinds.includes(kind)) : !isOffice
  const asksOften = own ? false : !kind || kind === data?.repeatKind || kind === 'office'

  useEffect(() => {
    if (!near || !data) return
    const timer = window.setTimeout(() => data.rooms.forEach((item) => {
      void load(dirtyArt(item)).catch(() => undefined)
      void load(ROOM_SCENES[item].image).catch(() => undefined)
    }), 600)
    return () => window.clearTimeout(timer)
  }, [near, data])

  /** One answer per group: picking another one replaces it, picking the same one takes it back. */
  const choose = (group: string, area: string, label: string, option = '', value = slug(label)) => {
    const id = `${group}:${value}`
    const same = has(id)
    concernsRequest.list().filter((item) => item.id.startsWith(`${group}:`)).forEach((item) => concernsRequest.remove(item.id))
    if (!same) concernsRequest.put({ id, area, label, option })
    return !same
  }
  const pickKind = (id: string, keep = false) => {
    const found = data?.kinds.find((item) => item.id === id)
    if (!found || (keep && kind === id)) return
    if (!choose('kind', own ? 'What you need' : 'Cleaning', found.label, id, id)) return
    if (own) {
      const gone = [...(data?.counters || []), ...(data?.choices || [])].filter((item) => item.kinds && !item.kinds.includes(id)).map((item) => `${item.group}:`)
      concernsRequest.list().filter((item) => gone.some((group) => item.id.startsWith(group))).forEach((item) => concernsRequest.remove(item.id))
      if (found.room && data?.rooms.includes(found.room)) { setRoom(found.room); setCompare(false) }
      return
    }
    // Answers that don't belong to this kind of cleaning go away with it.
    if (!data?.homeKinds.includes(id)) ['beds', 'baths'].forEach((group) => concernsRequest.list().filter((item) => item.id.startsWith(`${group}:`)).forEach((item) => concernsRequest.remove(item.id)))
    if (id !== data?.repeatKind && id !== 'office') concernsRequest.list().filter((item) => item.id.startsWith('often:')).forEach((item) => concernsRequest.remove(item.id))
    if (id !== 'office') concernsRequest.list().filter((item) => item.id.startsWith('size:')).forEach((item) => concernsRequest.remove(item.id))
    if (id === 'office' && data?.rooms.includes('office') && room !== 'office') setRoom('office')
  }
  const toggleExtra = (id: string, show = true) => {
    const extra = data?.extras.find((item) => item.id === id)
    if (!extra) return
    if (has(`extra:${id}`)) return concernsRequest.remove(`extra:${id}`)
    concernsRequest.put({ id: `extra:${id}`, area: 'Extras', label: extra.label, option: '' })
    if (!show || !extra.room || !data?.rooms.includes(extra.room)) return
    const at = Date.now()
    setRoom(extra.room)
    setCompare(false)
    setTouched(true)
    setFlash({ parts: extra.part ? new RegExp(`^${extra.part}$`) : /^$/, at, label: extra.label })
    setAuto(`${extra.room}#${at}`)
  }

  /** A color for the gutters: shows it on the whole house, clean. */
  const pickColor = (label: string) => {
    if (!data?.colors || !choose('color', data.colors.area, label)) return
    if (!data.rooms.includes(data.colors.room)) return
    setRoom(data.colors.room)
    setCompare(false)
    setTouched(true)
    setAuto(`${data.colors.room}#${Date.now()}`)
  }

  const latest = useRef({ pickKind, toggleExtra, has })
  latest.current = { pickKind, toggleExtra, has }
  useEffect(() => onStudio((target) => {
    wake()
    if (target.view && data?.rooms.includes(target.view as RoomKey)) setRoom(target.view as RoomKey)
    if (!target.pick) return
    if (data?.kinds.some((item) => item.id === target.pick)) latest.current.pickKind(target.pick, true)
    else if (!latest.current.has(`extra:${target.pick}`)) latest.current.toggleExtra(target.pick)
  }), [wake, data])

  if (!data) return null
  const isClean = Boolean(done[room])
  const names = { ...ROOM_NAMES, ...data.roomNames }
  const extras = data.extras.filter((item) => Boolean(item.office) === Boolean(isOffice))
  const spots = extras.filter((item) => item.room === room && item.part).flatMap((item) => {
    const found = ROOM_SCENES[room].parts.find((entry) => entry.key === item.part)
    return found ? [{ id: item.id, label: item.label, at: found.center, on: has(`extra:${item.id}`) }] : []
  })
  const chip = (on: boolean) => `${radius} min-h-11 border px-3 py-2 text-left text-sm font-semibold leading-tight transition ${on ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.2)] text-white' : 'border-white/15 text-white/85 hover:border-white/40'}`

  const air = ROOM_AIR[room]
  const tint = data.colors && room === data.colors.room && data.colors.items.find((item) => has(`color:${slug(item.label)}`))
  const asks = <T extends { kinds?: string[] }>(item: T) => !item.kinds || item.kinds.includes(kind || data.kinds[0]?.id || '')

  const counter = (group: string, one: string, many: string, max: number, mark?: string) => {
    const count = Number(valueOf(group)?.id.split(':')[1] || 0)
    const set = (next: number) => {
      concernsRequest.list().filter((item) => item.id.startsWith(`${group}:`)).forEach((item) => concernsRequest.remove(item.id))
      if (next > 0) concernsRequest.put({ id: `${group}:${next}`, area: 'Your place', label: `${next}${next === max ? '+' : ''} ${next === 1 ? one : many}`, option: '' })
    }
    const Mark = group === 'beds' ? BedDouble : Bath
    return (
      <div key={group} className={`${radius} flex items-center justify-between gap-1 border border-white/15 p-1`} role="group" aria-label={many}>
        <button type="button" aria-label={`Fewer ${many}`} disabled={!count} onClick={() => set(count - 1)} className="flex h-11 w-10 shrink-0 items-center justify-center text-white/80 transition enabled:hover:text-white disabled:opacity-30"><Minus className="h-4 w-4" strokeWidth={3} /></button>
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-white" aria-live="polite">{mark ? <Icon name={mark} className="h-4 w-4 shrink-0 text-[var(--mark)]" /> : <Mark className="h-4 w-4 shrink-0 text-[var(--mark)]" />}<span data-count={group}>{count ? `${count}${count === max ? '+' : ''}` : mark ? '' : '?'}</span>{mark && <span className="truncate text-[13px] text-white/75">{count === 1 ? one : many}</span>}</span>
        <button type="button" aria-label={`More ${many}`} disabled={count >= max} onClick={() => set(count + 1)} className="flex h-11 w-10 shrink-0 items-center justify-center text-white/80 transition enabled:hover:text-white disabled:opacity-30"><Plus className="h-4 w-4" strokeWidth={3} /></button>
      </div>
    )
  }

  return (
    <StudioSection
      id="room-studio"
      copy={data}
      sectionRef={sectionRef}
      optionOf={() => kind || (isOffice ? 'office' : data.severalOption)}
      stage={(
        <StageFrame
          stageRef={stageRef}
          tabs={data.rooms.map((id) => ({ id, label: names[id], short: names[id].replace(' room', '') }))}
          active={room}
          onTab={(id) => { setRoom(id as RoomKey); setCompare(false); setFlash(null); settle(stageRef.current, still) }}
          footer={(
            <div className="border-t border-white/10 bg-[var(--bg)] p-3">
              <p className="mb-2 text-xs font-semibold text-white/70">{data.levelTitle}</p>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="How dirty is it">
                {data.levels.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-level={item.id}
                    aria-pressed={level?.id === item.id}
                    onClick={() => choose('level', 'How it looks', item.label, '', item.id)}
                    className={`${radius} min-h-11 border px-2 py-1.5 text-[13px] font-semibold leading-tight transition ${level?.id === item.id ? 'border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.2)] text-white' : 'border-white/15 text-white/75 hover:border-white/40'}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        >
          {near && (
            <WashStage
              ref={wash}
              scene={ROOM_SCENES[room]}
              inside
              wipe
              spots={spots}
              onSpot={(id) => toggleExtra(id, false)}
              flash={flash}
              auto={auto}
              compare={compare}
              onProgress={setPercent}
              dirty={dirtyArt(room)}
              sceneKey={room}
              amount={level?.amount ?? 1}
              still={still}
              onTouch={() => setTouched(true)}
              onDone={() => setDone((value) => ({ ...value, [room]: true }))}
              tool={data.tool}
            >
              {tint && isClean && !compare && (
                <svg viewBox="0 0 1280 720" className="pointer-events-none absolute inset-0 h-full w-full [mix-blend-mode:multiply]" aria-hidden>
                  <motion.path data-tint={tint.color} d={GUTTER_SHAPE} initial={{ opacity: 0 }} animate={{ opacity: 1, fill: tint.color }} transition={{ duration: still ? 0 : 0.45 }} />
                </svg>
              )}
              {air?.rain && rain && <div aria-hidden className="pointer-events-none absolute inset-0 bg-[#1c2c3b]/20" />}
              {air && moving && <Atmosphere air={air} clean={isClean ? 1 : percent / 100} on={!compare && (!air.rain || rain)} size={ROOM_SCENES[room].size} />}
            </WashStage>
          )}
          <p className={`${heading} ${radius} pointer-events-none absolute left-3 top-4 bg-black/65 px-3.5 py-2.5 text-lg text-white backdrop-blur sm:text-2xl`} aria-live="polite">
            {isClean ? (spots.length ? data.doneTitle : 'All clean') : touched && percent > 0 ? data.wipingTitle : data.dragTitle}
            {touched && !isClean && percent > 0 && <span data-percent className="ml-2 text-[var(--mark)]">{percent}%</span>}
          </p>
          <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-black/20"><div className="h-full bg-[var(--brand)] transition-[width] duration-200" style={{ width: `${isClean ? 100 : percent}%` }} /></div>
          {flash && (
            <motion.p key={flash.at} data-flash-label initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 3.6, times: [0, 0.08, 0.85, 1] }} className={`${radius} pointer-events-none absolute bottom-3 left-3 hidden items-center gap-2 bg-[var(--brand)] px-3 py-2 text-[13px] font-bold text-[var(--on-brand)] shadow-lg sm:flex`}><Check className="h-4 w-4" strokeWidth={3} /> {flash.label}</motion.p>
          )}
          {air?.rain && moving && (
            <button type="button" data-tool="rain" aria-pressed={rain} onClick={() => setRain((value) => !value)} className={`${radius} absolute right-3 top-4 flex h-11 items-center gap-2 border border-white/25 bg-black/65 px-3 text-[13px] font-bold text-white backdrop-blur transition hover:border-white/70`}>
              {rain ? <CloudOff className="h-4 w-4" /> : <CloudRain className="h-4 w-4" />}<span className="hidden sm:inline">{rain ? 'Stop the rain' : data.rainLabel}</span><span className="sr-only sm:hidden">{rain ? 'Stop the rain' : data.rainLabel}</span>
            </button>
          )}
          {data.tankLabel && <Tank label={data.tankLabel} full={isClean ? 100 : percent} still={still} />}
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-end gap-2">
            {isClean && (
              <button type="button" data-compare-toggle aria-pressed={compare} onClick={() => { setCompare((value) => !value); setFlash(null) }} className={`${radius} pointer-events-auto flex h-11 items-center gap-2 border px-4 text-[13px] font-bold backdrop-blur transition ${compare ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/25 bg-black/65 text-white hover:border-white/70'}`}>
                <ChevronsLeftRight className="h-4 w-4" /> Before / after
              </button>
            )}
            <button
              type="button"
              data-wash-all
              onClick={() => {
                setTouched(true)
                setCompare(false)
                if (isClean) {
                  wash.current?.dirtyAgain()
                  setDone((value) => ({ ...value, [room]: false }))
                } else wash.current?.washAll()
              }}
              className={`${radius} pointer-events-auto flex h-11 items-center gap-2 border border-white/25 bg-black/65 px-4 text-[13px] font-bold text-white backdrop-blur transition hover:border-white/70`}
            >
              {isClean ? <><RotateCcw className="h-4 w-4" /> <span className="sm:hidden">Again</span><span className="hidden sm:inline">{data.againLabel || 'Mess it up again'}</span></> : <><Sparkles className="h-4 w-4" /> {data.autoLabel || 'Clean it for me'}</>}
            </button>
          </div>
        </StageFrame>
      )}
      side={(
        <div className={`${radius} border border-white/10 bg-[var(--bg)] p-4 md:p-5`}>
          <p className={`${heading} flex items-center gap-2 text-2xl text-white`}><Sparkles className="h-5 w-5 text-[var(--mark)]" /> {data.planTitle}</p>
          <p className="mb-1.5 mt-3.5 text-xs font-semibold text-white/65">{data.kindTitle}</p>
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Kind of cleaning">
            {data.kinds.map((item) => <button key={item.id} type="button" data-kind={item.id} aria-pressed={kind === item.id} onClick={() => pickKind(item.id)} className={chip(kind === item.id)}>{item.label}</button>)}
          </div>
          {data.counters?.some(asks) && (
            <div className="mt-3.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {data.counters.filter(asks).map((item) => counter(item.group, item.one, item.many, item.max, item.icon))}
            </div>
          )}
          {data.choices?.filter(asks).map((item) => (
            <div key={item.group}>
              <p className="mb-1.5 mt-3.5 text-xs font-semibold text-white/65">{item.title}</p>
              <div className={`grid gap-1.5 ${item.items.length % 3 === 2 || item.items.length === 4 || item.items.some((label) => label.length > 13) ? 'grid-cols-2' : 'grid-cols-3'}`} role="group" aria-label={item.title}>
                {item.items.map((label) => <button key={label} type="button" data-pick={slug(label)} aria-pressed={has(`${item.group}:${slug(label)}`)} onClick={() => choose(item.group, item.area, label)} className={`${chip(has(`${item.group}:${slug(label)}`))} !text-[13px]`}>{label}</button>)}
              </div>
            </div>
          ))}
          {data.colors && (
            <>
              <p className="mb-1.5 mt-3.5 text-xs font-semibold text-white/65">{data.colors.title}</p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={data.colors.title}>
                {data.colors.items.map((item) => (
                  <button key={item.label} type="button" data-color={slug(item.label)} aria-pressed={has(`color:${slug(item.label)}`)} onClick={() => pickColor(item.label)} className={`${chip(has(`color:${slug(item.label)}`))} flex items-center gap-2 !py-1.5 !text-[13px]`}>
                    <span className="h-5 w-5 shrink-0 rounded-full border border-black/20 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]" style={{ background: item.color }} />{item.label}
                  </button>
                ))}
              </div>
            </>
          )}
          {asksRooms && (
            <>
              <p className="mb-1.5 mt-3.5 text-xs font-semibold text-white/65">Bedrooms and bathrooms</p>
              <div className="grid grid-cols-2 gap-1.5">
                {counter('beds', 'bedroom', 'bedrooms', 6)}
                {counter('baths', 'bathroom', 'bathrooms', 5)}
              </div>
            </>
          )}
          {isOffice && (
            <>
              <p className="mb-1.5 mt-3.5 text-xs font-semibold text-white/65">How big is it?</p>
              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Size">
                {data.sizes.map((item) => <button key={item} type="button" data-pick={slug(item)} aria-pressed={has(`size:${slug(item)}`)} onClick={() => choose('size', 'Your place', item)} className={chip(has(`size:${slug(item)}`))}>{item}</button>)}
              </div>
            </>
          )}
          {asksOften && (
            <>
              <p className="mb-1.5 mt-3.5 text-xs font-semibold text-white/65">How often?</p>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="How often">
                {data.often.map((item) => <button key={item} type="button" data-pick={slug(item)} aria-pressed={has(`often:${slug(item)}`)} onClick={() => choose('often', 'How often', item)} className={`${chip(has(`often:${slug(item)}`))} !px-2 !text-center !text-[13px]`}>{item}</button>)}
              </div>
            </>
          )}
          <p className="mb-1.5 mt-3.5 text-xs font-semibold text-white/65">{data.extrasTitle || 'Extras'}</p>
          <div className="flex flex-wrap gap-1.5">
            {extras.map((item) => {
              const on = has(`extra:${item.id}`)
              return (
                <button key={item.id} type="button" data-choice={item.id} aria-pressed={on} onClick={() => toggleExtra(item.id)} className={`${chip(on)} flex items-center gap-2 !py-1.5 !text-[13px]`}>
                  {on ? <Check className="h-3.5 w-3.5 text-[var(--mark)]" strokeWidth={3.5} /> : <Plus className="h-3.5 w-3.5 text-white/60" strokeWidth={3} />}
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>
      )}
    />
  )
}

/** Fills up with what the carpet machine pulls out. */
function Tank({ label, full, still }: { label: string; full: number; still: boolean }) {
  return (
    <div data-tank={full} aria-hidden className="pointer-events-none absolute right-3 top-4 flex flex-col items-center gap-1">
      <div className="relative h-24 w-14 overflow-hidden rounded-b-xl rounded-t-md border-2 border-white/80 bg-white/20 shadow-lg backdrop-blur-sm sm:h-36 sm:w-20">
        <div className="absolute inset-x-0 bottom-0 transition-[height] duration-300" style={{ height: `${full ? 6 + full * 0.8 : 0}%`, background: 'linear-gradient(#8a6a45, #4a3520)' }}>
          <motion.svg viewBox="0 0 160 12" preserveAspectRatio="none" className="absolute -top-2 left-0 h-3 w-[200%]" animate={still ? undefined : { x: ['0%', '-50%'] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}><path d="M0 8Q20 0 40 8T80 8T120 8T160 8V12H0Z" fill="#8a6a45" /></motion.svg>
        </div>
        <span className="absolute inset-y-2 left-1.5 w-1.5 rounded-full bg-white/40" />
      </div>
      <span className="rounded bg-black/65 px-2 py-0.5 text-[11px] font-bold text-white">{label}</span>
    </div>
  )
}
