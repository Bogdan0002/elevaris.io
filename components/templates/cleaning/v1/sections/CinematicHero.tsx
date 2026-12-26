'use client'

import { Phone, ArrowRight } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import { resolveCleaningPresentation } from '@/lib/previews/cleaning-presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'

export function CinematicHero({ config }: { config: PreviewConfig }) {
  const presentation = resolveCleaningPresentation(config)
  const phone = config.business.phone
  const location = [config.business.city, config.business.state].filter(Boolean).join(', ')

  const requestQuote = () => {
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="relative min-h-[78vh] overflow-hidden bg-slate-950 text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={presentation.heroImage}
        alt={`Example photo for ${presentation.servicePhrase}. This is not a photograph of completed work from ${config.business.name}.`}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/80 to-slate-950/35" />
      <div className="relative mx-auto flex min-h-[78vh] max-w-6xl flex-col justify-end px-5 pb-16 pt-28 md:justify-center md:pb-20">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/70">{location || presentation.servicePhrase}</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-black leading-tight md:text-6xl">{presentation.headline}</h1>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/80">{presentation.subheadline}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={requestQuote}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold text-white"
            style={{ background: config.branding.primaryColor || '#0EA5E9' }}
          >
            {presentation.primaryCta}
            <ArrowRight className="h-4 w-4" />
          </button>
          {phone && (
            <a
              href={`tel:${formatPhoneLink(phone)}`}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-xl border border-white/25 px-6 text-sm font-bold text-white"
            >
              <Phone className="h-4 w-4" />
              Call {formatPhoneDisplay(phone)}
            </a>
          )}
        </div>
        <p className="mt-5 text-xs text-white/55">Example photo. The business’s own photographs replace this during onboarding.</p>
      </div>
    </section>
  )
}
