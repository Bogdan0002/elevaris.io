/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from 'react'
import localFont from 'next/font/local'
import type { FenceBusiness } from '@/lib/fence/business'
import s from './fence.module.css'

// Fraunces and Manrope, both under the SIL Open Font License and already in the repository.
const serif = localFont({ src: '../../specialty/v1/fonts/fraunces.woff2', weight: '100 900', variable: '--fence-serif', display: 'swap', adjustFontFallback: 'Times New Roman' })
const sans = localFont({ src: '../../specialty/v1/fonts/manrope.woff2', weight: '200 800', variable: '--fence-sans', display: 'swap' })

/** Colors and type from the company's settings. For the page and for anything shown outside it, like a dialog. */
export function rootOf({ brand }: Pick<FenceBusiness, 'brand'>, extra = '') {
  return {
    className: `${s.root} ${serif.variable} ${sans.variable} ${extra}`,
    style: { '--ink': brand.ink, '--action': brand.action, '--paper': brand.paper, '--tint': brand.tint, '--accent': brand.accent } as CSSProperties,
    'data-type': brand.type,
  }
}

/** Three uneven boards on one line of ground. Takes the text color; `accent` colors the ground line. */
export function Mark({ size = 34, accent = 'currentColor' }: { size?: number; accent?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="M3.5 7.6 6 5.9l2.5 1.7v9.1c-1.7.1-3.4.4-5 .9V7.6Z" fill="currentColor" />
      <path d="M9.6 4.1 12.1 2.4l2.5 1.7v12.6a45 45 0 0 0-5-.1V4.1Z" fill="currentColor" />
      <path d="M15.7 9.4l2.5-1.7 2.5 1.7v8.5c-1.6-.5-3.3-.9-5-1.1V9.4Z" fill="currentColor" />
      <path d="M2 20.9c6.4-2.3 13.6-2.3 20 0" stroke={accent} strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  )
}

export function Brand({ business, reversed = false, small = false }: { business: FenceBusiness; reversed?: boolean; small?: boolean }) {
  return (
    <span className={s.brand} data-small={small || undefined} data-long={business.wordmark.main.length > 20 || undefined}>
      {business.logo
        ? <img src={business.logo.src} alt="" className={s.brandLogo} />
        : <Mark size={small ? 26 : 34} accent={reversed ? 'currentColor' : 'var(--accent)'} />}
      <span className={s.brandText}>
        <span className={s.brandMain}>{business.wordmark.main}</span>
        <span className={s.brandSub}>{business.wordmark.sub}</span>
      </span>
    </span>
  )
}
