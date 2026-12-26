'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, Lock, MapPin, MessageCircle, Phone, Search, Smartphone, Star } from 'lucide-react'
import { PREVIEW_OFFER } from '@/lib/constants/offer'
import type { OfferContext } from '@/lib/previews/offer-context'
import { trackPreviewEvent } from '@/lib/previews/track'
import { buildValueOfferCopy } from '@/lib/previews/value-offer'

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
}: {
  context: OfferContext
  attributionId?: string
  uiVersion: string
  variant: string
  source: string
  checkoutHref: string
  onCheckout: () => void
  onContact: () => void
}) {
  const copy = buildValueOfferCopy(context)
  const reduceMotion = useReducedMotion()
  const scrollerRef = useRef<HTMLDivElement>(null)
  const pricingRef = useRef<HTMLElement>(null)
  const [includedOpen, setIncludedOpen] = useState(false)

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
  }, [attributionId, source, uiVersion, variant])

  const enter = (delay: number) => reduceMotion
    ? { initial: false, animate: { opacity: 1, y: 0 } }
    : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35, delay } }

  return (
    <div ref={scrollerRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+28px)] pt-6 md:px-8 md:pb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">{copy.eyebrow}</p>
        <h2 id="elevaris-offer-title" className="mt-3 text-[28px] font-bold leading-tight tracking-tight md:text-3xl">
          {copy.headline}
        </h2>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/70">{copy.intro}</p>

        <motion.section {...enter(0.05)} className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF6A55]">Local search</p>
          <h3 className="mt-2 text-xl font-bold leading-snug">{copy.seoTitle}</h3>
          <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-[#111114]">
            <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5">
              <Search className="h-4 w-4 text-white/45" />
              <motion.p
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                className="truncate text-sm text-white/85"
              >
                {copy.searchLabel}
              </motion.p>
            </div>
            <div className="space-y-2 p-3">
              {[0, 1].map((index) => (
                <motion.div
                  key={index}
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduceMotion ? 0 : 0.25 + index * 0.18, duration: 0.3 }}
                  className="h-8 rounded-lg bg-white/[0.04]"
                />
              ))}
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: reduceMotion ? 0 : 0.7, duration: 0.4 }}
                className="rounded-xl border border-[#FF6A55]/40 bg-gradient-to-r from-[#FF6A55]/15 to-[#7B63FF]/15 p-3"
              >
                <p className="text-sm font-semibold text-white">{context.businessName}</p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-white/60">
                  <MapPin className="h-3.5 w-3.5 text-[#FF6A55]" />
                  {context.city || 'Your area'} · Call · Website
                </p>
              </motion.div>
            </div>
          </div>
          <p className="mt-3 text-[14px] leading-relaxed text-white/65">{copy.seoBody}</p>
          <p className="mt-2 text-[12px] leading-relaxed text-white/40">{copy.seoNote}</p>
        </motion.section>

        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <motion.section {...enter(0.12)} className="rounded-2xl border border-white/10 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF6A55]">The website</p>
            <h3 className="mt-2 text-base font-bold leading-snug">{copy.websiteTitle}</h3>
            <div className="mt-4 rounded-[1.4rem] border border-white/10 bg-black/30 p-3">
              <p className="truncate text-xs font-semibold text-white/80">{context.businessName}</p>
              <div className="mt-3 grid gap-2">
                {['Call', 'Text', 'Request an estimate'].map((label, index) => (
                  <motion.div
                    key={label}
                    initial={reduceMotion ? false : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: reduceMotion ? 0 : 0.25 + index * 0.18, duration: 0.3 }}
                    className={`rounded-lg px-3 py-2 text-center text-xs font-semibold ${index === 2 ? 'bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] text-white' : 'border border-white/15 text-white/85'}`}
                  >
                    {label}
                  </motion.div>
                ))}
              </div>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-white/60">{copy.websiteBody}</p>
          </motion.section>

          <motion.section {...enter(0.18)} className="rounded-2xl border border-white/10 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF6A55]">Missed call</p>
            <h3 className="mt-2 text-base font-bold leading-snug">{copy.busyTitle}</h3>
            <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-3">
              <motion.p
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: reduceMotion ? 0 : 0.35, duration: 0.25 }}
                className="text-[11px] font-medium text-white/45"
              >
                Missed call · {context.businessName}
              </motion.p>
              <motion.p
                initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: reduceMotion ? 0 : 0.7, duration: 0.35 }}
                className="mt-2 rounded-2xl rounded-tl-md bg-[#FF6A55]/15 px-3 py-2 text-sm leading-relaxed text-white/90"
              >
                {copy.missedCallExample}
              </motion.p>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-white/60">{copy.busyBody}</p>
            <p className="mt-2 text-[12px] leading-relaxed text-white/40">{copy.missedCallNote}</p>
          </motion.section>

          <motion.section {...enter(0.24)} className="rounded-2xl border border-white/10 p-4">
            <div className="flex items-center gap-2 text-[#FF6A55]">
              <Star className="h-3.5 w-3.5" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em]">Reviews</p>
            </div>
            <h3 className="mt-2 text-base font-bold leading-snug">{copy.reputationTitle}</h3>
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduceMotion ? 0 : 0.95, duration: 0.35 }}
              className="mt-4 rounded-2xl bg-white/[0.06] p-3"
            >
              <p className="text-sm leading-relaxed text-white/85">{copy.reviewRequestExample}</p>
            </motion.div>
            <p className="mt-3 text-[13px] leading-relaxed text-white/60">{copy.reputationBody}</p>
            <p className="mt-2 text-[12px] leading-relaxed text-white/40">{copy.reviewRequestNote}</p>
          </motion.section>

          <motion.section {...enter(0.3)} className="rounded-2xl border border-white/10 p-4">
            <div className="flex items-center gap-2 text-[#FF6A55]">
              <Smartphone className="h-3.5 w-3.5" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em]">Mobile app</p>
            </div>
            <h3 className="mt-2 text-base font-bold leading-snug">{copy.appTitle}</h3>
            <div className="mx-auto mt-4 w-[180px] rounded-[1.6rem] border border-white/15 bg-black/40 p-3">
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/20" />
              <div className="space-y-2">
                {copy.appItems.map((item, index) => (
                  <motion.div
                    key={item}
                    initial={reduceMotion ? false : { opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: reduceMotion ? 0 : 0.4 + index * 0.2, duration: 0.3 }}
                    className="rounded-xl bg-white/[0.06] px-3 py-2 text-[11px] font-semibold text-white/85"
                  >
                    {item}
                  </motion.div>
                ))}
              </div>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-white/60">{copy.appBody}</p>
          </motion.section>
        </div>

        <motion.section {...enter(0.36)} className="mt-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h3 className="text-xl font-bold">{copy.closeTitle}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-white/70">{copy.closeBody}</p>
        </motion.section>

        <section ref={pricingRef} id="elevaris-pricing" className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <p className="leading-none text-white">
              <span className="text-5xl font-extrabold tracking-tight">{PREVIEW_OFFER.price}</span>
              <span className="ml-1 text-base font-semibold text-white/60">/month</span>
            </p>
            <p className="text-sm text-white/60">No setup fee. Cancel anytime.</p>
          </div>
          <a
            href={checkoutHref}
            onClick={onCheckout}
            className="mt-5 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-4 text-[15px] font-bold text-white shadow-lg shadow-[#FF6A55]/25"
          >
            Get my Smart Website live — {PREVIEW_OFFER.price}/mo
            <ArrowRight className="h-4 w-4" />
          </a>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-white/50">
            <Lock className="h-3.5 w-3.5" />
            Secure payment through Stripe · {PREVIEW_OFFER.price}/month
          </p>
          <button
            type="button"
            onClick={() => setIncludedOpen((open) => !open)}
            className="mt-4 text-sm font-semibold text-white/60 underline-offset-4 hover:text-white hover:underline"
          >
            {includedOpen ? 'Hide what’s included' : 'What’s included'}
          </button>
          {includedOpen && (
            <ul className="mt-4 space-y-2.5">
              {PREVIEW_OFFER.included.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[14px] leading-snug text-white/85">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" strokeWidth={3} />
                  {item}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-4 rounded-2xl border border-white/10 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <MessageCircle className="h-4 w-4 text-[#FF6A55]" />
            Have a question? Talk to {PREVIEW_OFFER.contact.name} from Elevaris.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a href={PREVIEW_OFFER.contact.phoneHref} onClick={onContact} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 text-sm font-semibold">
              <Phone className="h-4 w-4" />
              Call us
            </a>
            <a href={PREVIEW_OFFER.contact.path} onClick={onContact} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 text-sm font-semibold">
              Send a question
            </a>
          </div>
        </section>
      </div>
    </div>
  )
}
