import { Barlow_Condensed, Manrope } from 'next/font/google'

// Only downloaded by profiles whose theme sets `font: 'industrial'`.
const heading = Barlow_Condensed({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-industrial', preload: false, display: 'swap' })
const body = Manrope({ subsets: ['latin'], variable: '--font-industrial-body', preload: false, display: 'swap' })

export const industrialFonts = `${heading.variable} ${body.variable}`
