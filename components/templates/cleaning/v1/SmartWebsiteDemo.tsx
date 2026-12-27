'use client'

import { useCallback, useEffect, useRef, useState, type MouseEvent, type MutableRefObject, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight, CalendarCheck, Camera, Check, CheckCheck, ChevronDown, Globe, Inbox, Lock, MapPin, MessageSquare,
  Moon, Pause, Phone, PhoneMissed, PhoneOff, Play, RotateCcw, Search, Star,
} from 'lucide-react'
import { OFFER_UI_VERSION as uiVersion, PREVIEW_OFFER } from '@/lib/constants/offer'
import { previewPrice } from '@/lib/constants/preview-price'
import type { OfferContext } from '@/lib/previews/offer-context'
import type { DemoRun } from '@/lib/previews/smart-demo'
import { STAGES, type Transition } from '@/lib/previews/smart-events'
import { trackPreviewEvent } from '@/lib/previews/track'
import { buildValueOfferCopy, type SmartWebsiteCopy } from '@/lib/previews/value-offer'
import { useLocale } from '../../specialty/v1/locale'

// Only parts businesses show the vehicle, so nobody else downloads it.
const PartPick = dynamic(() => import('./PartPick').then((module) => module.PartPick), { ssr: false })

const LightPick = dynamic(() => import('./LightPick').then((module) => module.LightPick), { ssr: false })

const WashPick = dynamic(() => import('./StudioPick').then((module) => module.WashPick), { ssr: false })
const DamagePick = dynamic(() => import('./StudioPick').then((module) => module.DamagePick), { ssr: false })
const BuildPick = dynamic(() => import('../../specialty/v1/truck/TruckRender').then((module) => module.BuildPick), { ssr: false })
const EditionPick = dynamic(() => import('../../specialty/v1/truck/edition/RamRender').then(m => m.EditionPick), { ssr: false })

const ENGAGE_MS = 15000
const RING_MS = 4500
const PRICE_SEEN_MS = 500

type SceneKey = keyof SmartWebsiteCopy['scenes']
const SCENES: Array<{ key: SceneKey; ms: number }> = [
  { key: 'search', ms: 6500 },
  { key: 'site', ms: 8500 },
  { key: 'missed', ms: 13500 },
  { key: 'inbox', ms: 7000 },
  { key: 'review', ms: 8000 },
]
const RECAP = SCENES.length
const RECAP_ICONS = { search: Search, site: Globe, missed: PhoneMissed, inbox: Inbox, review: Star }
const GRADIENT = 'bg-gradient-to-r from-[#FF6A55] to-[#7B63FF]'

/** What the prospect is already looking at behind the panel, so the demo shows their own site. */
interface SiteLook {
  image?: string
  /** Background of the page's main button, used when the page has no photo. */
  brand?: string
  headline?: string
}

interface SceneProps {
  copy: SmartWebsiteCopy
  context: OfferContext
  site: SiteLook
  still: boolean
  /** Tells the analytics what just appeared. */
  onSeen: (substep: string) => void
}

