import { Barlow_Condensed, Bricolage_Grotesque, Fraunces, Manrope, Roboto_Slab, Saira_Condensed } from 'next/font/google'

// Each face is only downloaded by profiles whose theme asks for it.
const heading = Barlow_Condensed({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-industrial', preload: false, display: 'swap' })
const body = Manrope({ subsets: ['latin'], variable: '--font-industrial-body', preload: false, display: 'swap' })

const sport = Saira_Condensed({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-sport', preload: false, display: 'swap' })
const slab = Roboto_Slab({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-slab', preload: false, display: 'swap' })
const fresh = Bricolage_Grotesque({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-fresh', preload: false, display: 'swap' })
const soft = Fraunces({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-soft', preload: false, display: 'swap' })

const text = `${body.variable} [font-family:var(--font-industrial-body),sans-serif]`

/** Classes for the page wrapper; headings opt in with `sign-heading`. */
export const FONT_CLASSES = {
  industrial: `${heading.variable} ${text} [&_.sign-heading]:[font-family:var(--font-industrial),sans-serif]`,
  sport: `${sport.variable} ${text} [&_.sign-heading]:[font-family:var(--font-sport),sans-serif]`,
  heritage: `${slab.variable} ${text} [&_.sign-heading]:[font-family:var(--font-slab),serif]`,
  fresh: `${fresh.variable} ${text} [&_.sign-heading]:[font-family:var(--font-fresh),sans-serif]`,
  soft: `${soft.variable} ${text} [&_.sign-heading]:[font-family:var(--font-soft),serif]`,
}
