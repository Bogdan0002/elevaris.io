'use client'

import { Phone, Sparkles } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import { formatPhoneLink } from '@/lib/previews/helpers'

export function PreviewCallBar({
  config,
  onQuote,
  quoteLabel = 'Quote',
  dark = false,
}: {
  config: PreviewConfig
  onQuote?: () => void
  quoteLabel?: string
  dark?: boolean
}) {
  if (config.mode === 'production') return null
  const phone = config.business.phone
  const quote = () => {
    if (onQuote) {
      onQuote()
      return
    }
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <div
      className={`fixed inset-x-0 bottom-[9.1rem] z-30 grid grid-cols-2 gap-2 border-t p-3 backdrop-blur md:hidden ${
        dark ? 'border-white/10 bg-black/90' : 'border-slate-200 bg-white/95'
      }`}
    >
      {phone ? (
        <a
          href={`tel:${formatPhoneLink(phone)}`}
          className={`flex h-12 items-center justify-center gap-2 rounded-xl border font-bold ${
            dark ? 'border-white/25 text-white' : 'border-slate-300 text-slate-900'
          }`}
        >
          <Phone className="h-4 w-4" />
          Call
        </a>
      ) : (
        <span />
      )}
      <button
        type="button"
        onClick={quote}
        className="flex h-12 items-center justify-center gap-2 rounded-xl font-bold text-white"
        style={{ background: config.branding.primaryColor || '#0EA5E9' }}
      >
        <Sparkles className="h-4 w-4" />
        {quoteLabel}
      </button>
    </div>
  )
}
