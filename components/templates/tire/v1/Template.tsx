'use client'

import { useCallback, useMemo, useState } from 'react'
import Script from 'next/script'
import { Phone, Tag } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import { resolveTirePresentation, type QuoteOptionKey } from '@/lib/previews/tire-presentation'
import { formatPhoneLink } from '@/lib/previews/helpers'
import { PreviewSalesCta } from '../../cleaning/v1/PreviewSalesCta'
import { offerContextFromConfig } from '@/lib/previews/offer-context'
import { PreviewAnalytics } from '../../cleaning/v1/PreviewAnalytics'
import { PreviewCallBar } from '../../cleaning/v1/sections/PreviewCallBar'
import { Header, Hero } from './Hero'
import { FinalCta, Footer, Packages, ProofStrip, QuickMatch, Reviews, Services, TireOptions, Visit, WheelGallery, WhyUs } from './Sections'
import { QuoteContext, scrollToQuote, type QuoteRequest, type QuoteValues } from './shared'
import { SizeDecoder, TireFinder } from './Tools'

// `embedded` renders inside the sales-page demo frame: no offer overlay, chat, or prospect analytics.
export default function TireWheelTemplate({ config, embedded = false }: { config: PreviewConfig; embedded?: boolean }) {
  const presentation = useMemo(() => resolveTirePresentation(config), [config])
  const [request, setRequest] = useState<QuoteRequest>({ nonce: 0 })
  const requestQuote = useCallback((option?: QuoteOptionKey, note?: string, values?: QuoteValues) => {
    setRequest((current) => ({ option, note, values, nonce: current.nonce + 1 }))
    scrollToQuote()
  }, [])
  const quote = useMemo(() => ({ request, requestQuote }), [request, requestQuote])
  const primary = config.branding.primaryColor || '#E3262F'
  const isPreview = config.mode !== 'production'
  const showChat = !embedded && (isPreview || Boolean(config.features?.enableChat))

  return (
    <QuoteContext.Provider value={quote}>
      <div
        className={`min-h-screen overflow-x-hidden bg-[#09090b] font-sans text-white antialiased selection:bg-[var(--brand)] selection:text-white ${isPreview && !embedded ? 'pb-48 md:pb-28' : ''}`}
        style={{
          ['--brand' as string]: primary,
          ['--brand-rgb' as string]: hexToRgb(primary),
        }}
      >
        <Header config={config} presentation={presentation} />
        <Hero config={config} presentation={presentation} />
        <ProofStrip config={config} presentation={presentation} />
        <QuickMatch config={config} presentation={presentation} />
        <TireFinder config={config} presentation={presentation} />
        <TireOptions config={config} presentation={presentation} />
        <WheelGallery config={config} presentation={presentation} />
        <Packages config={config} presentation={presentation} />
        <SizeDecoder config={config} presentation={presentation} />
        <Services config={config} presentation={presentation} />
        <WhyUs config={config} presentation={presentation} />
        {config.features?.showReviews !== false && <Reviews config={config} presentation={presentation} />}
        <Visit config={config} presentation={presentation} />
        <FinalCta config={config} presentation={presentation} />
        <Footer config={config} presentation={presentation} />

        {!isPreview && (
          <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-white/10 bg-[#09090b]/95 p-3 backdrop-blur md:hidden">
            {config.business.phone && (
              <a href={`tel:${formatPhoneLink(config.business.phone)}`} className="flex h-12 items-center justify-center gap-2 border border-white/25 font-black uppercase">
                <Phone className="h-4 w-4" />
                Call
              </a>
            )}
            <button type="button" onClick={() => requestQuote()} className="flex h-12 items-center justify-center gap-2 bg-[var(--brand)] font-black uppercase text-white">
              <Tag className="h-4 w-4" />
              Quote
            </button>
          </div>
        )}

        {isPreview && !embedded && <PreviewCallBar config={config} onQuote={() => requestQuote()} dark />}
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
    </QuoteContext.Provider>
  )
}

function hexToRgb(hex: string): string {
  const value = hex.replace('#', '')
  const full = value.length === 3 ? value.split('').map((char) => char + char).join('') : value
  const match = /^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(full)
  if (!match) return '227, 38, 47'
  return `${parseInt(match[1], 16)}, ${parseInt(match[2], 16)}, ${parseInt(match[3], 16)}`
}
