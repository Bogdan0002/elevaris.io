'use client'

import { useEffect, useState } from 'react'

export function PreviewSalesCta({ attributionId }: { attributionId?: string }) {
  const [href, setHref] = useState('/cleaning')

  useEffect(() => {
    const ref = attributionId || ''
    setHref(ref ? `/cleaning?ref=${encodeURIComponent(ref)}` : '/cleaning')
    if (!ref) return
    const controller = new AbortController()
    fetch('/api/preview-events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'preview_viewed', attributionId: ref, path: window.location.pathname }),
      signal: controller.signal,
    }).catch(() => undefined)
    return () => controller.abort()
  }, [attributionId])

  return (
    <a
      href={href}
      onClick={() => {
        if (!attributionId) return
        navigator.sendBeacon?.(
          '/api/preview-events',
          new Blob([JSON.stringify({ event: 'cta_clicked', attributionId, path: window.location.pathname })], { type: 'application/json' })
        )
      }}
      aria-label="Like your new website? See plans and launch it for $99 per month, no setup fee"
      className="group fixed inset-x-3 bottom-3 z-40 flex items-center gap-3 rounded-full border border-white/10 bg-slate-950/90 py-1.5 pl-4 pr-1.5 text-left text-white shadow-lg shadow-slate-950/25 backdrop-blur-md transition hover:bg-slate-950 md:inset-x-auto md:bottom-6 md:left-6 md:max-w-[560px] md:gap-5 md:rounded-2xl md:py-3 md:pl-5 md:pr-3"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold md:text-sm">
          Like your new website?
          <span className="hidden font-normal text-slate-400 md:inline"> We&apos;ll customize, host &amp; manage it.</span>
        </span>
        <span className="block text-[11px] text-slate-400 md:mt-0.5 md:text-xs">
          <span className="font-semibold text-white">$99/mo</span> · No setup fee · Cancel anytime
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-slate-950 transition group-hover:bg-slate-100 md:rounded-xl md:px-4 md:py-2.5 md:text-sm">
        <span className="md:hidden">See plans</span>
        <span className="hidden md:inline">See Plans &amp; Launch</span>
        <span aria-hidden className="transition group-hover:translate-x-0.5">→</span>
      </span>
    </a>
  )
}
