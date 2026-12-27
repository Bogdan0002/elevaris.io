import { Archivo, Barlow_Condensed, Bricolage_Grotesque, Fraunces, Gabarito, Manrope, Roboto_Slab, Saira_Condensed, Young_Serif } from 'next/font/google'

// Each face is only downloaded by profiles whose theme asks for it.
const heading = Barlow_Condensed({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-industrial', preload: false, display: 'swap' })
const body = Manrope({ subsets: ['latin'], variable: '--font-industrial-body', preload: false, display: 'swap' })

const sport = Saira_Condensed({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-sport', preload: false, display: 'swap' })
const slab = Roboto_Slab({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-slab', preload: false, display: 'swap' })
const fresh = Bricolage_Grotesque({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-fresh', preload: false, display: 'swap' })
const soft = Fraunces({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-soft', preload: false, display: 'swap' })
const bold = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-bold', preload: false, display: 'swap' })
const round = Gabarito({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-round', preload: false, display: 'swap' })
const classic = Young_Serif({ subsets: ['latin'], weight: '400', variable: '--font-classic', preload: false, display: 'swap' })

const text = `${body.variable} [font-family:var(--font-industrial-body),sans-serif]`

/** Classes for the page wrapper; headings opt in with `sign-heading`. */
export const FONT_CLASSES = {
  industrial: `${heading.variable} ${text} [&_.sign-heading]:[font-family:var(--font-industrial),sans-serif]`,
  sport: `${sport.variable} ${text} [&_.sign-heading]:[font-family:var(--font-sport),sans-serif]`,
  heritage: `${slab.variable} ${text} [&_.sign-heading]:[font-family:var(--font-slab),serif]`,
  fresh: `${fresh.variable} ${text} [&_.sign-heading]:[font-family:var(--font-fresh),sans-serif]`,
  bold: `${bold.variable} ${text} [&_.sign-heading]:[font-family:var(--font-bold),sans-serif]`,
  round: `${round.variable} ${text} [&_.sign-heading]:[font-family:var(--font-round),sans-serif]`,
  classic: `${classic.variable} ${text} [&_.sign-heading]:[font-family:var(--font-classic),serif]`,
  soft: `${soft.variable} ${text} [&_.sign-heading]:[font-family:var(--font-soft),serif]`,
}
