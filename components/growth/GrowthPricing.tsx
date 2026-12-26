import Link from 'next/link'
import { PreviewAwareCheckout } from './PreviewAwareCtas'
import { GROWTH_OFFER } from '@/lib/growth/offer'

export function GrowthPricing() {
  return (
    <section id="pricing" className="px-5 py-16">
      <div className="mx-auto max-w-3xl rounded-3xl border border-white/10 bg-white/[0.03] p-6 md:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#FF6A55]">{GROWTH_OFFER.name}</p>
        <h2 className="mt-3 text-3xl font-bold text-white">{GROWTH_OFFER.name}</h2>
        <p className="mt-3 text-base leading-relaxed text-white/70">{GROWTH_OFFER.supportingLine}</p>
        <p className="mt-6 text-5xl font-extrabold text-white">
          {GROWTH_OFFER.price}
          <span className="ml-2 text-base font-semibold text-white/60">/month</span>
        </p>
        <p className="mt-2 text-sm text-white/60">{GROWTH_OFFER.terms.join(' · ')}</p>
        <ul className="mt-6 space-y-2 text-sm text-white/85">
          {GROWTH_OFFER.included.map((item) => <li key={item}>{item}</li>)}
        </ul>
        <ul className="mt-4 space-y-1 text-sm text-white/50">
          {GROWTH_OFFER.dependencies.map((item) => <li key={item}>{item}</li>)}
        </ul>
        <p className="mt-5 text-sm leading-relaxed text-white/65">{GROWTH_OFFER.nextStep}</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <PreviewAwareCheckout />
          <Link href="/contact-us?intent=question" className="inline-flex h-12 items-center justify-center rounded-xl border border-white/15 px-5 font-semibold text-white">
            Ask a question
          </Link>
        </div>
      </div>
    </section>
  )
}
