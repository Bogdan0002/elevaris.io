'use client'

import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Container } from '@/components/site/Container'
import type { PreviewConfig } from '@/lib/previews/types'
import { resolveCleaningPresentation } from '@/lib/previews/cleaning-presentation'

export function NeedPicker({ config }: { config: PreviewConfig }) {
  const primaryColor = config.branding.primaryColor || '#0EA5E9'
  const presentation = resolveCleaningPresentation(config)
  const services = (config.services || [])
    .map((service) => (typeof service === 'string' ? service : service.name))
    .filter(Boolean)
    .slice(0, 6)
  const [active, setActive] = useState(0)
  if (services.length < 2) return null
  const current = services[Math.min(active, services.length - 1)]

  const startQuote = () => {
    window.dispatchEvent(new CustomEvent('elevaris-quote', { detail: current }))
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="bg-slate-50 py-16 md:py-24">
      <Container>
        <p className="text-sm font-bold uppercase tracking-[0.16em]" style={{ color: primaryColor }}>Start here</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-black tracking-tight text-slate-900 md:text-5xl">What do you need help with?</h2>
        <p className="mt-4 max-w-2xl text-lg text-slate-600">Pick the closest match. The quote form opens with that service already selected, and you can add photographs of the job.</p>
        <div className="mt-8 flex flex-wrap gap-2.5">
          {services.map((service, index) => (
            <button
              key={service}
              type="button"
              onClick={() => setActive(index)}
              className={`rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition ${index === active ? 'text-white' : 'border-slate-200 bg-white text-slate-700'}`}
              style={index === active ? { background: primaryColor, borderColor: primaryColor } : undefined}
            >
              {service}
            </button>
          ))}
        </div>
        <div className="mt-6 overflow-hidden rounded-[1.5rem] bg-white shadow-sm ring-1 ring-slate-100 md:grid md:grid-cols-[0.9fr_1.1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={presentation.gallery[active]?.image || presentation.heroImage}
            alt={`Example photo for ${current}. This is not completed work from ${config.business.name}.`}
            className="h-52 w-full object-cover md:h-full"
          />
          <div className="p-6">
          <p className="text-sm font-semibold text-slate-500">{presentation.servicePhrase}</p>
          <h3 className="mt-2 text-2xl font-bold text-slate-900">{current}</h3>
          <p className="mt-2 text-slate-600">Tell {config.business.name} what you need, add a photograph if you have one, and send the request.</p>
          <p className="mt-2 text-xs text-slate-400">Example photo. The business’s own photographs replace this during onboarding.</p>
          <button type="button" onClick={startQuote} className="mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white" style={{ background: primaryColor }}>
            Request this service
            <ArrowRight className="h-4 w-4" />
          </button>
          </div>
        </div>
      </Container>
    </section>
  )
}
