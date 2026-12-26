'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { GROWTH_OFFER, growthCheckoutHref } from '@/lib/growth/offer'

function previewRef(): string {
  if (typeof document === 'undefined') return ''
  const match = document.cookie.match(/(?:^|;\s*)elevaris_ref=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

export function usePreviewVisitor() {
  const [ref, setRef] = useState('')
  useEffect(() => {
    setRef(previewRef())
  }, [])
  return ref
}

export function PreviewAwareCtas({
  previewLabel = 'Get a free preview',
  previewHref = '/contact-us?intent=preview',
}: {
  previewLabel?: string
  previewHref?: string
}) {
  const ref = usePreviewVisitor()
  if (ref) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row">
        <a href={growthCheckoutHref(ref)} className="inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-5 font-semibold text-white">
          See my plan
        </a>
        <Link href="/contact-us?intent=question" className="inline-flex h-12 items-center justify-center rounded-xl border border-white/15 px-5 font-semibold text-white">
          Ask a question
        </Link>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Link href={previewHref} className="inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-5 font-semibold text-white">
        {previewLabel}
      </Link>
      <Link href="/contact-us?intent=question" className="inline-flex h-12 items-center justify-center rounded-xl border border-white/15 px-5 font-semibold text-white">
        Ask a question
      </Link>
    </div>
  )
}

export function PreviewAwareCheckout() {
  const ref = usePreviewVisitor()
  if (!ref) {
    return (
      <Link href="/contact-us?intent=preview" className="inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-5 font-semibold text-white">
        Get a free preview
      </Link>
    )
  }
  return (
    <a href={growthCheckoutHref(ref)} className="inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-5 font-semibold text-white">
      Start Elevaris Growth · {GROWTH_OFFER.price}/month
    </a>
  )
}