export function SmartWebsiteDemo({
  context, attributionId, run, source, checkoutHref, onCheckout, onContact, onReplay,
}: {
  context: OfferContext
  attributionId?: string
  /** Measures this viewing. It only listens and is empty when the visit is not measured. */
  run: MutableRefObject<DemoRun | null>
  source: string
  checkoutHref: string
  onCheckout: (event: MouseEvent<HTMLAnchorElement>) => void
  onContact: () => void
  onReplay: () => void
}) {
  const { lang, tx } = useLocale()
  const copy = buildValueOfferCopy({ ...context, lang })
  const still = Boolean(useReducedMotion())
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [missed, setMissed] = useState(false)
  const [site, setSite] = useState<SiteLook>({})
  const furthest = useRef(0)
  const auto = playing && !still

  useEffect(() => setSite(readSiteLook()), [])

  const go = useCallback((next: number, how?: Transition) => {
    const target = Math.max(0, Math.min(RECAP, next))
    if (how) run.current?.moveTo(STAGES[target], how)
    setMissed(false)
    setIndex(target)
  }, [run])

  const onSeen = useCallback((substep: string) => run.current?.substep(substep), [run])

  useEffect(() => run.current?.setAutoplay(!still), [run, still])

  useEffect(() => {
    if (!attributionId) return
    let visibleMs = 0
    const tick = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      visibleMs += 1000
      if (visibleMs < ENGAGE_MS) return
      window.clearInterval(tick)
      trackPreviewEvent('offer_engaged', attributionId, { source, uiVersion })
    }, 1000)
    return () => window.clearInterval(tick)
  }, [attributionId, source])

  // Reuses offer_scroll as demo progress: 25/50/75 = scenes 2/3/4 reached, 100 = the recap.
  useEffect(() => {
    if (index <= furthest.current) return
    const depths: Record<number, number> = { 1: 25, 2: 50, 3: 75, [RECAP]: 100 }
    furthest.current = index
    if (depths[index]) trackPreviewEvent('offer_scroll', attributionId, { source, uiVersion, depth: depths[index] })
  }, [index, attributionId, source])

  const scene = SCENES[index]
  const sceneCopy = scene ? copy.scenes[scene.key] : null
  const title = scene?.key === 'missed' && missed ? copy.scenes.missed.afterTitle : sceneCopy?.title
  const props: SceneProps = { copy, context, site, still, onSeen }
  const presence = () => run.current?.presence()

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" onScroll={presence} onPointerMove={presence} onKeyDown={presence}>
      <div className="mx-auto max-w-lg px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-3">
        <div className="flex gap-1.5">
          {[...SCENES, null].map((item, position) => (
            <button
              key={item?.key || 'recap'}
              type="button"
              aria-label={`Go to step ${position + 1} of ${RECAP + 1}`}
              aria-current={position === index ? 'step' : undefined}
              onClick={() => { run.current?.progressClick(STAGES[position]); go(position, 'progress_bar') }}
              className="flex-1 py-2"
            >
              <span className="block h-1 overflow-hidden rounded-full bg-white/15">
                {position < index && <span className="block h-full bg-white" />}
                {position === index && (
                  <motion.span
                    key={`${index}-${auto}`}
                    className="block h-full origin-left bg-white"
                    initial={{ scaleX: item && auto ? 0 : 1 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: item && auto ? item.ms / 1000 : 0, ease: 'linear' }}
                    onAnimationComplete={() => { if (item && auto) go(index + 1, 'automatic') }}
                  />
                )}
              </span>
            </button>
          ))}
        </div>

        {scene && sceneCopy ? (
          <>
            <motion.h2
              key={title}
              id="elevaris-offer-title"
              initial={still ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="flex min-h-[64px] items-center justify-center text-balance text-center text-[25px] font-bold leading-[1.15] tracking-tight md:text-[28px]"
            >
              {title}
            </motion.h2>

            <div onClick={onStageTap(run)} className="relative mt-2 h-[min(48dvh,400px)] min-h-[310px] overflow-hidden rounded-3xl bg-[radial-gradient(ellipse_at_top,rgba(255,106,85,0.38),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(123,99,255,0.42),transparent_65%)] bg-[#17131a] px-6 pt-5">
              <div key={scene.key} className="h-full">
                {scene.key === 'search' && <SearchScene {...props} />}
                {scene.key === 'site' && <SiteScene {...props} />}
                {scene.key === 'missed' && <MissedScene {...props} missed={missed} onMissed={(tapped) => { if (tapped) run.current?.interaction('decline_call'); setMissed(true) }} />}
                {scene.key === 'inbox' && <InboxScene {...props} />}
                {scene.key === 'review' && <ReviewScene {...props} />}
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              {!still && (
                <button
                  type="button"
                  aria-label={playing ? 'Pause' : 'Play'}
                  onClick={() => { run.current?.setPaused(playing); setPlaying(!playing) }}
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/15 text-white/80 transition hover:bg-white/10"
                >
                  {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                </button>
              )}
              <button type="button" onClick={() => { run.current?.next(); go(index + 1, 'next_button') }} className={`${GRADIENT} group flex h-14 flex-1 items-center justify-center gap-2 rounded-xl text-base font-bold text-white transition hover:brightness-110 active:scale-[0.98]`}>
                {sceneCopy.next}
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </button>
            </div>
            <p className="mt-3 text-center text-xs text-white/45">
              {scene.key === 'search' ? 'Search results vary and rankings are not guaranteed.' : scene.key === 'missed' ? 'Works once your business number is connected.' : 'This is a demo. Nothing is sent.'}
            </p>
          </>
        ) : (
          <Recap
            copy={copy}
            context={context}
            still={still}
            checkoutHref={checkoutHref}
            onCheckout={onCheckout}
            onContact={onContact}
            onReplay={() => { onReplay(); run.current?.setAutoplay(!still); setPlaying(true); go(0) }}
            onPriceClick={() => run.current?.priceClick()}
            onPriceSeen={() => {
              run.current?.priceVisible()
              trackPreviewEvent('pricing_viewed', attributionId, { source, uiVersion })
            }}
            onInclusions={() => run.current?.action('smart_inclusions_expand')}
          />
        )}
      </div>
    </div>
  )
}

