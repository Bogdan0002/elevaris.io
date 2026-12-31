/* eslint-disable @next/next/no-img-element */
import localFont from 'next/font/local'
import type { FenceBusiness } from '@/lib/fence/business'
import s from './fence.module.css'

// Fraunces and Manrope, both under the SIL Open Font License and already in the repository.
const serif = localFont({ src: '../../specialty/v1/fonts/fraunces.woff2', weight: '100 900', variable: '--fence-serif', display: 'swap', adjustFontFallback: 'Times New Roman' })
const sans = localFont({ src: '../../specialty/v1/fonts/manrope.woff2', weight: '200 800', variable: '--fence-sans', display: 'swap' })

/** For the page and for anything shown outside it, like the estimate sheet. */
export const ROOT = `${s.root} ${serif.variable} ${sans.variable}`

/** Three uneven boards on one line of ground. Takes the text color; `accent` colors the ground line. */
export function Mark({ size = 34, accent = 'currentColor' }: { size?: number; accent?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="M3.5 7.6 6 5.9l2.5 1.7v9.1c-1.7.1-3.4.4-5 .9V7.600Z" fill="currentColor" />
      <path d="M9.6 4.100 12.100 2.400l2.500 1.700v12.600a45 45 0 0 0-5-.1V4.100Z" fill="currentColor" />
      <path d="M15.700 9.400l2.500-1.700 2.500 1.700v8.500c-1.600-.5-3.300-.9-5-1.100V9.400Z" fill="currentColor" />
      <path d="M2 20.900c6.400-2.300 13.600-2.300 20 0" stroke={accent} strokeWidth="1.900" strokeLinecap="round" />
    </svg>
  )
}

export function Brand({ business, reversed = false }: { business: FenceBusiness; reversed?: boolean }) {
  return (
    <span className={s.brand} data-reversed={reversed || undefined}>
      {business.logo
        ? <img src={business.logo.src} alt="" className={s.brandLogo} />
        : <Mark accent={reversed ? '#E9B76E' : '#135544'} />}
      <span className={s.brandText}>
        <span className={s.brandMain}>{business.wordmark.main}</span>
        <span className={s.brandSub}>{business.wordmark.sub}</span>
      </span>
    </span>
  )
}
