'use client'

import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Container } from '@/components/site/Container'
import type { PreviewConfig } from '@/lib/previews/types'
import { resolveCleaningPresentation } from '@/lib/previews/cleaning-presentation'

export function SurfacePicker({ config }: { config: PreviewConfig }) {
  const presentation = resolveCleaningPresentation(config)
  const primaryColor = config.branding.primaryColor || '#0EA5E9'
  const [selected, setSelected] = useState<string[]>([])
  const surfaces = presentation.surfaces

  const toggle = (id: string) => {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  const startQuote = () => {
    const labels = surfaces.filter((surface) => selected.includes(surface.id)).map((surface) => surface.label)
    window.dispatchEvent(new CustomEvent('elevaris-quote', { detail: labels.join(', ') || presentation.servicePhrase }))
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="bg-white py-16 md:py-24">
      <Container>
        <p className="text-sm font-bold uppercase tracking-[0.16em]" style={{ color: primaryColor }}>Show the job</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-black tracking-tight text-slate-900 md:text-5xl">Tap every area that needs work</h2>
        <p className="mt-4 max-w-2xl text-lg text-slate-600">Pick the closest match. The quote form opens with those details, and you can add photographs of the {presentation.variant === 'detailing' ? 'vehicle' : 'job'}.</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {surfaces.map((surface) => {
            const active = selected.includes(surface.id)
            return (
              <button
                key={surface.id}
                type="button"
                onClick={() => toggle(surface.id)}
                aria-pressed={active}
                className={`rounded-2xl border px-5 py-4 text-left transition ${active ? 'text-white' : 'border-slate-200 bg-slate-50 text-slate-800'}`}
                style={active ? { background: primaryColor, borderColor: primaryColor } : undefined}
              >
                <span className="block text-base font-bold">{surface.label}</span>
                <span className={`mt-1 block text-sm ${active ? 'text-white/80' : 'text-slate-500'}`}>{surface.detail}</span>
              </button>
            )
          })}
        </div>
        <p className="mt-4 text-sm text-slate-500">
          {selected.length ? `Selected: ${surfaces.filter((surface) => selected.includes(surface.id)).map((surface) => surface.label).join(', ')}` : 'None yet. Tap an area, or request a quote without selecting one.'}
        </p>
        <button type="button" onClick={startQuote} className="mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white" style={{ background: primaryColor }}>
          Request a quote for this job
          <ArrowRight className="h-4 w-4" />
        </button>
      </Container>
    </section>
  )
}
