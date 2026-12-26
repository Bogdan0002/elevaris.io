'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, BellRing, Check, Lock, MapPin, PhoneMissed, Search } from 'lucide-react'
import { PREVIEW_OFFER } from '@/lib/constants/offer'
import type { OfferContext } from '@/lib/previews/offer-context'
import { trackPreviewEvent } from '@/lib/previews/track'
import { buildValueOfferCopy } from '@/lib/previews/value-offer'
import { MissedCallDemo } from '@/components/growth/MissedCallDemo'

const ENGAGE_MS = 15000

export function ValueOfferPanel({
  context,
  attributionId,
  uiVersion,
  variant,
  source,
  checkoutHref,
  onCheckout,
  onContact,
  startAtPricing = false,
}: {
  context: OfferContext
  attributionId?: string
  uiVersion: string
  variant: string
  source: string
  checkoutHref: string
  onCheckout: () => void
  onContact: () => void
  startAtPricing?: boolean
}) {
  const copy = buildValueOfferCopy(context)
  const reduceMotion = useReducedMotion()
  const scrollerRef = useRef<HTMLDivElement>(null)
  const pricingRef = useRef<HTMLElement>(null)
  const lastSlide = copy.slides.length
  const [slide, setSlide] = useState(startAtPricing ? lastSlide : 0)

  useEffect(() => {
    if (!attributionId) return
    let visibleMs = 0
    let engaged = false
    let pricingSeen = false

    const tick = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      visibleMs += 1000
      if (!engaged && visibleMs >= ENGAGE_MS) {
        engaged = true
        trackPreviewEvent('offer_engaged', attributionId, { source, uiVersion, variant })
      }
    }, 1000)

    const observer = new IntersectionObserver((entries) => {
      if (pricingSeen) return
      if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.4)) {
        pricingSeen = true
        trackPreviewEvent('pricing_viewed', attributionId, { source, uiVersion, variant })
      }
    }, { root: scrollerRef.current, threshold: [0.4] })

    if (pricingRef.current) observer.observe(pricingRef.current)

    return () => {
      window.clearInterval(tick)
      observer.disconnect()
    }
  }, [attributionId, source, uiVersion, variant, slide])

  const current = copy.slides[Math.min(slide, copy.slides.length - 1)]

  return (
    <div ref={scrollerRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+28px)] pt-5 md:px-8 md:pb-8">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">{copy.eyebrow}</p>
          <p className="text-xs font-semibold text-white/45">{Math.min(slide + 1, lastSlide + 1)}/{lastSlide + 1}</p>
        </div>
        <div className="mt-3 flex gap-1.5">
          {Array.from({ length: lastSlide + 1 }).map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Go to step ${index + 1}`}
              onClick={() => setSlide(index)}
              className={`h-1.5 flex-1 rounded-full ${index <= slide ? 'bg-gradient-to-r from-[#FF6A55] to-[#7B63FF]' : 'bg-white/15'}`}
            />
          ))}
        </div>

        {slide < lastSlide ? (
            <motion.div
              key={slide}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28 }}
              className="mt-5"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF6A55]">{current.category}</p>
              <h2 id="elevaris-offer-title" className="mt-2 text-[28px] font-bold leading-tight tracking-tight md:text-3xl">{current.title}</h2>

              <div className="mt-4 min-h-[220px] rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                {slide <= 1 && (
                  <div>
                    <div className="flex items-center gap-2 rounded-full bg-white px-3 py-2 text-sm text-slate-800">
                      <Search className="h-4 w-4 text-slate-400" />
                      {copy.searchLabel}
                    </div>
                    {slide === 0 ? (
                      <div className="mt-3 space-y-2">
                        {['Another local business', context.businessName, 'A nearby shop'].map((shop, index) => (
                          <div key={shop} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${index === 1 ? 'bg-[#FF6A55]/15 text-white' : 'text-white/55'}`}>
                            <MapPin className={`h-4 w-4 ${index === 1 ? 'text-[#FF6A55]' : 'text-white/35'}`} />
                            <span className="flex-1 text-sm font-medium">{shop}</span>
                            <span className="text-xs">{context.city || 'Nearby'}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-3 rounded-xl border border-[#FF6A55]/30 bg-gradient-to-r from-[#FF6A55]/15 to-[#7B63FF]/15 p-3">
                        <p className="font-semibold">{context.businessName}</p>
                        <p className="mt-1 text-xs text-white/60">{context.city || 'Your area'} · {copy.exampleVehicle}</p>
                        <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs font-semibold">
                          <span className="rounded-lg bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] py-2">Website</span>
                          <span className="rounded-lg border border-white/15 py-2">Call</span>
                        </div>
                      </div>
                    )}
                    <p className="mt-3 text-xs text-white/40">{copy.seoNote}</p>
                  </div>
                )}

                {slide === 2 && (
                  <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/50">{context.businessName}</p>
                    <p className="mt-2 text-sm text-white/75">{copy.websiteBody}</p>
                    <div className="mt-3 grid gap-2">
                      {['Call', 'Text', 'Request with photographs'].map((label, index) => (
                        <div key={label} className={`rounded-lg px-3 py-2 text-center text-xs font-semibold ${index === 2 ? 'bg-gradient-to-r from-[#FF6A55] to-[#7B63FF]' : 'border border-white/15'}`}>{label}</div>
                      ))}
                    </div>
                  </div>
                )}

                {slide === 3 && (
                  <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                    <div className="flex items-center gap-2 text-emerald-300">
                      <BellRing className="h-4 w-4" />
                      <p className="text-sm font-semibold">New request</p>
                      <span className="ml-auto text-xs text-white/40">Now</span>
                    </div>
                    <p className="mt-3 font-semibold">{copy.exampleCustomer}</p>
                    <p className="text-xs text-white/50">{copy.exampleVehicle}</p>
                    <p className="mt-2 text-sm leading-relaxed text-white/80">{copy.exampleRequest}</p>
                    <p className="mt-2 text-sm text-[#c4b5fd]">3 photographs attached</p>
                  </div>
                )}

                {slide === 4 && (
                  <div>
                    <p className="flex items-center gap-2 text-sm text-[#FF6A55]"><PhoneMissed className="h-4 w-4" /> Missed call · 2:14 PM</p>
                    <p className="mt-3 ml-auto max-w-[90%] rounded-2xl rounded-tr-md bg-[#7B63FF]/30 px-3 py-2 text-sm leading-relaxed">{copy.missedCallExample}</p>
                    <p className="mt-2 max-w-[90%] rounded-2xl rounded-tl-md bg-white/10 px-3 py-2 text-sm leading-relaxed">{copy.missedReply}</p>
                    <p className="mt-3 text-center text-xs text-white/40">Conversation saved to the mobile app</p>
                  </div>
                )}

                {slide === 5 && (
                  <div className="rounded-xl bg-white/[0.06] p-3">
                    <p className="font-semibold">{context.businessName}</p>
                    <p className="mt-2 text-sm leading-relaxed text-white/80">{copy.reviewRequestExample}</p>
                    <p className="mt-2 text-sm text-[#c4b5fd]">Leave a Google review</p>
                    <p className="mt-3 text-xs text-white/40">{copy.reviewRequestNote}</p>
                  </div>
                )}
              </div>

              <p className="mt-4 text-[15px] leading-relaxed text-white/70">{current.body}</p>
              <p className="mt-2 text-sm font-semibold text-emerald-300">{current.bottom}</p>

              <div className="mt-5 flex items-center gap-2">
                {slide > 0 && (
                  <button type="button" onClick={() => setSlide(slide - 1)} className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15" aria-label="Previous step">
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
                <button type="button" onClick={() => setSlide(slide + 1)} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] text-sm font-bold">
                  {current.cta}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              <button type="button" onClick={() => setSlide(lastSlide)} className="mt-3 w-full text-center text-xs font-semibold text-white/45 underline-offset-4 hover:text-white hover:underline">
                Skip to pricing
              </button>
            </motion.div>
          ) : (
            <motion.section
              key="pricing"
              ref={pricingRef}
              id="elevaris-pricing"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-5"
            >
              <h2 id="elevaris-offer-title" className="text-center text-3xl font-bold">{copy.pricingTitle}</h2>
              <p className="mt-2 text-center text-sm font-semibold text-[#c4b5fd]">{copy.pricingSubtitle}</p>
              <p className="mt-4 text-center leading-none">
                <span className="text-5xl font-extrabold">{PREVIEW_OFFER.price}</span>
                <span className="ml-1 text-base font-semibold text-white/60">/month</span>
              </p>
              <p className="mt-2 text-center text-sm text-white/55">No setup fee. Cancel anytime.</p>
              <ul className="mt-5 space-y-2.5">
                {copy.pricingFeatures.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-white/85">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" strokeWidth={3} />
                    {item}
                  </li>
                ))}
              </ul>
              <a href={checkoutHref} onClick={onCheckout} className="mt-5 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-4 text-[15px] font-bold text-white">
                Start Elevaris Growth · {PREVIEW_OFFER.price}/month
                <ArrowRight className="h-4 w-4" />
              </a>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-white/50">
                <Lock className="h-3.5 w-3.5" />
                Secure payment through Stripe · {PREVIEW_OFFER.price}/month
              </p>
              <a href={PREVIEW_OFFER.contact.phoneHref} onClick={onContact} className="mt-3 flex h-12 items-center justify-center rounded-xl border border-white/15 text-sm font-semibold">
                Talk to {PREVIEW_OFFER.contact.name} first
              </a>
              <button type="button" onClick={() => setSlide(0)} className="mt-3 w-full text-center text-sm font-semibold text-white/50 hover:text-white">
                Replay the demonstration
              </button>
            </motion.section>
          )}
        <div className="mt-5">
          <MissedCallDemo businessName={context.businessName} customerLine={copy.exampleRequest} />
        </div>
        <p className="mt-4 text-center text-[11px] text-white/35">{copy.storyNote}</p>
      </div>
    </div>
  )
}
