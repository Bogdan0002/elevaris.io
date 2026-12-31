'use client'

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Moon, PhoneMissed, Star, X } from 'lucide-react'
import { trackPreviewEvent } from '@/lib/previews/track'
import { OFFER_UI_VERSION as uiVersion, PREVIEW_OFFER, previewCheckoutHref, type OfferSource } from '@/lib/constants/offer'
import type { OfferContext } from '@/lib/previews/offer-context'
import type { DemoRun } from '@/lib/previews/smart-demo'
import { entryFromSource, type CloseReason } from '@/lib/previews/smart-events'
import { setSmartIndustry, startDemoRun, trackSmart, withVisit } from '@/lib/previews/smart-tracker'
import { buildValueOfferCopy, demoScenario } from '@/lib/previews/value-offer'
import { useLocale } from '../../specialty/v1/locale'
import { SmartWebsiteDemo } from './SmartWebsiteDemo'

const FALLBACK_OFFER: OfferContext = {
  businessName: 'your business',
  city: '',
  state: '',
  niche: 'general-contractor',
  services: [],
}

const IMPRESSION_MS = 1500
const TEASER_MS = 3600
const TEASER_ICONS = [PhoneMissed, Moon, Star]

// Preview-only adjustments to the GoHighLevel demo chat: no welcome popup over the offer,
// launcher lifted above the sticky bar, and labelled as part of the website demo.
const chatCss = (label: string) => `
.lc_text-widget--prompt { display: none !important; }
.lc_text-widget--bubble { bottom: var(--elevaris-chat-bottom, 20px) !important; transition: bottom .3s ease; overflow: visible !important; }
.lc_text-widget--bubble::before {
  content: '${label.replace(/'/g, "\\'")}'; position: absolute; right: calc(100% + 8px); top: 50%; transform: translateY(-50%);
  white-space: nowrap; pointer-events: none; padding: 5px 9px; border-radius: 999px;
  font: 600 11px/1.2 system-ui, -apple-system, 'Segoe UI', sans-serif; color: #fff; background: rgba(12, 10, 14, .82);
}
`

function ElevarisMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <img
      src="/brands/elevaris-mark.png"
      alt=""
      aria-hidden
      className={`shrink-0 object-contain ${className}`}
    />
  )
}

/** Rotating question for the sticky bar. It opens a loop the demo answers, so no price and no feature list here. */
function Teaser({ teasers, active }: { teasers: string[]; active: boolean }) {
  const { tx } = useLocale()
  const still = useReducedMotion()
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (!active || still) return
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % teasers.length), TEASER_MS)
    return () => window.clearInterval(timer)
  }, [active, still, teasers.length])

  const Icon = TEASER_ICONS[index % TEASER_ICONS.length]
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <motion.span
        key={`icon-${index}`}
        aria-hidden
        initial={still ? false : { scale: 0.6, rotate: -14 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 340, damping: 12 }}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#FF8A78]"
      >
        <Icon className="h-5 w-5" />
      </motion.span>
      <span className="min-w-0 flex-1 overflow-hidden">
        <span className="block text-xs font-medium text-white/60">{tx('This is a Smart Website')}</span>
        <span className="sr-only">{teasers[0]}</span>
        <motion.span
          key={index}
          aria-hidden
          initial={still ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="block truncate text-[15px] font-bold leading-snug text-white"
        >
          {teasers[index]}
        </motion.span>
      </span>
    </div>
  )
}

const primaryButton =
  'group inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] font-bold text-white shadow-lg shadow-[#FF6A55]/25 transition hover:brightness-110 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0a0c]'

