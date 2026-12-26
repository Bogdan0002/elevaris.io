'use client'

import { useCallback, useMemo, useState } from 'react'
import Script from 'next/script'
import { CalendarCheck, Phone } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import { resolveAutoPresentation } from '@/lib/previews/auto-presentation'
import { formatPhoneLink } from '@/lib/previews/helpers'
import { PreviewSalesCta } from '../../cleaning/v1/PreviewSalesCta'
import { offerContextFromConfig } from '@/lib/previews/offer-context'
import { PreviewAnalytics } from '../../cleaning/v1/PreviewAnalytics'
import { PreviewCallBar } from '../../cleaning/v1/sections/PreviewCallBar'
import { Header, Hero } from './Hero'
import { FinalCta, Footer, Process, Reviews, Services, SymptomChecker, TrustStrip, Visit, WhyUs } from './Sections'
import { scrollToBooking } from './shared'

// `embedded` renders inside the sales-page demo frame: no offer overlay, chat, or prospect analytics.
export default function AutoRepairTemplate({ config, embedded = false }: { config: PreviewConfig; embedded?: boolean }) {
  const presentation = useMemo(() => resolveAutoPresentation(config), [config])
  const [selectedService, setSelectedService] = useState('')
  const primary = config.branding.primaryColor || '#E5322D'
  const accent = config.branding.accentColor || '#FBBF24'
  const isPreview = config.mode !== 'production'
  const showChat = !embedded && (isPreview || Boolean(config.features?.enableChat))

  const book = useCallback((service: string) => {
    setSelectedService(service)
    scrollToBooking()
  }, [])

  return (
    <div
      className={`min-h-screen overflow-x-hidden bg-white font-sans text-zinc-900 antialiased ${isPreview && !embedded ? 'pb-48 md:pb-28' : ''}`}
      style={{
        ['--brand' as string]: primary,
        ['--brand-accent' as string]: accent,
        ['--brand-rgb' as string]: hexToRgb(primary),
      }}
    >
      <Header config={config} />
      <Hero config={config} presentation={presentation} selectedService={selectedService} onSelectService={setSelectedService} />
      <TrustStrip config={config} presentation={presentation} />
      <Services config={config} presentation={presentation} onBook={book} />
      <SymptomChecker config={config} presentation={presentation} onBook={book} />
      <Process />
      <WhyUs config={config} presentation={presentation} />
      {config.features?.showReviews !== false && <Reviews config={config} presentation={presentation} />}
      <Visit config={config} presentation={presentation} />
      <FinalCta config={config} presentation={presentation} />
      <Footer config={config} presentation={presentation} />

      {!isPreview && (
        <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-zinc-200 bg-white/95 p-3 backdrop-blur md:hidden">
          {config.business.phone && (
            <a
              href={`tel:${formatPhoneLink(config.business.phone)}`}
              className="flex h-12 items-center justify-center gap-2 rounded-xl border border-zinc-300 font-bold"
            >
              <Phone className="h-4 w-4" />
              Call
            </a>
          )}
          <button
            type="button"
            onClick={scrollToBooking}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] font-bold text-white"
          >
            <CalendarCheck className="h-4 w-4" />
            Quote
          </button>
        </div>
      )}

      {isPreview && !embedded && <PreviewCallBar config={config} onQuote={scrollToBooking} quoteLabel="Quote" dark />}
      {isPreview && !embedded && config.attributionId && <PreviewAnalytics attributionId={config.attributionId} offerVariant={config.offerVariant} />}
      {isPreview && !embedded && <PreviewSalesCta attributionId={config.attributionId} salesPath="/auto-repair" offer={offerContextFromConfig(config)} offerVariant={config.offerVariant} />}

      {showChat && (
        <Script
          src="https://widgets.leadconnectorhq.com/loader.js"
          data-resources-url="https://widgets.leadconnectorhq.com/chat-widget/loader.js"
          data-widget-id="6968f420d66fc3d0a314aa9e"
          strategy="lazyOnload"
        />
      )}
    </div>
  )
}

function hexToRgb(hex: string): string {
  const value = hex.replace('#', '')
  const full = value.length === 3 ? value.split('').map((char) => char + char).join('') : value
  const match = /^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(full)
  if (!match) return '229, 50, 45'
  return `${parseInt(match[1], 16)}, ${parseInt(match[2], 16)}, ${parseInt(match[3], 16)}`
}
