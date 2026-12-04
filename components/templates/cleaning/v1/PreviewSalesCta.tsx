'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, Check, ChevronUp, Minus, Smartphone, Sparkles, X } from 'lucide-react'
import { trackPreviewEvent } from '@/lib/previews/track'

const INCLUDED = [
  'Customized to your brand, logo & services',
  'Connected to your own domain',
  'Hosting, SSL & maintenance handled',
  'Quote forms with leads saved in your CRM',
  'Instant email alerts for new inquiries',
  'Google Maps, mobile-ready & local SEO basics',
  'Mobile app to run leads from your phone',
  'Live chat, missed-call text-back & review requests',
]

const TERMS = 'No setup fee · Cancel anytime · Live in 3–7 days · This week only'

export function PreviewSalesCta({ attributionId }: { attributionId?: string }) {
  const [href, setHref] = useState('/cleaning#pricing')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [minimized, setMinimized] = useState(true)

  useEffect(() => {
    const ref = attributionId || ''
    let cleanupReveal = () => {}
    setHref(ref ? `/cleaning?ref=${encodeURIComponent(ref)}#pricing` : '/cleaning#pricing')
    if (window.sessionStorage.getItem('elevaris_cta_minimized') !== '1') {
      const reveal = () => {
        if (window.scrollY < window.innerHeight * 0.6) return
        setMinimized(false)
        window.removeEventListener('scroll', reveal)
      }
      window.addEventListener('scroll', reveal, { passive: true })
      reveal()
      cleanupReveal = () => window.removeEventListener('scroll', reveal)
    }
    if (!ref) return cleanupReveal

    // Link-preview crawlers that execute JS rarely stay visible for 3 seconds.
    let visibleMs = 0
    let viewed = false
    let engaged = false
    const markEngaged = () => {
      if (engaged || !viewed) return
      engaged = true
      trackPreviewEvent('preview_engaged', ref)
    }
    const tick = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      visibleMs += 1000
      if (!viewed && visibleMs >= 3000) {
        viewed = true
        trackPreviewEvent('preview_viewed', ref)
      }
      if (visibleMs >= 30000) markEngaged()
    }, 1000)
    const onScroll = () => {
      const depth = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight
      if (depth >= 0.5) markEngaged()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.clearInterval(tick)
      window.removeEventListener('scroll', onScroll)
      cleanupReveal()
    }
  }, [attributionId])

  useEffect(() => {
    if (!sheetOpen) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setSheetOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheetOpen])

  const trackClick = () => trackPreviewEvent('cta_clicked', attributionId, { beacon: true })

  const openSheet = () => {
    setSheetOpen(true)
    trackPreviewEvent('offer_opened', attributionId)
  }

  const setMinimizedState = (value: boolean) => {
    setMinimized(value)
    window.sessionStorage.setItem('elevaris_cta_minimized', value ? '1' : '0')
    if (!value) trackPreviewEvent('offer_opened', attributionId)
  }

  const appUpsell = (
    <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15">
        <Smartphone className="h-4 w-4 text-emerald-300" />
      </span>
      <p className="text-xs leading-relaxed text-slate-300 md:text-sm">
        <span className="font-semibold text-white">Everything included this week — normally $149/mo.</span>{' '}
        Get the full package for <span className="font-semibold text-emerald-300">$99/mo</span>: mobile app, live chat, every new lead, call/text-back, missed-call text-back, and review requests. This week only.
      </p>
    </div>
  )

  const price = (
    <span className="whitespace-nowrap">
      <span className="mr-2 text-base font-medium text-slate-500 line-through">$149</span>
      <span className="text-white">$99</span>
      <span className="text-slate-400">/month</span>
      <span className="ml-2 align-middle text-[11px] font-semibold uppercase tracking-wide text-emerald-300">This week only</span>
    </span>
  )

  const checklist = (
    <ul className="grid gap-2.5 md:grid-cols-2 md:gap-x-5">
      {INCLUDED.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-sm text-slate-200">
          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-400/15">
            <Check className="h-3 w-3 text-emerald-400" strokeWidth={3} />
          </span>
          {item}
        </li>
      ))}
    </ul>
  )

  const claimButton = (
    <a
      href={href}
      onClick={trackClick}
      className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-3.5 text-base font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:brightness-110 active:scale-[0.98]"
    >
      Get my website live
      <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
    </a>
  )

  return (
    <>
      {/* Mobile: compact teaser that opens a full details sheet */}
      <button
        type="button"
        onClick={openSheet}
        aria-label="This website can be yours for $99 per month. See what's included"
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+16px)] left-3 right-[92px] z-40 flex h-[60px] items-center gap-2.5 rounded-2xl border border-white/10 bg-slate-950/95 px-2.5 text-left text-white shadow-xl shadow-slate-950/30 backdrop-blur-md md:hidden"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400">
          <Sparkles className="h-4 w-4 text-slate-950" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold leading-tight">This website can be yours</span>
          <span className="block truncate text-[11px] leading-snug text-slate-400">
            Was $149 · <span className="font-semibold text-emerald-300">$99/mo this week</span>
          </span>
        </span>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-slate-950">
          <ChevronUp className="h-4 w-4" />
        </span>
      </button>

      {sheetOpen && (
        <div className="fixed inset-0 z-[2147483647] md:hidden" role="dialog" aria-modal="true" aria-label="Make this website yours">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setSheetOpen(false)}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[92vh] overflow-y-auto rounded-t-3xl border-t border-white/10 bg-slate-950 px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-3 text-white shadow-2xl">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
            <button
              type="button"
              aria-label="Close"
              onClick={() => setSheetOpen(false)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">Your new website is ready</p>
            <h2 className="mt-1.5 text-2xl font-bold leading-tight">
              Make it yours for {price}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              We&apos;ll customize it, connect your domain, host it and manage everything for you.
            </p>
            <div className="my-5">{checklist}</div>
            {appUpsell}
            {claimButton}
            <p className="mt-3 text-center text-xs text-slate-400">{TERMS}</p>
          </div>
        </div>
      )}

      {/* Desktop: details card, can be minimized to a pill */}
      {minimized ? (
        <button
          type="button"
          onClick={() => setMinimizedState(false)}
          className="fixed bottom-6 left-6 z-40 hidden items-center gap-2.5 rounded-full border border-white/10 bg-slate-950/95 py-2.5 pl-3 pr-4 text-sm font-semibold text-white shadow-xl shadow-slate-950/30 backdrop-blur-md transition hover:bg-slate-950 md:inline-flex"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-400">
            <Sparkles className="h-3.5 w-3.5 text-slate-950" />
          </span>
          Full package · was $149 · <span className="text-emerald-300">$99/mo this week</span>
          <ChevronUp className="h-4 w-4 text-slate-400" />
        </button>
      ) : (
        <div className="fixed bottom-6 left-6 z-40 hidden w-[640px] max-w-[calc(100vw-120px)] rounded-2xl border border-white/10 bg-slate-950/95 p-6 text-white shadow-2xl shadow-slate-950/40 backdrop-blur-md md:block">
          <button
            type="button"
            aria-label="Minimize"
            onClick={() => setMinimizedState(true)}
            className="absolute right-3 top-3 rounded-full p-1.5 text-slate-500 transition hover:bg-white/10 hover:text-white"
          >
            <Minus className="h-4 w-4" />
          </button>
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Your new website is ready
          </p>
          <h2 className="mt-2 text-2xl font-bold leading-tight">
            Make it yours for {price}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            We&apos;ll customize it, connect your domain, host it and manage everything for you.
          </p>
          <div className="my-5">{checklist}</div>
          {appUpsell}
          {claimButton}
          <p className="mt-3 text-center text-xs text-slate-400">{TERMS}</p>
        </div>
      )}
    </>
  )
}