export function PreviewSalesCta({ attributionId, offer, hideSticky = false }: { attributionId?: string; salesPath?: string; offer?: OfferContext; hideSticky?: boolean }) {
  const { lang, tx } = useLocale()
  const offerContext = { ...(offer || FALLBACK_OFFER), lang }
  const copy = buildValueOfferCopy(offerContext)
  const { teasers } = copy
  const scenario = demoScenario(copy)
  const [entered, setEntered] = useState(false)
  const [panelSource, setPanelSource] = useState<OfferSource | null>(null)
  const [endInView, setEndInView] = useState(false)
  const [typing, setTyping] = useState(false)
  const [chatActive, setChatActive] = useState(false)
  const barRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const lastFocus = useRef<HTMLElement | null>(null)
  const run = useRef<DemoRun | null>(null)

  const panelOpen = panelSource !== null
  const barVisible = entered && !panelOpen && !endInView && !typing && !chatActive

  useEffect(() => setSmartIndustry(offerContext.niche), [offerContext.niche])

  useEffect(() => {
    const timer = window.setTimeout(() => setEntered(true), 700)
    return () => window.clearTimeout(timer)
  }, [])

  // End-of-page section replaces the floating offer once reached.
  useEffect(() => {
    const node = endRef.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => setEndInView(entry.isIntersecting), { threshold: 0.15 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  // Keep the bar out of the way while the visitor fills in the website's own forms (mobile keyboard).
  useEffect(() => {
    const isField = (target: EventTarget | null) =>
      target instanceof HTMLElement && target.matches('input:not([type=checkbox]):not([type=radio]), textarea, select') && !target.closest('[data-elevaris-offer]')
    const onFocusIn = (event: FocusEvent) => isField(event.target) && setTyping(true)
    const onFocusOut = (event: FocusEvent) => isField(event.target) && setTyping(false)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
    }
  }, [])

  // offer_impression: the bar or card was at least 60% on screen for 1.5s while the tab was visible.
  useEffect(() => {
    if (!attributionId) return
    let sent = false
    const timers = new Map<Element, number>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const existing = timers.get(entry.target)
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
          if (existing || sent) continue
          const source: OfferSource = entry.target === endRef.current ? 'end_section' : entry.target === barRef.current ? 'mobile_bar' : 'desktop_card'
          timers.set(entry.target, window.setTimeout(() => {
            if (sent || document.visibilityState !== 'visible') return
            sent = true
            trackPreviewEvent('offer_impression', attributionId, { source, uiVersion })
            trackSmart({ event: 'smart_card_impression', entry: entryFromSource(source) })
            observer.disconnect()
          }, IMPRESSION_MS))
        } else if (existing) {
          window.clearTimeout(existing)
          timers.delete(entry.target)
        }
      }
    }, { threshold: [0, 0.6, 1] })
    if (barRef.current) observer.observe(barRef.current)
    if (cardRef.current) observer.observe(cardRef.current)
    if (hideSticky && endRef.current) observer.observe(endRef.current)
    return () => {
      observer.disconnect()
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [attributionId, hideSticky])

  // Lift the demo chat launcher above the sticky bar on phones.
  useEffect(() => {
    const root = document.documentElement
    const update = () => {
      const mobile = window.matchMedia('(max-width: 767px)').matches
      const height = barRef.current?.offsetHeight || 0
      root.style.setProperty('--elevaris-chat-bottom', mobile && barVisible && height ? `${height + 12}px` : '20px')
    }
    update()
    const resize = new ResizeObserver(update)
    if (barRef.current) resize.observe(barRef.current)
    window.addEventListener('resize', update)
    return () => {
      resize.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [barVisible])

  useEffect(() => {
    let interacted = false
    let chatObserver: MutationObserver | null = null
    const markInteracted = () => { interacted = true }
    const attach = () => {
      const widget = document.querySelector('chat-widget')
      const shadow = widget?.shadowRoot
      if (!widget || !shadow) return false
      if (!shadow.querySelector('style[data-elevaris-preview]')) {
        const style = document.createElement('style')
        style.setAttribute('data-elevaris-preview', '')
        style.textContent = chatCss(tx('Demo chat'))
        shadow.appendChild(style)
      }
      const sync = () => {
        const active = widget.getAttribute('data-active') === 'true'
        // Some GHL widget configs auto-open; keep it minimised until the visitor opens it.
        if (active && !interacted) {
          (window as unknown as { leadConnector?: { chatWidget?: { closeWidget?: () => void } } }).leadConnector?.chatWidget?.closeWidget?.()
          return
        }
        setChatActive(active && window.matchMedia('(max-width: 767px)').matches)
      }
      sync()
      chatObserver = new MutationObserver(sync)
      chatObserver.observe(widget, { attributes: true, attributeFilter: ['data-active'] })
      return true
    }
    window.addEventListener('pointerdown', markInteracted, { capture: true, once: true })
    window.addEventListener('keydown', markInteracted, { capture: true, once: true })
    // The widget loads lazily and hydrates its shadow root asynchronously, so poll briefly.
    let attempts = 0
    const poll = window.setInterval(() => {
      attempts += 1
      if (attach() || attempts > 120) window.clearInterval(poll)
    }, 500)
    return () => {
      window.clearInterval(poll)
      chatObserver?.disconnect()
      window.removeEventListener('pointerdown', markInteracted, { capture: true })
      window.removeEventListener('keydown', markInteracted, { capture: true })
    }
  }, [tx])

  useEffect(() => {
    const style = document.querySelector('chat-widget')?.shadowRoot?.querySelector('style[data-elevaris-preview]')
    if (style) style.textContent = chatCss(tx('Demo chat'))
  }, [lang, tx])

  const openPanel = useCallback((source: OfferSource) => {
    lastFocus.current = document.activeElement as HTMLElement | null
    setPanelSource(source)
    trackPreviewEvent('offer_opened', attributionId, { source, uiVersion })
    const entry = entryFromSource(source)
    trackSmart({ event: 'smart_card_click', entry })
    run.current = startDemoRun(entry, scenario)
  }, [attributionId, scenario])

  const closePanel = useCallback((reason: CloseReason) => {
    run.current?.close(reason)
    run.current = null
    setPanelSource(null)
    lastFocus.current?.focus?.()
  }, [])

  useEffect(() => {
    if (!panelOpen) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && closePanel('escape')
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [panelOpen, closePanel])

  const source = panelSource || 'offer_panel'
  const checkoutHref = previewCheckoutHref(attributionId, source, uiVersion)
  const trackCheckoutClick = (event: MouseEvent<HTMLAnchorElement>) => {
    trackPreviewEvent('cta_clicked', attributionId, { beacon: true, source, uiVersion })
    run.current?.action('smart_checkout_click')
    event.currentTarget.setAttribute('href', withVisit(checkoutHref, run.current))
  }
  const trackContactClick = () => {
    trackPreviewEvent('contact_clicked', attributionId, { beacon: true, source, uiVersion })
    if (run.current) run.current.action('smart_contact_click')
    else trackSmart({ event: 'smart_contact_click', entry: 'end_of_page' })
  }

  return (
    <>
      {/* End-of-page offer (in the normal flow, after the website footer) */}
      <section
        ref={endRef}
        data-elevaris-offer
        className="relative overflow-hidden bg-[#0B0B0B] px-5 pb-[calc(env(safe-area-inset-bottom)+104px)] pt-14 text-white md:py-20"
      >
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,106,85,0.16),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(123,99,255,0.14),transparent_55%)]" />
        <div className="relative mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">
            <ElevarisMark className="h-5 w-5" />
            Elevaris
          </p>
          <h2 className="mt-5 text-3xl font-bold leading-tight tracking-tight md:text-4xl">
            {tx('You’ve seen the website. Now see what makes it smart.')}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-white/70 md:text-lg">
            {lang === 'es' ? `Mira qué pasa cuando un cliente llama a ${offerContext.businessName} y nadie puede contestar.` : `Watch what it does when a customer calls ${offerContext.businessName} and nobody can answer.`}
          </p>
          <button type="button" onClick={() => openPanel('end_section')} className={`${primaryButton} mt-7 h-14 w-full max-w-sm px-6 text-base`}>
            {tx('See how it works')}
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </button>
          <p className="mt-5 text-sm text-white/50">
            {lang === 'es' ? '¿Tienes una pregunta?' : 'Have a question?'}{' '}
            <a href={PREVIEW_OFFER.contact.phoneHref} onClick={trackContactClick} className="font-semibold text-white/80 underline-offset-4 hover:underline">
              {lang === 'es' ? `Habla con ${PREVIEW_OFFER.contact.name}` : `Talk to ${PREVIEW_OFFER.contact.name}`}
            </a>
          </p>
        </div>
      </section>

      {!hideSticky && <>
      {/* Mobile: sticky sales bar */}
      <div
        ref={barRef}
        data-elevaris-offer
        aria-hidden={!barVisible}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0d0a0c]/[0.97] px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 text-white shadow-[0_-16px_40px_rgba(0,0,0,0.35)] backdrop-blur-xl transition-transform duration-300 ease-out md:hidden ${
          barVisible ? 'translate-y-0' : 'pointer-events-none translate-y-full'
        }`}
      >
        <div className="flex items-center gap-3">
          <Teaser teasers={teasers} active={barVisible} />
        </div>
        <button
          type="button"
          tabIndex={barVisible ? 0 : -1}
          onClick={() => openPanel('mobile_bar')}
          className={`${primaryButton} mt-2.5 h-12 w-full px-5 text-[15px]`}
        >
          {tx('See how it works')}
          <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </button>
      </div>

      {/* Desktop: one-row offer card, kept short so it does not cover the hero on laptops */}
      <div
        ref={cardRef}
        data-elevaris-offer
        aria-hidden={!barVisible}
        className={`fixed bottom-4 left-6 z-40 hidden text-white transition-all duration-300 ease-out md:block ${
          barVisible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'
        }`}
      >
        <div className="flex w-[550px] items-center gap-4 rounded-2xl border border-white/10 bg-[#0d0a0c]/95 p-2.5 shadow-2xl shadow-black/40 backdrop-blur-xl">
          <Teaser teasers={teasers} active={barVisible} />
          <button type="button" tabIndex={barVisible ? 0 : -1} onClick={() => openPanel('desktop_card')} className={`${primaryButton} h-11 shrink-0 px-4 text-sm`}>
            {tx('See how it works')}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      </>}

      {panelOpen && (
        <div data-elevaris-offer className="fixed inset-0 z-[2147483647] flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-labelledby="elevaris-offer-title">
          <button type="button" aria-label="Close" tabIndex={-1} onClick={() => closePanel('outside_click')} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#0d0a0c] text-white shadow-2xl md:max-w-xl md:rounded-3xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/5 bg-[#0d0a0c]/95 px-5 py-3 backdrop-blur md:px-8">
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">
                <ElevarisMark className="h-6 w-6" />
                Elevaris<span className="hidden min-[360px]:inline"> · Smart Website</span>
              </p>
              <button ref={closeRef} type="button" aria-label="Close" onClick={() => closePanel('close_button')} className="rounded-full p-2 text-white/60 transition hover:bg-white/10 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <SmartWebsiteDemo
              context={offerContext}
              attributionId={attributionId}
              run={run}
              onReplay={() => { run.current = startDemoRun(entryFromSource(source), scenario, run.current) }}
              source={source}
              checkoutHref={checkoutHref}
              onCheckout={trackCheckoutClick}
              onContact={trackContactClick}
            />
          </div>
        </div>
      )}
    </>
  )
}
