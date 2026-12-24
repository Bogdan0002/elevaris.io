'use client'

import { useEffect, useRef } from 'react'
import { ArrowRight, Check, Lock, MapPin, MessageCircle, Phone, Star } from 'lucide-react'
import { PREVIEW_OFFER } from '@/lib/constants/offer'
import type { OfferContext } from '@/lib/previews/offer-context'
import { trackPreviewEvent } from '@/lib/previews/track'
import { buildValueOfferCopy } from '@/lib/previews/value-offer'

const ENGAGE_MS = 15000
const DEPTHS = [25, 50, 75, 100] as const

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
  const scrollerRef = useRef<HTMLDivElement>(null)
  const pricingRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!attributionId) return
    let visibleMs = 0
    let engaged = false
    const seenDepth = new Set<number>()
    let pricingSeen = false

    const markDepth = () => {
      const node = scrollerRef.current
      if (!node) return
      const depth = Math.min(100, Math.round(((node.scrollTop + node.clientHeight) / node.scrollHeight) * 100))
      const reached = node.scrollHeight <= node.clientHeight + 8 ? 100 : depth
      for (const mark of DEPTHS) {
        if (reached >= mark && !seenDepth.has(mark)) {
          seenDepth.add(mark)
          trackPreviewEvent('offer_scroll', attributionId, { source, uiVersion, variant, depth: mark })
        }
      }
    }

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
    const node = scrollerRef.current
    node?.addEventListener('scroll', markDepth, { passive: true })
    markDepth()

    return () => {
      window.clearInterval(tick)
      observer.disconnect()
      node?.removeEventListener('scroll', markDepth)
    }
  }, [attributionId, source, uiVersion, variant])

  const scrollToPricing = () => {
    pricingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div ref={scrollerRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+28px)] pt-6 md:px-8 md:pb-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">{copy.eyebrow}</p>
        <h2 id="elevaris-offer-title" className="mt-3 text-[28px] font-bold leading-tight tracking-tight md:text-4xl">
          {copy.headline}
        </h2>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/70">{copy.intro}</p>
        <button type="button" onClick={scrollToPricing} className="mt-4 text-sm font-semibold text-white/60 underline-offset-4 hover:text-white hover:underline">
          View pricing ↓
        </button>

        <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF6A55]">Local visibility</p>
          <h3 className="mt-2 text-xl font-bold">{copy.visibilityTitle}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-white/70">{copy.visibilityBody}</p>
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/80">
            <MapPin className="h-4 w-4 shrink-0 text-[#FF6A55]" />
            <span>Search example: “{copy.searchLabel}”</span>
          </div>
          <p className="mt-3 inline-flex rounded-full border border-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55">
            Local SEO included
          </p>
        </section>

        <section className="mt-5 rounded-2xl border border-white/10 p-5">
          <h3 className="text-xl font-bold">{copy.busyTitle}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-white/70">{copy.busyBody}</p>
          <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">Example missed-call text</p>
            <p className="mt-3 text-xs font-medium text-white/45">Missed call · {context.businessName}</p>
            <p className="mt-2 max-w-[92%] rounded-2xl rounded-tl-md bg-[#FF6A55]/15 px-3 py-2 text-sm leading-relaxed text-white/90">{copy.missedCallExample}</p>
            <p className="mt-2 text-[12px] leading-relaxed text-white/45">{copy.missedCallNote}</p>
          </div>
          <div className="mt-3 rounded-2xl bg-white/[0.06] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">Example website inquiry</p>
            <p className="mt-2 text-sm leading-relaxed text-white/85">{copy.inquiryExample}</p>
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-white/10 p-5">
          <h3 className="text-xl font-bold">{copy.easeTitle}</h3>
          <ul className="mt-4 space-y-3">
            {copy.easeItems.map((item) => (
              <li key={item} className="flex items-start gap-3 text-[15px] leading-snug text-white/85">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" strokeWidth={3} />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-5 rounded-2xl border border-white/10 p-5">
          <div className="flex items-center gap-2 text-[#FF6A55]">
            <Star className="h-4 w-4" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em]">Reputation</p>
          </div>
          <h3 className="mt-2 text-xl font-bold">{copy.reputationTitle}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-white/70">{copy.reputationBody}</p>
          <div className="mt-4 rounded-2xl bg-white/[0.06] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">Example review request</p>
            <p className="mt-2 text-sm leading-relaxed text-white/85">{copy.reviewRequestExample}</p>
            <p className="mt-2 text-[12px] leading-relaxed text-white/45">{copy.reviewRequestNote}</p>
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-white/10 p-5">
          <h3 className="text-xl font-bold">{copy.inboxTitle}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-white/70">{copy.inboxBody}</p>
        </section>

        <section className="mt-5 rounded-2xl border border-white/10 p-5">
          <h3 className="text-xl font-bold">{copy.careTitle}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-white/70">{copy.careBody}</p>
        </section>

        <section className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h3 className="text-xl font-bold">{copy.worthTitle}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-white/70">{copy.worthBody}</p>
        </section>

        <section ref={pricingRef} id="elevaris-pricing" className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <p className="text-sm text-white/60">And all of this for just</p>
          <p className="mt-1 leading-none text-white">
            <span className="text-5xl font-extrabold tracking-tight">{PREVIEW_OFFER.price}</span>
            <span className="ml-1 text-base font-semibold text-white/60">/month</span>
          </p>
          <p className="mt-3 text-sm text-white/60">Billed monthly. No setup fee. Cancel anytime.</p>
          <ul className="mt-5 space-y-2.5">
            {PREVIEW_OFFER.included.map((item) => (
              <li key={item} className="flex items-start gap-3 text-[14px] leading-snug text-white/85">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" strokeWidth={3} />
                {item}
              </li>
            ))}
          </ul>
          <a
            href={checkoutHref}
            onClick={onCheckout}
            className="mt-6 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-4 text-[15px] font-bold text-white shadow-lg shadow-[#FF6A55]/25"
          >
            Let&apos;s get my website live
            <ArrowRight className="h-4 w-4" />
          </a>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-white/50">
            <Lock className="h-3.5 w-3.5" />
            Secure payment through Stripe · {PREVIEW_OFFER.price}/month
          </p>
        </section>

        <section className="mt-5 rounded-2xl border border-white/10 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <MessageCircle className="h-4 w-4 text-[#FF6A55]" />
            I have a few questions
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-white/55">
            Talk to {PREVIEW_OFFER.contact.name} from Elevaris. No meeting is required to get started.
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
          <p className="mt-3 text-[12px] leading-relaxed text-white/40">
            The chat bubble on this page is part of the website demo. To reach Elevaris, use the options above.
          </p>
        </section>
      </div>
    </div>
  )
}
