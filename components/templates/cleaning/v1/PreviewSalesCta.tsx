'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Lock, MessageCircle, Minus, Phone, X } from 'lucide-react'
import { trackPreviewEvent } from '@/lib/previews/track'
import { PREVIEW_OFFER, previewCheckoutHref, type OfferSource } from '@/lib/constants/offer'
import type { OfferContext } from '@/lib/previews/offer-context'
import { offerUiVersion, offerVariantFor, readOfferOverride, type OfferVariant } from '@/lib/previews/offer-variant'
import { ValueOfferPanel } from './ValueOfferPanel'

const FALLBACK_OFFER: OfferContext = {
  businessName: 'your business',
  city: '',
  state: '',
  niche: 'general-contractor',
  services: [],
}

const CARD_MINIMIZED_KEY = 'elevaris_offer_card_min'
const IMPRESSION_MS = 1500
const TERMS = PREVIEW_OFFER.terms.join(' · ')

// Preview-only adjustments to the GoHighLevel demo chat: no welcome popup over the offer,
// launcher lifted above the sticky bar, and labelled as part of the website demo.
const CHAT_CSS = `
.lc_text-widget--prompt { display: none !important; }
.lc_text-widget--bubble { bottom: var(--elevaris-chat-bottom, 20px) !important; transition: bottom .3s ease; overflow: visible !important; }
.lc_text-widget--bubble::before {
  content: 'Demo chat'; position: absolute; right: calc(100% + 8px); top: 50%; transform: translateY(-50%);
  white-space: nowrap; pointer-events: none; padding: 5px 9px; border-radius: 999px;
  font: 600 11px/1.2 system-ui, -apple-system, 'Segoe UI', sans-serif; color: #fff; background: rgba(12, 10, 14, .82);
}
`

function ElevarisMark({ className = 'h-8 w-8 text-sm' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#FF6A55] to-[#7B63FF] font-black text-white shadow-lg shadow-[#FF6A55]/20 ${className}`}
    >
      E
    </span>
  )
}

function Price({ size = 'lg' }: { size?: 'md' | 'lg' | 'xl' }) {
  const amount = size === 'xl' ? 'text-5xl' : size === 'lg' ? 'text-[28px]' : 'text-2xl'
  return (
    <span className="whitespace-nowrap leading-none text-white">
      <span className={`${amount} font-extrabold tracking-tight`}>{PREVIEW_OFFER.price}</span>
      <span className="ml-0.5 text-sm font-semibold text-white/60">/month</span>
    </span>
  )
}

const primaryButton =
  'group inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] font-bold text-white shadow-lg shadow-[#FF6A55]/25 transition hover:brightness-110 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0a0c]'