/* ---------- Scenes ---------- */

function SearchScene({ copy, context, still, onSeen }: SceneProps) {
  const beat = useBeats([1900, 2700, 4300], still)
  useSeen(beat, { 0: 'search_query', 2: 'search_result' }, onSeen)
  return (
    <PhoneFrame>
      <div className="p-3">
        <div className="flex items-center gap-2 rounded-full border border-slate-200 px-3.5 py-2.5 shadow-sm">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <Typed text={copy.searchQuery} still={still} className="truncate text-sm text-slate-800" />
        </div>
        <div className="relative mt-3 h-20 overflow-hidden rounded-xl bg-[#e6eee6]">
          <span className="absolute -left-4 top-8 h-2.5 w-[120%] -rotate-6 bg-white" />
          <span className="absolute left-1/3 top-0 h-full w-2 rotate-12 bg-white" />
          <span className="absolute left-2/3 top-0 h-full w-3 -rotate-[20deg] bg-[#fdf0c4]" />
          <MapPin className="absolute left-[18%] top-3 h-5 w-5 text-slate-400" />
          <MapPin className="absolute left-[78%] top-9 h-5 w-5 text-slate-400" />
          {beat >= 1 && (
            <motion.span
              initial={still ? false : { y: -40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 16 }}
              className="absolute left-[46%] top-4"
            >
              <MapPin className="h-9 w-9 fill-[#FF6A55] text-white" />
            </motion.span>
          )}
        </div>
        <div className="mt-3 space-y-2">
          <Skeleton />
          {beat >= 2 && (
            <motion.div
              initial={still ? false : { opacity: 0, y: 26, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className="rounded-xl border-2 border-[#FF6A55] bg-white p-3 shadow-lg"
            >
              <p className="truncate text-[15px] font-bold text-slate-900">{context.businessName}</p>
              <p className="truncate text-xs text-slate-500">{context.city || 'Near you'}</p>
              <div className="mt-2 flex gap-2 text-xs font-semibold">
                <span className="relative flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-white">
                  <Globe className="h-3.5 w-3.5" /> Website
                  {beat >= 3 && <Tap />}
                </span>
                <span className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-100 py-2 text-slate-700">
                  <Phone className="h-3.5 w-3.5" /> Call
                </span>
              </div>
            </motion.div>
          )}
          <Skeleton />
        </div>
      </div>
    </PhoneFrame>
  )
}

function SiteScene({ copy, context, site, still, onSeen }: SceneProps) {
  const beat = useBeats(copy.wash ? [1200, 1900, 4300, 6300] : copy.pick || copy.light || copy.damage || copy.truck ? [1200, 1900, 3500, 6300] : [1500, 2300, 4900, 5700], still)
  useSeen(beat, { 0: 'website_opens', 2: 'customer_request' }, onSeen)
  return (
    <PhoneFrame time="9:42">
      <div className="relative h-full overflow-hidden bg-slate-900">
        {site.image
          ? <img src={site.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
          : <div className="absolute inset-0 bg-slate-800" style={{ background: site.brand }} />}
        <div className={`absolute inset-0 bg-gradient-to-t ${site.image ? 'from-black/85 via-black/45 to-black/50' : 'from-black/60 via-black/30 to-black/35'}`} />
        <div className="relative flex items-center justify-between gap-2 p-3">
          <p className="truncate text-xs font-bold text-white">{copy.edition ? 'Tecstar Automotive' : context.businessName}</p>
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[10px] font-semibold text-white">
            <Moon className="h-3 w-3" /> 9:42 PM · {context.tireRescue ? 'Open 24/7' : copy.edition ? 'Away' : 'Closed'}
          </span>
        </div>
        <div className="relative px-4 pt-3">
          <p className="line-clamp-3 text-balance text-xl font-extrabold leading-tight text-white">{site.headline || context.businessName}</p>
          <span className={`${GRADIENT} relative mt-3 inline-flex rounded-lg px-4 py-2.5 text-xs font-bold text-white`}>
            {copy.siteCta || 'Request a quote'}
            {beat === 1 && <Tap />}
          </span>
        </div>

        {beat >= 2 && (
          <motion.div
            initial={still ? false : { y: '100%' }}
            animate={{ y: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 26 }}
            className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white p-4 shadow-2xl"
          >
            {beat < 4 && copy.edition ? (
              <EditionPick tapped={beat >= 3} />
            ) : beat < 4 && copy.truck ? (
              <BuildPick tapped={beat >= 3} />
            ) : beat < 4 && copy.pick ? (
              <PartPick pick={copy.pick} tapped={beat >= 3} />
            ) : beat < 4 && copy.light ? (
              <LightPick light={copy.light} tapped={beat >= 3} />
            ) : beat < 4 && copy.wash ? (
              <WashPick wash={copy.wash} tapped={beat >= 3} still={still} />
            ) : beat < 4 && copy.damage ? (
              <DamagePick damage={copy.damage} tapped={beat >= 3} />
            ) : beat < 4 ? (
              <>
                <p className="text-xs font-semibold text-slate-500">What do you need?</p>
                <div className="mt-1.5 min-h-[62px] rounded-lg border border-slate-200 p-2.5">
                  <Typed text={copy.request} still={still} speed={34} className="text-sm leading-snug text-slate-800" />
                </div>
                <div className="mt-2 flex h-9 items-center gap-2">
                  {beat >= 3 && (
                    <motion.span
                      initial={still ? false : { scale: 0 }}
                      animate={{ scale: 1 }}
                      className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-2 text-xs font-semibold text-slate-700"
                    >
                      {context.tireRescue ? <><MapPin className="h-3.5 w-3.5" /> Location added</> : <><Camera className="h-3.5 w-3.5" /> 2 photos added</>}
                    </motion.span>
                  )}
                </div>
              </>
            ) : (
              <div className="flex min-h-[126px] flex-col items-center justify-center text-center">
                <Pop still={still}><Check className="h-7 w-7" strokeWidth={3} /></Pop>
                <p className="mt-2 text-base font-bold text-slate-900">Request sent to you</p>
                <p className="text-xs text-slate-500">{context.tireRescue ? 'With the driver’s location' : 'While you were closed'}</p>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </PhoneFrame>
  )
}

function MissedScene({ copy, context, still, missed, onMissed, onSeen }: SceneProps & { missed: boolean; onMissed: (tapped: boolean) => void }) {
  // Letting it ring is the point: the call is missed whether or not the visitor taps.
  const miss = useRef(onMissed)
  miss.current = onMissed
  useEffect(() => onSeen(missed ? 'missed_call' : 'incoming_call'), [missed, onSeen])
  useEffect(() => {
    if (missed) return
    const timer = window.setTimeout(() => miss.current(false), RING_MS)
    return () => window.clearTimeout(timer)
  }, [missed])

  if (missed) return <TextBack copy={copy} still={still} onSeen={onSeen} />

  return (
    <PhoneFrame dark time="2:14">
      <div className="flex h-full flex-col items-center px-4 pb-4 pt-4 text-white">
        <p className="text-xs text-white/60">Incoming call</p>
        <p className="mt-0.5 text-2xl font-semibold">{copy.customer}</p>
        <p className="text-xs text-white/60">{context.city || 'New customer'}</p>
        <div className="relative my-auto flex h-20 w-20 items-center justify-center">
          {!still && [0, 0.6].map((delay) => (
            <motion.span
              key={delay}
              className="absolute inset-0 rounded-full border-2 border-white/40"
              animate={{ scale: [1, 1.8], opacity: [0.7, 0] }}
              transition={{ duration: 1.4, repeat: Infinity, delay }}
            />
          ))}
          <motion.span
            animate={still ? undefined : { rotate: [0, -12, 12, -12, 12, 0] }}
            transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 0.7 }}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500"
          >
            <Phone className="h-7 w-7 fill-white" />
          </motion.span>
        </div>
        <button
          type="button"
          onClick={() => onMissed(true)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-red-500 text-sm font-bold transition active:scale-95"
        >
          <PhoneOff className="h-4 w-4" /> I can’t answer right now
        </button>
      </div>
    </PhoneFrame>
  )
}

function TextBack({ copy, still, onSeen }: Pick<SceneProps, 'copy' | 'still' | 'onSeen'>) {
  const beat = useBeats([900, 2100, 4400], still)
  useSeen(beat, { 2: 'automatic_text', 3: 'customer_reply' }, onSeen)
  return (
    <PhoneFrame time="2:14">
      <div className="flex h-full flex-col gap-2.5 p-3">
        <p className="mx-auto flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600">
          <PhoneMissed className="h-3.5 w-3.5" /> Missed call · {copy.customer}
        </p>
        {beat === 1 && (
          <span className="ml-auto flex gap-1 rounded-2xl rounded-br-md bg-[#7B63FF] px-4 py-3.5">
            {[0, 1, 2].map((dot) => (
              <motion.span key={dot} className="h-1.5 w-1.5 rounded-full bg-white" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 0.9, repeat: Infinity, delay: dot * 0.15 }} />
            ))}
          </span>
        )}
        {beat >= 2 && (
          <Bubble still={still} side="right">
            {copy.missedText}
            <span className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-white/80">
              <CheckCheck className="h-3.5 w-3.5" /> Sent automatically
            </span>
          </Bubble>
        )}
        {beat >= 3 && <Bubble still={still} side="left">{copy.missedReply}</Bubble>}
      </div>
    </PhoneFrame>
  )
}

function InboxScene({ copy, context, still, onSeen }: SceneProps) {
  const beat = useBeats([500, 1700, 3100], still)
  useSeen(beat, { 1: 'customer_record' }, onSeen)
  const rows = [
    { icon: Globe, tone: 'bg-[#7B63FF]', title: copy.inbox?.request || 'New quote request', text: copy.request, time: '9:42 PM' },
    { icon: MessageSquare, tone: 'bg-[#FF6A55]', title: `${copy.customer} replied`, text: copy.bookedReply, time: '2:15 PM' },
    { icon: CalendarCheck, tone: 'bg-emerald-500', title: copy.inbox?.ready.title || 'Job booked', text: copy.inbox?.ready.text || `${copy.customer} · Thursday, 9:00 AM`, time: 'Now' },
  ]
  return (
    <PhoneFrame time="7:05">
      <div className="h-full bg-slate-100 p-3">
        <p className="px-1 text-lg font-bold text-slate-900">Your customers</p>
        <div className="mt-2.5 space-y-2.5">
          {rows.map((row, position) => beat > position && (
            <motion.div
              key={row.title}
              initial={still ? false : { opacity: 0, y: -24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 280, damping: 20 }}
              className="flex items-start gap-3 rounded-2xl bg-white p-3 shadow-sm"
            >
              <span className={`${row.tone} flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white`}>
                <row.icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-bold text-slate-900">{row.title}</span>
                  <span className="shrink-0 text-[11px] text-slate-500">{row.time}</span>
                </span>
                <span className={`${copy.truck || copy.damage?.rearCar || context.tireRescue ? 'line-clamp-2' : 'line-clamp-1'} text-xs text-slate-600`}>{row.text}</span>
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </PhoneFrame>
  )
}

function ReviewScene({ copy, still, onSeen }: SceneProps) {
  const beat = useBeats([800, 1700, 3400], still)
  useSeen(beat, { 2: 'review_request' }, onSeen)
  return (
    <PhoneFrame time="4:30">
      <div className="flex h-full flex-col gap-3 p-3">
        <div className="flex items-center justify-between rounded-2xl bg-slate-100 px-3.5 py-3">
          <span>
            <span className="block text-sm font-bold text-slate-900">{copy.customer}</span>
            <span className="block text-xs text-slate-500">{beat >= 1 ? copy.doneLabel || 'Job done' : 'In progress'}</span>
          </span>
          <span className={`relative flex h-7 w-12 items-center rounded-full px-1 transition-colors ${beat >= 1 ? 'justify-end bg-emerald-500' : 'justify-start bg-slate-300'}`}>
            <motion.span layout={!still} className="h-5 w-5 rounded-full bg-white shadow" />
          </span>
        </div>
        {beat >= 2 && (
          <Bubble still={still} side="right">
            {copy.reviewText}
            <span className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-white/80">
              <CheckCheck className="h-3.5 w-3.5" /> Sent automatically
            </span>
          </Bubble>
        )}
        {beat >= 3 && (
          <motion.div
            initial={still ? false : { opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 240, damping: 20 }}
            className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-lg"
          >
            <p className="text-sm font-bold text-slate-900">{copy.customer} left a Google review</p>
            <div className="mt-2 flex justify-center gap-1">
              {[0, 1, 2, 3, 4].map((star) => (
                <motion.span
                  key={star}
                  initial={still ? false : { scale: 0, rotate: -40 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 14, delay: still ? 0 : 0.35 + star * 0.14 }}
                >
                  <Star className="h-7 w-7 fill-amber-400 text-amber-400" />
                </motion.span>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </PhoneFrame>
  )
}

/* ---------- Recap and price ---------- */

/** Today's price on a torn-off ticket, next to what the next shop will pay. The lock closes when it appears. */
function PriceTicket({ now, next, lastDay, name, still }: { now: number; next: number; lastDay?: string; name: string; still: boolean }) {
  const { tx, lang } = useLocale()
  return (
    <div className="overflow-hidden rounded-2xl border border-[#FF8A78]/45 bg-[linear-gradient(120deg,rgba(255,106,85,0.2),rgba(124,92,255,0.16))]">
      <div className="grid grid-cols-[1.45fr_1fr]">
        <div className="px-5 py-4">
          <p className="text-[13px] font-semibold text-[#FFB3A6]">{tx('Today')}</p>
          <p className="mt-1 whitespace-nowrap leading-none">
            <span className="text-5xl font-extrabold tracking-tight">${now}</span>
            <span className="ml-1 text-base font-semibold text-white/70">{tx('/month')}</span>
          </p>
        </div>
        <div className="relative border-l border-dashed border-white/30 px-4 py-4">
          <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-[#0b0b0d]" />
          <span className="absolute -bottom-2 -left-2 h-4 w-4 rounded-full bg-[#0b0b0d]" />
          <p className="text-[13px] font-semibold text-white/60">{lastDay ? `After ${lastDay}` : 'Going up to'}</p>
          <p className="mt-2 whitespace-nowrap leading-none text-white/60">
            <span className="text-3xl font-bold tracking-tight">${next}</span>
            <span className="ml-0.5 text-sm font-semibold">{tx('/mo')}</span>
          </p>
        </div>
      </div>
      <p className="flex items-center gap-2.5 border-t border-white/10 bg-black/25 px-5 py-3 text-sm leading-snug text-white/85">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[#FF8A78]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          <motion.path d="M8 11V7.5a4 4 0 0 1 8 0V11" initial={still ? false : { y: -3.5, rotate: -14 }} animate={{ y: 0, rotate: 0 }} transition={{ delay: 0.55, type: 'spring', stiffness: 420, damping: 16 }} style={{ originX: 0, originY: 1 }} />
          <rect x="5" y="11" width="14" height="9.5" rx="2.2" fill="currentColor" />
        </svg>
        <span>{lang === 'es' ? `Empieza ahora y ${name} se queda en $${now} mientras lo mantengas.` : `Start now and ${name} stays at $${now} for as long as you keep it.`}</span>
      </p>
    </div>
  )
}

function Recap({ copy, context, still, checkoutHref, onCheckout, onContact, onReplay, onPriceClick, onPriceSeen, onInclusions }: {
  copy: SmartWebsiteCopy
  context: OfferContext
  still: boolean
  checkoutHref: string
  onCheckout: (event: MouseEvent<HTMLAnchorElement>) => void
  onContact: () => void
  onReplay: () => void
  onPriceClick: () => void
  onPriceSeen: () => void
  onInclusions: () => void
}) {
  const { lang, tx } = useLocale()
  const [priceShown, setPriceShown] = useState(false)
  const price = previewPrice()
  const priceRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (priceShown) priceRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'nearest' })
  }, [priceShown, still])

  // The price counts as seen once at least half of it has been on screen for half a second, not when the button is pressed.
  const seen = useRef(onPriceSeen)
  seen.current = onPriceSeen
  useEffect(() => {
    const amount = priceRef.current?.firstElementChild
    if (!priceShown || !amount) return
    let timer = 0
    const check = (visible: boolean) => {
      window.clearTimeout(timer)
      if (visible) timer = window.setTimeout(() => {
        if (document.visibilityState !== 'visible') return
        observer.disconnect()
        document.removeEventListener('visibilitychange', onVisibility)
        seen.current()
      }, PRICE_SEEN_MS)
    }
    let onScreen = false
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.intersectionRatio >= 0.5
      check(onScreen)
    }, { threshold: [0, 0.5, 1] })
    const onVisibility = () => check(onScreen && document.visibilityState === 'visible')
    observer.observe(amount)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [priceShown])

  return (
    <div className="pt-3">
      <h2 id="elevaris-offer-title" className="text-balance text-center text-[28px] font-bold leading-tight tracking-tight">{copy.recapTitle}</h2>
      <p className="mt-1.5 text-center text-[15px] text-white/65">{lang === 'es' ? `Tu página inteligente para ${context.businessName}` : `Your Smart Website for ${context.businessName}`}</p>
      {copy.edition && <p className="mt-3 text-center text-xs leading-relaxed text-white/75">A production configurator, dealer integrations and inventory sync are outside the standard offer.</p>}

      <ul className="mt-5 space-y-2">
        {copy.recap.map((item, position) => {
          const Icon = RECAP_ICONS[item.key]
          return (
            <motion.li
              key={item.key}
              initial={still ? false : { opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35, delay: still ? 0 : 0.15 + position * 0.13 }}
              className="flex items-center gap-3 rounded-xl bg-white/[0.06] px-3.5 py-3"
            >
              <Icon className="h-5 w-5 shrink-0 text-[#FF8A78]" />
              <span className="flex-1 text-[15px] font-semibold">{item.text}</span>
              <Check className="h-4 w-4 shrink-0 text-emerald-400" strokeWidth={3} />
            </motion.li>
          )
        })}
      </ul>

      {!priceShown ? (
        <button
          type="button"
          onClick={() => { setPriceShown(true); onPriceClick() }}
          className={`${GRADIENT} group mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-xl text-base font-bold text-white transition hover:brightness-110 active:scale-[0.98]`}
        >
          {tx('See what it costs')}
          <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </button>
      ) : (
        <motion.div
          ref={priceRef}
          initial={still ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="mt-5"
        >
          {price.next ? (
            <PriceTicket now={price.now} next={price.next} lastDay={price.lastDay} name={context.businessName} still={still} />
          ) : (
            <p className="text-center leading-none">
              <span className="text-5xl font-extrabold tracking-tight">${price.now}</span>
              <span className="ml-1 text-base font-semibold text-white/65">{tx('/month')}</span>
            </p>
          )}
          <p className="mt-3 text-balance text-center text-sm text-white/70">{PREVIEW_OFFER.terms.map((item) => tx(item)).join('. ')}. {lang === 'es' ? 'Sin contratos a largo plazo. Nosotros la armamos y la mantenemos.' : 'We set it up and run it for you.'}</p>
          <a
            href={checkoutHref}
            onClick={onCheckout}
            className={`${GRADIENT} mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-xl text-base font-bold text-white transition hover:brightness-110`}
          >
            {price.next ? (lang === 'es' ? `Quedarme en $${price.now} al mes` : `Lock in $${price.now} a month`) : tx('Get my Smart Website live')}
            <ArrowRight className="h-4 w-4" />
          </a>
          <a
            href={PREVIEW_OFFER.contact.phoneHref}
            onClick={onContact}
            className="mt-2.5 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/20 text-[15px] font-semibold transition hover:bg-white/10"
          >
            <Phone className="h-4 w-4" />
            {lang === 'es' ? `Hablar primero con ${PREVIEW_OFFER.contact.name}` : `Talk to ${PREVIEW_OFFER.contact.name} first`}
          </a>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-white/55">
            <Lock className="h-3.5 w-3.5" /> {tx('Secure checkout by Stripe')}
          </p>
          <details onToggle={(event) => event.currentTarget.open && onInclusions()} className="group mt-3 rounded-xl border border-white/10 px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-white/80">
              {tx('Everything that’s included')}
              <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
            </summary>
            <ul className="mt-3 space-y-2 pb-1">
              {PREVIEW_OFFER.included.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm leading-snug text-white/80">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" strokeWidth={3} />
                  {item}
                </li>
              ))}
            </ul>
          </details>
        </motion.div>
      )}

      <button type="button" onClick={onReplay} className="mx-auto mt-3 flex items-center gap-2 p-2 text-sm font-semibold text-white/60 transition hover:text-white">
        <RotateCcw className="h-3.5 w-3.5" /> {tx('Watch again')}
      </button>
    </div>
  )
}

/* ---------- Pieces ---------- */

function PhoneFrame({ children, dark = false, time = '2:10' }: { children: ReactNode; dark?: boolean; time?: string }) {
  return (
    <div className={`mx-auto flex h-full max-w-[310px] flex-col overflow-hidden rounded-t-[2rem] border-[6px] border-b-0 border-black shadow-2xl ${dark ? 'bg-[#1c1c22]' : 'bg-white'}`}>
      <div className={`flex shrink-0 items-center justify-between px-5 pb-1 pt-2 text-[11px] font-semibold ${dark ? 'text-white' : 'text-slate-900'}`}>
        <span>{time}</span>
        <span className="h-4 w-16 rounded-full bg-black" />
        <span className="h-2.5 w-5 rounded-[3px] border border-current p-px"><span className="block h-full w-2/3 rounded-[1px] bg-current" /></span>
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  )
}

function Bubble({ children, side, still }: { children: ReactNode; side: 'left' | 'right'; still: boolean }) {
  return (
    <motion.div
      initial={still ? false : { opacity: 0, y: 16, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 22 }}
      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-snug ${
        side === 'right' ? 'ml-auto origin-bottom-right rounded-br-md bg-[#6A50F5] text-white' : 'mr-auto origin-bottom-left rounded-bl-md bg-slate-200 text-slate-900'
      }`}
    >
      {children}
    </motion.div>
  )
}

function Pop({ children, still }: { children: ReactNode; still: boolean }) {
  return (
    <motion.span
      initial={still ? false : { scale: 0 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 360, damping: 15 }}
      className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white"
    >
      {children}
    </motion.span>
  )
}

function Tap() {
  return (
    <motion.span
      aria-hidden
      initial={{ scale: 0.4, opacity: 0.9 }}
      animate={{ scale: 1.7, opacity: 0 }}
      transition={{ duration: 0.8, repeat: 1 }}
      className="absolute left-1/2 top-1/2 -ml-5 -mt-5 h-10 w-10 rounded-full bg-[#FF6A55]"
    />
  )
}

function Skeleton() {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <span className="block h-2.5 w-1/2 rounded-full bg-slate-200" />
      <span className="mt-2 block h-2 w-1/3 rounded-full bg-slate-200" />
    </div>
  )
}

function Typed({ text, still, speed = 55, className }: { text: string; still: boolean; speed?: number; className?: string }) {
  const [count, setCount] = useState(still ? text.length : 0)
  useEffect(() => {
    if (still) { setCount(text.length); return }
    const timer = window.setInterval(() => setCount((value) => {
      if (value >= text.length) window.clearInterval(timer)
      return Math.min(value + 1, text.length)
    }), speed)
    return () => window.clearInterval(timer)
  }, [text, still, speed])
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>{text.slice(0, count)}{count < text.length && <span className="ml-px inline-block h-[1em] w-0.5 translate-y-0.5 bg-[#FF6A55]" />}</span>
    </span>
  )
}

/** Counts up as each time (ms) passes. With reduced motion the scene shows its finished state at once. */
function useBeats(times: number[], still: boolean): number {
  const [beat, setBeat] = useState(still ? times.length : 0)
  const schedule = times.join(',')
  useEffect(() => {
    const list = schedule.split(',').map(Number)
    if (still) { setBeat(list.length); return }
    const timers = list.map((ms, position) => window.setTimeout(() => setBeat(position + 1), ms))
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [schedule, still])
  return beat
}

/** Reports each named moment of a scene once it has been reached. With reduced motion they are all there at once. */
function useSeen(beat: number, moments: Record<number, string>, onSeen: (substep: string) => void) {
  const list = JSON.stringify(moments)
  useEffect(() => {
    for (const [at, name] of Object.entries(JSON.parse(list) as Record<string, string>)) if (beat >= Number(at)) onSeen(name)
  }, [beat, list, onSeen])
}

/** Taps on the picture itself. Nothing there reacts, so this shows how many people expect it to. */
const onStageTap = (run: MutableRefObject<DemoRun | null>) => (event: MouseEvent<HTMLElement>) => {
  if (!(event.target as Element).closest('button')) run.current?.interaction('tap_screen')
}

/** Reads the hero photo and headline from the page, so every template works without extra config or downloads. */
function readSiteLook(): SiteLook {
  const outside = (node: Element) => !node.closest('[data-elevaris-offer]')
  const headline = Array.from(document.querySelectorAll<HTMLElement>('h1')).find(outside)?.innerText.replace(/\s+/g, ' ').trim()
  const image = Array.from(document.querySelectorAll('img')).find((node) => outside(node) && node.clientWidth >= 280 && node.clientHeight >= 160 && (!node.complete || node.naturalWidth >= 500))
  const button = Array.from(document.querySelectorAll<HTMLElement>('main a, main button, section a, section button'))
    .filter((node) => outside(node) && node.clientWidth >= 140)
    .map((node) => getComputedStyle(node))
    .find((style) => style.backgroundImage.includes('gradient') || !/^(transparent|rgba\(.*, 0(\.\d+)?\)|rgb\(255, 255, 255\))$/.test(style.backgroundColor))
  const brand = button && (button.backgroundImage.includes('gradient') ? button.backgroundImage : button.backgroundColor)
  return { headline, brand, image: image?.currentSrc || image?.src }
}
