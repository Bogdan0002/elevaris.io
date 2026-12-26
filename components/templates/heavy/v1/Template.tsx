'use client'

import { useMemo, useState } from 'react'
import Script from 'next/script'
import { Phone, Wrench } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import { resolveHeavyPresentation } from '@/lib/previews/heavy-presentation'
import { formatPhoneLink } from '@/lib/previews/helpers'
import { PreviewSalesCta } from '../../cleaning/v1/PreviewSalesCta'
import { offerContextFromConfig } from '@/lib/previews/offer-context'
import { PreviewAnalytics } from '../../cleaning/v1/PreviewAnalytics'
import { PreviewCallBar } from '../../cleaning/v1/sections/PreviewCallBar'
import { Header, Hero } from './Hero'
import { Area, Equipment, FinalCta, Footer, Process, ProofStrip, Reviews, Services, ShopOrField } from './Sections'
import { scrollToRequest } from './shared'

// `embedded` renders inside the sales-page demo frame: no offer overlay, chat, or prospect analytics.
export default function HeavyEquipmentTemplate({ config, embedded = false }: { config: PreviewConfig; embedded?: boolean }) {
  const presentation = useMemo(() => resolveHeavyPresentation(config), [config])
  const [equipment, setEquipment] = useState('')
  const primary = config.branding.primaryColor || '#FFC20E'
  const isPreview = config.mode !== 'production'
  const showChat = !embedded && (isPreview || Boolean(config.features?.enableChat))

  return (
    <div
      className={`min-h-screen overflow-x-hidden bg-[#0b0b0c] font-sans text-white antialiased selection:bg-[var(--brand)] selection:text-black ${isPreview && !embedded ? 'pb-48 md:pb-28' : ''}`}
      style={{
        ['--brand' as string]: primary,
        ['--brand-rgb' as string]: hexToRgb(primary),
      }}
    >
      <Header config={config} />
      <Hero config={config} presentation={presentation} equipment={equipment} onEquipment={setEquipment} />
      <ProofStrip config={config} presentation={presentation} />
      <Services config={config} presentation={presentation} />
      <ShopOrField config={config} presentation={presentation} />
      <Equipment onEquipment={setEquipment} />
      <Process config={config} presentation={presentation} />
      {config.features?.showReviews !== false && <Reviews config={config} presentation={presentation} />}
      <Area config={config} presentation={presentation} />
      <FinalCta config={config} presentation={presentation} />
      <Footer config={config} presentation={presentation} />

      {!isPreview && (
        <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-white/10 bg-[#0b0b0c]/95 p-3 backdrop-blur md:hidden">
          {config.business.phone && (
            <a href={`tel:${formatPhoneLink(config.business.phone)}`} className="flex h-12 items-center justify-center gap-2 border border-white/25 font-black uppercase">
              <Phone className="h-4 w-4" />
              Call
            </a>
          )}
          <button type="button" onClick={scrollToRequest} className="flex h-12 items-center justify-center gap-2 bg-[var(--brand)] font-black uppercase text-black">
            <Wrench className="h-4 w-4" />
            Request
          </button>
        </div>
      )}

      {isPreview && !embedded && <PreviewCallBar config={config} onQuote={scrollToRequest} quoteLabel="Request" dark />}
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
  if (!match) return '255, 194, 14'
  return `${parseInt(match[1], 16)}, ${parseInt(match[2], 16)}, ${parseInt(match[3], 16)}`
}