export function PreviewSalesCta({ attributionId, salesPath = '/cleaning', offer, offerVariant }: { attributionId?: string; salesPath?: string; offer?: OfferContext; offerVariant?: OfferVariant }) {
  const offerContext = offer || FALLBACK_OFFER
  const [variant, setVariant] = useState<OfferVariant>(() => offerVariantFor(attributionId, null, offerVariant))
  const [entered, setEntered] = useState(false)
  const [panelSource, setPanelSource] = useState<OfferSource | null>(null)
  const [endInView, setEndInView] = useState(false)
  const [typing, setTyping] = useState(false)
  const [chatActive, setChatActive] = useState(false)
  const [cardMinimized, setCardMinimized] = useState(false)
  const barRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const lastFocus = useRef<HTMLElement | null>(null)

  const panelOpen = panelSource !== null
  const barVisible = entered && !panelOpen && !endInView && !typing && !chatActive

  const uiVersion = offerUiVersion(variant)
  const valueFirst = variant === 'b'

  useEffect(() => {
    setVariant(offerVariantFor(attributionId, readOfferOverride(window.location.search), offerVariant))
  }, [attributionId, offerVariant])

  useEffect(() => {
    setCardMinimized(window.sessionStorage.getItem(CARD_MINIMIZED_KEY) === '1')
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
          const source: OfferSource = entry.target === barRef.current ? 'mobile_bar' : 'desktop_card'
          timers.set(entry.target, window.setTimeout(() => {
            if (sent || document.visibilityState !== 'visible') return
            sent = true
            trackPreviewEvent('offer_impression', attributionId, { source, uiVersion, variant })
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
    return () => {
      observer.disconnect()
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [attributionId, cardMinimized, uiVersion, variant])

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
        style.textContent = CHAT_CSS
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
  }, [])

  const openPanel = useCallback((source: OfferSource) => {
    lastFocus.current = document.activeElement as HTMLElement | null
    setPanelSource(source)
    trackPreviewEvent('offer_opened', attributionId, { source, uiVersion, variant })
  }, [attributionId, uiVersion, variant])

  const closePanel = useCallback(() => {
    setPanelSource(null)
    lastFocus.current?.focus?.()
  }, [])

  useEffect(() => {
    if (!panelOpen) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && closePanel()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [panelOpen, closePanel])

  const setMinimized = (value: boolean) => {
    setCardMinimized(value)
    window.sessionStorage.setItem(CARD_MINIMIZED_KEY, value ? '1' : '0')
  }

  const source = panelSource || 'offer_panel'
  const checkoutHref = previewCheckoutHref(attributionId, source, uiVersion)
  const learnMoreHref = attributionId ? `${salesPath}?ref=${encodeURIComponent(attributionId)}` : salesPath
  const trackCheckoutClick = () => trackPreviewEvent('cta_clicked', attributionId, { beacon: true, source, uiVersion, variant })
  const trackContactClick = () => trackPreviewEvent('contact_clicked', attributionId, { beacon: true, source, uiVersion, variant })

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
            <ElevarisMark className="h-5 w-5 text-[10px]" />
            Elevaris
          </p>
          <h2 className="mt-5 text-3xl font-bold leading-tight tracking-tight md:text-4xl">
            {valueFirst ? 'Your website could do more than look good.' : 'Ready to make this website yours?'}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-white/70 md:text-lg">
            {valueFirst
              ? 'Discover how it could help you attract customers and get more jobs.'
              : <>We&apos;ll customize it for your business and take care of everything for {PREVIEW_OFFER.price}/month.</>}
          </p>
          <p className="mt-2 text-sm font-medium text-white/50">
            {valueFirst ? 'Explore your optional website plan.' : 'No setup fee. Cancel anytime.'}
          </p>
          <button type="button" onClick={() => openPanel('end_section')} className={`${primaryButton} mt-7 h-14 w-full max-w-sm px-6 text-base`}>
            {valueFirst ? 'See how it works' : 'Make this my website'}
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </button>
          <p className="mt-5 text-sm text-white/50">
            Have a question?{' '}
            <a href={PREVIEW_OFFER.contact.phoneHref} onClick={trackContactClick} className="font-semibold text-white/80 underline-offset-4 hover:underline">
              Talk to {PREVIEW_OFFER.contact.name} from Elevaris
            </a>
          </p>
        </div>
      </section>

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
          <ElevarisMark className="hidden h-9 w-9 text-sm min-[400px]:flex" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold leading-tight min-[400px]:text-[15px]">
              {valueFirst ? 'Your website could do more than look good.' : 'This website can be yours.'}
            </p>
            <p className={`mt-0.5 text-[11px] text-white/55 ${valueFirst ? 'leading-snug' : 'truncate'}`}>
              {valueFirst ? 'Discover how it could help you attract customers and get more jobs.' : TERMS}
            </p>
          </div>
          {!valueFirst && <Price size="md" />}
        </div>
        <button
          type="button"
          tabIndex={barVisible ? 0 : -1}
          onClick={() => openPanel('mobile_bar')}
          className={`${primaryButton} mt-2.5 h-12 w-full px-5 text-[15px]`}
        >
          {valueFirst ? 'See how it works' : 'Make this my website'}
          <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </button>
        {valueFirst && <p className="mt-2 text-center text-[11px] text-white/45">Explore your optional website plan</p>}
      </div>

      {/* Desktop: floating offer card (can shrink to a pill that still shows price + CTA) */}
      <div
        ref={cardRef}
        data-elevaris-offer
        aria-hidden={!barVisible}
        className={`fixed bottom-6 left-6 z-40 hidden text-white transition-all duration-300 ease-out md:block ${
          barVisible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'
        }`}
      >
        {cardMinimized ? (
          <div className="flex items-center gap-3 rounded-full border border-white/10 bg-[#0d0a0c]/95 py-2 pl-2 pr-2 shadow-2xl shadow-black/40 backdrop-blur-xl">
            <ElevarisMark className="h-8 w-8 text-sm" />
            <button type="button" onClick={() => setMinimized(false)} className="text-left text-sm font-semibold text-white/90 hover:text-white">
              {valueFirst ? 'See how this website could help' : <>This website can be yours · <span className="text-white">{PREVIEW_OFFER.price}/mo</span></>}
            </button>
            <button type="button" onClick={() => openPanel('desktop_card')} className={`${primaryButton} h-9 rounded-full px-4 text-sm`}>
              {valueFirst ? 'See how it works' : 'Make it mine'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="relative w-[340px] max-w-[calc(100vw-140px)] rounded-2xl border border-white/10 bg-[#0d0a0c]/95 p-5 shadow-2xl shadow-black/50 backdrop-blur-xl">
            <button
              type="button"
              aria-label="Minimize offer"
              onClick={() => setMinimized(true)}
              className="absolute right-3 top-3 rounded-full p-1.5 text-white/40 transition hover:bg-white/10 hover:text-white"
            >
              <Minus className="h-4 w-4" />
            </button>
            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">
              <ElevarisMark className="h-6 w-6 text-[11px]" />
              Elevaris
            </p>
            <p className="mt-3 text-xl font-bold leading-tight">
              {valueFirst ? 'Your website could do more than look good.' : 'This website can be yours.'}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-white/60">
              {valueFirst ? 'Discover how it could help you attract customers and get more jobs.' : 'We customize it, host it and manage everything for you.'}
            </p>
            {!valueFirst && (
              <div className="mt-4 flex items-end justify-between gap-3">
                <Price size="lg" />
                <span className="pb-0.5 text-right text-[11px] leading-snug text-white/55">No setup fee<br />Cancel anytime</span>
              </div>
            )}
            <button type="button" onClick={() => openPanel('desktop_card')} className={`${primaryButton} mt-4 h-12 w-full px-5 text-[15px]`}>
              {valueFirst ? 'See how it works' : 'Make this my website'}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </button>
            {valueFirst && <p className="mt-2 text-center text-[11px] text-white/45">Explore your optional website plan</p>}
          </div>
        )}
      </div>

      {panelOpen && (
        <div data-elevaris-offer className="fixed inset-0 z-[2147483647] flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-labelledby="elevaris-offer-title">
          <button type="button" aria-label="Close" tabIndex={-1} onClick={closePanel} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className={`relative w-full rounded-t-3xl border border-white/10 bg-[#0d0a0c] text-white shadow-2xl md:max-w-4xl md:rounded-3xl ${valueFirst ? 'flex max-h-[92dvh] flex-col overflow-hidden' : 'max-h-[92dvh] overflow-y-auto overscroll-contain'}`}>
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/5 bg-[#0d0a0c]/95 px-5 py-3 backdrop-blur md:px-8">
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">
                <ElevarisMark className="h-6 w-6 text-[11px]" />
                Elevaris<span className="hidden min-[360px]:inline">{valueFirst ? ' · Optional website plan' : ' · Your website offer'}</span>
              </p>
              <button ref={closeRef} type="button" aria-label="Close" onClick={closePanel} className="rounded-full p-2 text-white/60 transition hover:bg-white/10 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {valueFirst ? (
              <ValueOfferPanel
                context={offerContext}
                attributionId={attributionId}
                uiVersion={uiVersion}
                variant={variant}
                source={source}
                checkoutHref={checkoutHref}
                onCheckout={trackCheckoutClick}
                onContact={trackContactClick}
              />
            ) : (
            <div className="grid gap-8 px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-6 md:grid-cols-[1.05fr_1fr] md:grid-rows-[auto_1fr] md:gap-x-10 md:gap-y-6 md:px-8 md:pb-8">
              <div className="order-1 md:col-start-1 md:row-start-1">
                <h2 id="elevaris-offer-title" className="text-[26px] font-bold leading-tight tracking-tight md:text-3xl">
                  Love your new website? Let&apos;s make it official.
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-white/70">
                  We&apos;ll customize this preview for your business, connect your domain, put it live and take care of everything.
                </p>

                <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                  <Price size="xl" />
                  <p className="mt-2 text-sm text-white/60">No setup fee. Month-to-month — cancel anytime.</p>
                  <a href={checkoutHref} onClick={trackCheckoutClick} className={`${primaryButton} mt-5 h-14 w-full whitespace-nowrap px-4 text-[15px] min-[360px]:text-base`}>
                    Get my website live — {PREVIEW_OFFER.price}/mo
                    <ArrowRight className="hidden h-4 w-4 transition group-hover:translate-x-0.5 min-[360px]:block" />
                  </a>
                  <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-[12px] text-white/60">
                    {PREVIEW_OFFER.trust.map((item, index) => (
                      <li key={item} className="flex items-center gap-1.5">
                        {index === 0 ? <Lock className="h-3.5 w-3.5 shrink-0 text-white/50" /> : <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" strokeWidth={3} />}
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="order-3 h-fit rounded-2xl border border-white/10 p-5 md:col-start-1 md:row-start-2">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <MessageCircle className="h-4 w-4 text-[#FF6A55]" />
                  Have a question? Talk to {PREVIEW_OFFER.contact.name} from Elevaris.
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-white/55">No meeting needed to get started — but we&apos;re happy to help first.</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a href={PREVIEW_OFFER.contact.phoneHref} onClick={trackContactClick} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 text-sm font-semibold transition hover:bg-white/5">
                    <Phone className="h-4 w-4" />
                    Call us
                  </a>
                  <a href={PREVIEW_OFFER.contact.path} onClick={trackContactClick} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 text-sm font-semibold transition hover:bg-white/5">
                    Send a question
                  </a>
                </div>
                <p className="mt-3 text-[12px] leading-relaxed text-white/40">
                  The chat bubble on this page is part of the website demo. To reach Elevaris, use the options above.
                </p>
              </div>

              <div className="order-2 md:col-start-2 md:row-span-2 md:row-start-1">
                <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-white/50">What&apos;s included</h3>
                <ul className="mt-4 space-y-3">
                  {PREVIEW_OFFER.included.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-[15px] leading-snug text-white/85">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/15">
                        <Check className="h-3 w-3 text-emerald-400" strokeWidth={3} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>

                <h3 className="mt-8 text-sm font-semibold uppercase tracking-[0.14em] text-white/50">What happens next</h3>
                <ol className="mt-4 space-y-4">
                  {PREVIEW_OFFER.steps.map((step, index) => (
                    <li key={step.title} className="flex gap-4">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6A55] to-[#7B63FF] text-sm font-bold">
                        {index + 1}
                      </span>
                      <div>
                        <p className="font-semibold">{step.title}</p>
                        <p className="mt-0.5 text-sm leading-relaxed text-white/60">{step.text}</p>
                      </div>
                    </li>
                  ))}
                </ol>

                <a href={learnMoreHref} className="mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-white/50 transition hover:text-white">
                  Learn more about Elevaris
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
