'use client'

import { useEffect } from 'react'
import { trackPreviewEvent } from '@/lib/previews/track'
import { offerUiVersion, offerVariantFor, readOfferOverride, type OfferVariant } from '@/lib/previews/offer-variant'

/**
 * Always-on preview funnel tracker (independent of the sales CTA UI).
 * Counts unique browsers that keep the tab visible briefly.
 */
export function PreviewAnalytics({ attributionId, offerVariant }: { attributionId?: string; offerVariant?: OfferVariant }) {
  useEffect(() => {
    const ref = attributionId?.trim()
    if (!ref) return

    let visibleMs = 0
    let viewed = false
    let engaged = false
    const variant = offerVariantFor(ref, readOfferOverride(window.location.search), offerVariant)
    const uiVersion = offerUiVersion(variant)

    const markEngaged = () => {
      if (engaged || !viewed) return
      engaged = true
      trackPreviewEvent('preview_engaged', ref, { uiVersion, variant })
    }

    const tick = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      visibleMs += 1000
      if (!viewed && visibleMs >= 2000) {
        viewed = true
        trackPreviewEvent('preview_viewed', ref, { uiVersion, variant })
      }
      if (visibleMs >= 30000) markEngaged()
    }, 1000)

    const onScroll = () => {
      const height = document.documentElement.scrollHeight || 1
      const depth = (window.scrollY + window.innerHeight) / height
      if (depth >= 0.5) markEngaged()
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      window.clearInterval(tick)
      window.removeEventListener('scroll', onScroll)
    }
  }, [attributionId, offerVariant])

  return null
}
